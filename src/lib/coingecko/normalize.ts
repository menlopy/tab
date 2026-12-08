import {
  CoinGeckoPoolsResponseSchema,
  CoinGeckoTokenResponseSchema,
  LiquidityTier,
  NormalizedPool,
  NormalizedTokenMarket,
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

export function normalizeTokenResponse(params: {
  rawToken: unknown;
  rawPools?: unknown;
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
    liquidityTier: assessment.tier,
    liquidityWarning: assessment.warning,
    hasSufficientMarketData: assessment.hasSufficientMarketData,
    marketDataNetwork: "solana-mainnet",
    fetchedAt: params.fetchedAt || new Date().toISOString(),
    cached: params.cached ?? false,
  };
}
