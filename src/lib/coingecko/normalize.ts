import {
  CoinGeckoOhlcvResponseSchema,
  CoinGeckoPoolsResponseSchema,
  CoinGeckoSearchPoolsResponseSchema,
  CoinGeckoTokenResponseSchema,
  LiquidityTier,
  NormalizedPool,
  NormalizedTokenMarket,
  NormalizedTokenSearchResult,
  SparklinePoint,
} from "./types";

export const STRONG_LIQUIDITY_USD = 500_000;
export const STRONG_VOLUME_24H_USD = 50_000;
export const MODERATE_LIQUIDITY_USD = 50_000;
export const MODERATE_VOLUME_24H_USD = 5_000;

export function parseNumericString(
  val: string | number | null | undefined
): number | null {
  if (val === null || val === undefined || val === "") return null;
  const num = typeof val === "number" ? val : Number(val);
  return Number.isFinite(num) ? num : null;
}

export function assessLiquidity(params: {
  priceUsd: number | null;
  totalLiquidityUsd: number | null;
  volume24hUsd: number | null;
  poolCount: number;
}): {
  tier: LiquidityTier;
  warning: string | null;
  hasSufficientMarketData: boolean;
} {
  const { priceUsd, totalLiquidityUsd, volume24hUsd, poolCount } = params;

  if (priceUsd === null || priceUsd <= 0) {
    return {
      tier: "insufficient",
      warning:
        "No reliable on-chain USD reference price was found for this token on CoinGecko.",
      hasSufficientMarketData: false,
    };
  }

  const liquidity = totalLiquidityUsd ?? 0;
  const volume = volume24hUsd ?? 0;

  if (liquidity <= 0 && poolCount === 0) {
    return {
      tier: "insufficient",
      warning:
        "No active Solana DEX liquidity pools were reported for this token. Swapping may fail or incur severe slippage.",
      hasSufficientMarketData: false,
    };
  }

  if (liquidity < MODERATE_LIQUIDITY_USD || volume < MODERATE_VOLUME_24H_USD) {
    return {
      tier: "low",
      warning:
        "Low on-chain liquidity or 24h trading volume detected. Expect higher price impact when converting to USDC.",
      hasSufficientMarketData: true,
    };
  }

  if (liquidity >= STRONG_LIQUIDITY_USD && volume >= STRONG_VOLUME_24H_USD) {
    return {
      tier: "strong",
      warning: null,
      hasSufficientMarketData: true,
    };
  }

  return {
    tier: "moderate",
    warning: null,
    hasSufficientMarketData: true,
  };
}

export function normalizePoolsResponse(raw: unknown): NormalizedPool[] {
  const parsed = CoinGeckoPoolsResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return [];
  }

  return parsed.data.data
    .map((pool): NormalizedPool => {
      const attrs = pool.attributes;
      const buys = attrs.transactions?.h24?.buys ?? null;
      const sells = attrs.transactions?.h24?.sells ?? null;
      const txCount24h =
        buys !== null || sells !== null ? (buys ?? 0) + (sells ?? 0) : null;

      return {
        address: attrs.address,
        name: attrs.name || "Solana Pool",
        dex: pool.relationships?.dex?.data?.id || "dex",
        reserveUsd: parseNumericString(attrs.reserve_in_usd),
        volume24hUsd: parseNumericString(attrs.volume_usd?.h24),
        priceChange24hPct: parseNumericString(
          attrs.price_change_percentage?.h24
        ),
        txCount24h,
        buys24h: buys,
        sells24h: sells,
      };
    })
    .sort((a, b) => (b.reserveUsd ?? 0) - (a.reserveUsd ?? 0));
}

export function normalizeOhlcvResponse(raw: unknown): SparklinePoint[] {
  const parsed = CoinGeckoOhlcvResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return [];
  }

  return parsed.data.data.attributes.ohlcv_list
    .map((row) => ({
      timestamp: row[0],
      priceUsd: row[4],
    }))
    .filter(
      (pt) =>
        Number.isFinite(pt.timestamp) &&
        Number.isFinite(pt.priceUsd) &&
        pt.priceUsd > 0
    )
    .sort((a, b) => a.timestamp - b.timestamp);
}

