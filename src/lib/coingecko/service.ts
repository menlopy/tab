import { PublicKey } from "@solana/web3.js";
import {
  CoinGeckoApiError,
  CoinGeckoMultiTokenResponseSchema,
  NormalizedTokenMarket,
  NormalizedTokenSearchResult,
} from "./types";
import {
  assessLiquidity,
  normalizeOhlcvResponse,
  normalizeSearchPoolsResponse,
  normalizeTokenResponse,
  parseNumericString,
} from "./normalize";

interface CacheEntry<T> {
  value: T;
  expiresAt: number;
}

const CACHE_TTL_MS = 45_000;
const TRENDING_TTL_MS = 60_000;
const TRENDING_EXCLUDED_MINTS = new Set([
  "So11111111111111111111111111111111111111112",
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
  "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB",
]);
const tokenCache = new Map<string, CacheEntry<NormalizedTokenMarket>>();
const multiCache = new Map<string, CacheEntry<Record<string, NormalizedTokenMarket>>>();
const searchCache = new Map<string, CacheEntry<NormalizedTokenSearchResult[]>>();
let trendingCache: CacheEntry<NormalizedTokenSearchResult[]> | null = null;
let inFlightTrending: Promise<
  | { ok: true; data: NormalizedTokenSearchResult[]; cached: boolean }
  | { ok: false; error: CoinGeckoApiError; status: number }
> | null = null;
const inFlightMulti = new Map<
  string,
  Promise<
    | { ok: true; data: Record<string, NormalizedTokenMarket>; fetchedAt: string }
    | { ok: false; error: CoinGeckoApiError; status: number }
  >
>();

function getCoinGeckoConfig(): {
  apiKey: string;
  baseUrl: string;
  headerName: string;
} | null {
  const apiKey = process.env.COINGECKO_API_KEY?.trim();
  if (!apiKey) return null;

  const plan = (process.env.COINGECKO_API_PLAN || "pro").toLowerCase();
  if (plan === "demo") {
    return {
      apiKey,
      baseUrl: "https://api.coingecko.com/api/v3",
      headerName: "x-cg-demo-api-key",
    };
  }

  return {
    apiKey,
    baseUrl: "https://pro-api.coingecko.com/api/v3",
    headerName: "x-cg-pro-api-key",
  };
}

export function isCoinGeckoConfigured(): boolean {
  return getCoinGeckoConfig() !== null;
}

async function fetchCoinGeckoJson(path: string): Promise<{
  ok: true;
  data: unknown;
} | {
  ok: false;
  error: CoinGeckoApiError;
  status: number;
}> {
  const cfg = getCoinGeckoConfig();
  if (!cfg) {
    return {
      ok: false,
      status: 503,
      error: {
        code: "UNCONFIGURED",
        message:
          "CoinGecko API credentials are not configured on the server. Set COINGECKO_API_KEY (and COINGECKO_API_PLAN) in .env.local to load live Solana market intelligence.",
      },
    };
  }

  const url = `${cfg.baseUrl}${path}`;

  try {
    const res = await fetch(url, {
      headers: {
        accept: "application/json",
        [cfg.headerName]: cfg.apiKey,
      },
      cache: "no-store",
    });

    if (res.status === 429) {
      const retryHeader = res.headers.get("retry-after");
      const retryAfterSeconds = retryHeader ? Number(retryHeader) || 30 : 30;
      return {
        ok: false,
        status: 429,
        error: {
          code: "RATE_LIMITED",
          message:
            "CoinGecko API rate limit reached. Please retry in a few seconds.",
          retryAfterSeconds,
        },
      };
    }

    if (res.status === 404) {
      return {
        ok: false,
        status: 404,
        error: {
          code: "NOT_FOUND",
          message: "Token address was not found in CoinGecko Solana DEX index.",
        },
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        status: res.status >= 500 ? 502 : res.status,
        error: {
          code: "UPSTREAM_ERROR",
          message: `CoinGecko API returned HTTP ${res.status}. Verify your API key and plan (COINGECKO_API_PLAN=${process.env.COINGECKO_API_PLAN || "pro"}).`,
        },
      };
    }

    const data = await res.json();
    return { ok: true, data };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: {
        code: "UPSTREAM_ERROR",
        message:
          err instanceof Error
            ? `Failed to reach CoinGecko API: ${err.message}`
            : "Failed to reach CoinGecko API.",
      },
    };
  }
}

