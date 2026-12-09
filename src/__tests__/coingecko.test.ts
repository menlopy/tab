import { afterEach, describe, expect, it } from "vitest";
import {
  assessLiquidity,
  normalizeOhlcvResponse,
  normalizeSearchPoolsResponse,
  normalizeTokenResponse,
} from "@/lib/coingecko/normalize";
import { getSolanaTokenMarketData } from "@/lib/coingecko/service";
import { WRAPPED_SOL_MINT } from "@/lib/config/tokens";

describe("CoinGecko response normalization & configuration guard", () => {
  const originalKey = process.env.COINGECKO_API_KEY;

  afterEach(() => {
    if (originalKey === undefined) {
      delete process.env.COINGECKO_API_KEY;
    } else {
      process.env.COINGECKO_API_KEY = originalKey;
    }
  });

  it("normalizes a valid CoinGecko Onchain Solana token + pools response", () => {
    const rawToken = {
      data: {
        id: `solana_${WRAPPED_SOL_MINT}`,
        type: "token",
        attributes: {
          address: WRAPPED_SOL_MINT,
          name: "Wrapped SOL",
          symbol: "SOL",
          decimals: 9,
          price_usd: "184.25",
          total_reserve_in_usd: "425000000.5",
          volume_usd: { h24: "89000000.1" },
          market_cap_usd: "87000000000",
        },
      },
    };

    const rawPools = {
      data: [
        {
          id: "solana_pool1",
          type: "pool",
          attributes: {
            address: "pool1",
            name: "SOL / USDC",
            reserve_in_usd: "120000000",
            volume_usd: { h24: "45000000" },
            price_change_percentage: { h24: "2.45" },
            transactions: { h24: { buys: 12000, sells: 11000 } },
          },
          relationships: { dex: { data: { id: "orca" } } },
        },
      ],
    };

    const normalized = normalizeTokenResponse({
      rawToken,
      rawPools,
      fetchedAt: "2026-12-07T12:00:00.000Z",
    });

    expect(normalized).not.toBeNull();
    expect(normalized?.symbol).toBe("SOL");
    expect(normalized?.priceUsd).toBe(184.25);
    expect(normalized?.liquidityTier).toBe("strong");
    expect(normalized?.liquidityWarning).toBeNull();
    expect(normalized?.pools[0].dex).toBe("orca");
    expect(normalized?.txCount24h).toBe(23000);
    expect(normalized?.marketDataNetwork).toBe("solana-mainnet");
  });

  it("flags low liquidity and insufficient market data without inventing scores", () => {
    const low = assessLiquidity({
      priceUsd: 0.012,
      totalLiquidityUsd: 12_000,
      volume24hUsd: 800,
      poolCount: 1,
    });
    expect(low.tier).toBe("low");
    expect(low.warning).toContain("Low on-chain liquidity");

    const insufficient = assessLiquidity({
      priceUsd: null,
      totalLiquidityUsd: null,
      volume24hUsd: null,
      poolCount: 0,
    });
    expect(insufficient.tier).toBe("insufficient");
    expect(insufficient.hasSufficientMarketData).toBe(false);
  });

  it("returns null on malformed CoinGecko payloads", () => {
    expect(normalizeTokenResponse({ rawToken: { unexpected: true } })).toBeNull();
  });

  it("returns explicit UNCONFIGURED error (not mock data) when COINGECKO_API_KEY is missing", async () => {
    delete process.env.COINGECKO_API_KEY;
    const result = await getSolanaTokenMarketData(WRAPPED_SOL_MINT);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(503);
      expect(result.error.code).toBe("UNCONFIGURED");
    }
  });

  it("rejects invalid Solana mint addresses", async () => {
    const result = await getSolanaTokenMarketData("not-a-valid-mint");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.status).toBe(400);
      expect(result.error.code).toBe("INVALID_MINT");
    }
  });

  it("normalizes 24h OHLCV candles into chronological sparkline points", () => {
    const rawOhlcv = {
      data: {
        id: "pool_ohlcv",
        attributes: {
          ohlcv_list: [
            [1700003600, 1.2, 1.3, 1.1, 1.25, 5000],
            [1700000000, 1.0, 1.25, 0.95, 1.2, 4000],
          ],
        },
      },
    };
    const points = normalizeOhlcvResponse(rawOhlcv);
    expect(points).toHaveLength(2);
    expect(points[0]).toEqual({ timestamp: 1700000000, priceUsd: 1.2 });
    expect(points[1]).toEqual({ timestamp: 1700003600, priceUsd: 1.25 });
  });

  it("normalizes and deduplicates Solana long-tail pool search results by highest TVL", () => {
    const rawSearch = {
      data: [
        {
          id: "solana_pool_small",
          type: "pool",
          attributes: {
            address: "poolSmall",
            name: "$WIF / USDC",
            base_token_price_usd: "0.115",
            reserve_in_usd: "250000",
            volume_usd: { h24: "40000" },
            price_change_percentage: { h24: "4.2" },
          },
          relationships: {
            base_token: {
              data: { id: "solana_EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm" },
            },
          },
        },
        {
          id: "solana_pool_large",
          type: "pool",
          attributes: {
            address: "poolLarge",
            name: "$WIF / SOL",
            base_token_price_usd: "0.116",
            reserve_in_usd: "3400000",
            volume_usd: { h24: "900000" },
            price_change_percentage: { h24: "4.5" },
          },
          relationships: {
            base_token: {
              data: { id: "solana_EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm" },
            },
          },
        },
      ],
      included: [
        {
          id: "solana_EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
          type: "token",
          attributes: {
            address: "EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
            name: "dogwifhat",
            symbol: "$WIF",
            decimals: 6,
            image_url: "https://example.com/wif.png",
          },
        },
      ],
    };

    const results = normalizeSearchPoolsResponse(rawSearch);
    expect(results).toHaveLength(1);
    expect(results[0].symbol).toBe("WIF");
    expect(results[0].topPoolReserveUsd).toBe(3400000);
    expect(results[0].topPoolName).toBe("$WIF / SOL");
  });
});