export function normalizeSearchPoolsResponse(
  raw: unknown
): NormalizedTokenSearchResult[] {
  const parsed = CoinGeckoSearchPoolsResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return [];
  }

  const tokenById = new Map<
    string,
    {
      address: string;
      name: string;
      symbol: string;
      decimals: number;
      imageUrl: string | null;
    }
  >();

  for (const inc of parsed.data.included ?? []) {
    if (inc.type === "token") {
      tokenById.set(inc.id, {
        address: inc.attributes.address,
        name: inc.attributes.name || "Unknown Token",
        symbol: (inc.attributes.symbol || "TOKEN").replace(/^\$/, ""),
        decimals: inc.attributes.decimals ?? 6,
        imageUrl: inc.attributes.image_url || null,
      });
    }
  }

  const byMint = new Map<string, NormalizedTokenSearchResult>();

  for (const pool of parsed.data.data) {
    const baseTokenId = pool.relationships?.base_token?.data?.id;
    if (!baseTokenId) continue;
    const tokenMeta = tokenById.get(baseTokenId);
    if (!tokenMeta) continue;

    const reserveUsd = parseNumericString(pool.attributes.reserve_in_usd);
    const existing = byMint.get(tokenMeta.address);

    if (!existing || (reserveUsd ?? 0) > (existing.topPoolReserveUsd ?? 0)) {
      byMint.set(tokenMeta.address, {
        mint: tokenMeta.address,
        name: tokenMeta.name,
        symbol: tokenMeta.symbol,
        decimals: tokenMeta.decimals,
        imageUrl: tokenMeta.imageUrl,
        priceUsd: parseNumericString(pool.attributes.base_token_price_usd),
        topPoolReserveUsd: reserveUsd,
        volume24hUsd: parseNumericString(pool.attributes.volume_usd?.h24),
        priceChange24hPct: parseNumericString(
          pool.attributes.price_change_percentage?.h24
        ),
        topPoolName: pool.attributes.name || null,
      });
    }
  }

  return Array.from(byMint.values())
    .sort((a, b) => (b.topPoolReserveUsd ?? 0) - (a.topPoolReserveUsd ?? 0))
    .slice(0, 8);
}

export function normalizeTokenResponse(params: {
  rawToken: unknown;
  rawPools?: unknown;
  rawOhlcv?: unknown;
  fetchedAt?: string;
  cached?: boolean;
}): NormalizedTokenMarket | null {
  const parsed = CoinGeckoTokenResponseSchema.safeParse(params.rawToken);
  if (!parsed.success) {
    return null;
  }

  const attrs = parsed.data.data.attributes;
  const pools = params.rawPools ? normalizePoolsResponse(params.rawPools) : [];

  const priceUsd = parseNumericString(attrs.price_usd);
  const tokenReserveUsd = parseNumericString(attrs.total_reserve_in_usd);
  const poolsReserveSum =
    pools.length > 0
      ? pools.reduce((acc, p) => acc + (p.reserveUsd ?? 0), 0)
      : null;

  const totalLiquidityUsd =
    tokenReserveUsd !== null && tokenReserveUsd > 0
      ? tokenReserveUsd
      : poolsReserveSum;

  const volume24hUsd =
    parseNumericString(attrs.volume_usd?.h24) ??
    (pools.length > 0
      ? pools.reduce((acc, p) => acc + (p.volume24hUsd ?? 0), 0)
      : null);

  const topPool = pools[0];
  const txCount24h =
    pools.length > 0
      ? pools.reduce((acc, p) => acc + (p.txCount24h ?? 0), 0)
      : null;

  const assessment = assessLiquidity({
    priceUsd,
    totalLiquidityUsd,
    volume24hUsd,
    poolCount: pools.length,
  });

  return {
    mint: attrs.address,
    name: attrs.name || "Unknown Token",
    symbol: attrs.symbol || "TOKEN",
    decimals: attrs.decimals ?? null,
    imageUrl: attrs.image_url || null,
    priceUsd,
    totalLiquidityUsd,
    volume24hUsd,
    marketCapUsd: parseNumericString(attrs.market_cap_usd),
    fdvUsd: parseNumericString(attrs.fdv_usd),
    priceChange24hPct: topPool?.priceChange24hPct ?? null,
    txCount24h,
    pools: pools.slice(0, 5),
    sparkline24h: params.rawOhlcv ? normalizeOhlcvResponse(params.rawOhlcv) : [],
    liquidityTier: assessment.tier,
    liquidityWarning: assessment.warning,
    hasSufficientMarketData: assessment.hasSufficientMarketData,
    marketDataNetwork: "solana-mainnet",
    fetchedAt: params.fetchedAt || new Date().toISOString(),
    cached: params.cached ?? false,
  };
}
