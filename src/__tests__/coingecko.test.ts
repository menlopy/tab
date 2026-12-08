import { afterEach, describe, expect, it } from "vitest";
import {
  assessLiquidity,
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
});