export async function getSolanaTokenMarketData(mint: string): Promise<
  | { ok: true; data: NormalizedTokenMarket }
  | { ok: false; error: CoinGeckoApiError; status: number }
> {
  try {
    new PublicKey(mint);
  } catch {
    return {
      ok: false,
      status: 400,
      error: {
        code: "INVALID_MINT",
        message: "Invalid Solana token mint address.",
      },
    };
  }

  const cached = tokenCache.get(mint);
  if (cached && cached.expiresAt > Date.now()) {
    return { ok: true, data: { ...cached.value, cached: true } };
  }

  const encodedMint = encodeURIComponent(mint);

  const [tokenRes, poolsRes] = await Promise.all([
    fetchCoinGeckoJson(`/onchain/networks/solana/tokens/${encodedMint}`),
    fetchCoinGeckoJson(
      `/onchain/networks/solana/tokens/${encodedMint}/pools?page=1`
    ),
  ]);

  if (!tokenRes.ok) {
    return tokenRes;
  }

  const normalized = normalizeTokenResponse({
    rawToken: tokenRes.data,
    rawPools: poolsRes.ok ? poolsRes.data : undefined,
    fetchedAt: new Date().toISOString(),
    cached: false,
  });

  if (!normalized) {
    return {
      ok: false,
      status: 502,
      error: {
        code: "VALIDATION_ERROR",
        message: "Unexpected response format received from CoinGecko API.",
      },
    };
  }

  // Enrich with 24h hourly OHLCV sparkline from the top liquidity pool (non-fatal)
  const topPoolAddress = normalized.pools[0]?.address;
  if (topPoolAddress) {
    const ohlcvRes = await fetchCoinGeckoJson(
      `/onchain/networks/solana/pools/${encodeURIComponent(topPoolAddress)}/ohlcv/hour?aggregate=1&limit=24`
    );
    if (ohlcvRes.ok) {
      normalized.sparkline24h = normalizeOhlcvResponse(ohlcvRes.data);
    }
  }

  tokenCache.set(mint, {
    value: normalized,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  return { ok: true, data: normalized };
}

export async function getMultipleSolanaTokensMarketData(
  mints: string[]
): Promise<
  | { ok: true; data: Record<string, NormalizedTokenMarket>; fetchedAt: string }
  | { ok: false; error: CoinGeckoApiError; status: number }
> {
  const uniqueValid = Array.from(new Set(mints)).filter((m) => {
    try {
      new PublicKey(m);
      return true;
    } catch {
      return false;
    }
  });

  if (uniqueValid.length === 0) {
    return {
      ok: false,
      status: 400,
      error: {
        code: "INVALID_MINT",
        message: "At least one valid Solana token mint address is required.",
      },
    };
  }

  const cacheKey = uniqueValid.slice().sort().join(",");
  const cached = multiCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    const marked: Record<string, NormalizedTokenMarket> = {};
    for (const [k, v] of Object.entries(cached.value)) {
      marked[k] = { ...v, cached: true };
    }
    return {
      ok: true,
      data: marked,
      fetchedAt: Object.values(marked)[0]?.fetchedAt || new Date().toISOString(),
    };
  }

  const pending = inFlightMulti.get(cacheKey);
  if (pending) {
    return pending;
  }

  const requestPromise = (async (): Promise<
    | { ok: true; data: Record<string, NormalizedTokenMarket>; fetchedAt: string }
    | { ok: false; error: CoinGeckoApiError; status: number }
  > => {
    const joined = uniqueValid.map(encodeURIComponent).join("%2C");
    const res = await fetchCoinGeckoJson(
      `/onchain/networks/solana/tokens/multi/${joined}`
    );
    if (!res.ok) {
      return res;
    }

    const parsed = CoinGeckoMultiTokenResponseSchema.safeParse(res.data);
    if (!parsed.success) {
      return {
        ok: false,
        status: 502,
        error: {
          code: "VALIDATION_ERROR",
          message: "Unexpected multi-token response format from CoinGecko API.",
        },
      };
    }

    const fetchedAt = new Date().toISOString();
    const result: Record<string, NormalizedTokenMarket> = {};

    for (const item of parsed.data.data) {
      const attrs = item.attributes;
      const priceUsd = parseNumericString(attrs.price_usd);
      const totalLiquidityUsd = parseNumericString(attrs.total_reserve_in_usd);
      const volume24hUsd = parseNumericString(attrs.volume_usd?.h24);
      const assessment = assessLiquidity({
        priceUsd,
        totalLiquidityUsd,
        volume24hUsd,
        poolCount: totalLiquidityUsd && totalLiquidityUsd > 0 ? 1 : 0,
      });

      result[attrs.address] = {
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
        priceChange24hPct: null,
        txCount24h: null,
        pools: [],
        sparkline24h: [],
        liquidityTier: assessment.tier,
        liquidityWarning: assessment.warning,
        hasSufficientMarketData: assessment.hasSufficientMarketData,
        marketDataNetwork: "solana-mainnet",
        fetchedAt,
        cached: false,
      };
    }

    multiCache.set(cacheKey, {
      value: result,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });

    return { ok: true, data: result, fetchedAt };
  })();

  inFlightMulti.set(cacheKey, requestPromise);
  try {
    return await requestPromise;
  } finally {
    inFlightMulti.delete(cacheKey);
  }
}

export async function searchSolanaTokens(query: string): Promise<
  | { ok: true; data: NormalizedTokenSearchResult[]; cached: boolean }
  | { ok: false; error: CoinGeckoApiError; status: number }
> {
  const trimmed = query.trim();
  if (trimmed.length < 2 || trimmed.length > 64) {
    return {
      ok: false,
      status: 400,
      error: {
        code: "INVALID_MINT",
        message: "Enter at least 2 characters (token symbol, name, or Solana mint address).",
      },
    };
  }

  const cacheKey = trimmed.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { ok: true, data: cached.value, cached: true };
  }

  // If the user pasted a valid Solana mint address directly, look it up via token endpoint
  let isMintAddress = false;
  try {
    new PublicKey(trimmed);
    isMintAddress = trimmed.length >= 32;
  } catch {
    isMintAddress = false;
  }

  if (isMintAddress) {
    const tokenRes = await getSolanaTokenMarketData(trimmed);
    if (!tokenRes.ok) {
      return tokenRes;
    }
    const t = tokenRes.data;
    const single: NormalizedTokenSearchResult[] = [
      {
        mint: t.mint,
        name: t.name,
        symbol: t.symbol.replace(/^\$/, ""),
        decimals: t.decimals ?? 6,
        imageUrl: t.imageUrl,
        priceUsd: t.priceUsd,
        topPoolReserveUsd: t.pools[0]?.reserveUsd ?? t.totalLiquidityUsd,
        volume24hUsd: t.volume24hUsd,
        priceChange24hPct: t.priceChange24hPct,
        topPoolName: t.pools[0]?.name ?? null,
      },
    ];
    searchCache.set(cacheKey, {
      value: single,
      expiresAt: Date.now() + CACHE_TTL_MS,
    });
    return { ok: true, data: single, cached: false };
  }

  const res = await fetchCoinGeckoJson(
    `/onchain/search/pools?query=${encodeURIComponent(trimmed)}&network=solana&include=base_token`
  );
  if (!res.ok) {
    return res;
  }

  const results = normalizeSearchPoolsResponse(res.data);
  searchCache.set(cacheKey, {
    value: results,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });

  return { ok: true, data: results, cached: false };
}

export async function getTrendingSolanaTokens(): Promise<
  | { ok: true; data: NormalizedTokenSearchResult[]; cached: boolean }
  | { ok: false; error: CoinGeckoApiError; status: number }
> {
  if (trendingCache && trendingCache.expiresAt > Date.now()) {
    return { ok: true, data: trendingCache.value, cached: true };
  }

  if (inFlightTrending) {
    return inFlightTrending;
  }

  inFlightTrending = (async () => {
    const res = await fetchCoinGeckoJson(
      "/onchain/networks/solana/trending_pools?include=base_token&page=1"
    );
    if (!res.ok) {
      return res;
    }

    const normalized = normalizeSearchPoolsResponse(res.data)
      .filter((t) => !TRENDING_EXCLUDED_MINTS.has(t.mint))
      .slice(0, 6);

    trendingCache = {
      value: normalized,
      expiresAt: Date.now() + TRENDING_TTL_MS,
    };

    return { ok: true as const, data: normalized, cached: false };
  })();

  try {
    return await inFlightTrending;
  } finally {
    inFlightTrending = null;
  }
}
