import { z } from "zod";

export const CoinGeckoTokenAttributesSchema = z.object({
  address: z.string(),
  name: z.string().nullable().optional(),
  symbol: z.string().nullable().optional(),
  decimals: z.number().nullable().optional(),
  image_url: z.string().nullable().optional(),
  coingecko_coin_id: z.string().nullable().optional(),
  price_usd: z.string().nullable().optional(),
  fdv_usd: z.string().nullable().optional(),
  market_cap_usd: z.string().nullable().optional(),
  total_reserve_in_usd: z.string().nullable().optional(),
  volume_usd: z
    .object({
      h24: z.string().nullable().optional(),
    })
    .nullable()
    .optional(),
  last_trade_timestamp: z.union([z.string(), z.number()]).nullable().optional(),
});

export const CoinGeckoTokenResponseSchema = z.object({
  data: z.object({
    id: z.string(),
    type: z.string(),
    attributes: CoinGeckoTokenAttributesSchema,
  }),
});

export const CoinGeckoMultiTokenResponseSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      type: z.string(),
      attributes: CoinGeckoTokenAttributesSchema,
    })
  ),
});

export const CoinGeckoPoolSchema = z.object({
  id: z.string(),
  type: z.string(),
  attributes: z.object({
    address: z.string(),
    name: z.string().nullable().optional(),
    pool_created_at: z.string().nullable().optional(),
    base_token_price_usd: z.string().nullable().optional(),
    quote_token_price_usd: z.string().nullable().optional(),
    reserve_in_usd: z.string().nullable().optional(),
    volume_usd: z
      .object({
        h1: z.string().nullable().optional(),
        h6: z.string().nullable().optional(),
        h24: z.string().nullable().optional(),
      })
      .nullable()
      .optional(),
    price_change_percentage: z
      .object({
        h1: z.string().nullable().optional(),
        h24: z.string().nullable().optional(),
      })
      .nullable()
      .optional(),
    transactions: z
      .object({
        h24: z
          .object({
            buys: z.number().optional(),
            sells: z.number().optional(),
            buyers: z.number().optional(),
            sellers: z.number().optional(),
          })
          .nullable()
          .optional(),
      })
      .nullable()
      .optional(),
  }),
  relationships: z
    .object({
      dex: z
        .object({
          data: z
            .object({
              id: z.string(),
              type: z.string().optional(),
            })
            .nullable()
            .optional(),
        })
        .nullable()
        .optional(),
    })
    .nullable()
    .optional(),
});

export const CoinGeckoPoolsResponseSchema = z.object({
  data: z.array(CoinGeckoPoolSchema),
});

export const CoinGeckoOhlcvResponseSchema = z.object({
  data: z.object({
    id: z.string().optional(),
    attributes: z.object({
      ohlcv_list: z.array(z.array(z.number()).min(5)),
    }),
  }),
});

export const CoinGeckoSearchPoolsResponseSchema = z.object({
  data: z.array(
    z.object({
      id: z.string(),
      type: z.string(),
      attributes: z.object({
        address: z.string(),
        name: z.string().nullable().optional(),
        base_token_price_usd: z.string().nullable().optional(),
        reserve_in_usd: z.string().nullable().optional(),
        volume_usd: z
          .object({
            h24: z.string().nullable().optional(),
          })
          .nullable()
          .optional(),
        price_change_percentage: z
          .object({
            h24: z.string().nullable().optional(),
          })
          .nullable()
          .optional(),
      }),
      relationships: z
        .object({
          base_token: z
            .object({
              data: z
                .object({
                  id: z.string(),
                  type: z.string().optional(),
                })
                .nullable()
                .optional(),
            })
            .nullable()
            .optional(),
        })
        .nullable()
        .optional(),
    })
  ),
  included: z
    .array(
      z.object({
        id: z.string(),
        type: z.string(),
        attributes: z.object({
          address: z.string(),
          name: z.string().nullable().optional(),
          symbol: z.string().nullable().optional(),
          decimals: z.number().nullable().optional(),
          image_url: z.string().nullable().optional(),
        }),
      })
    )
    .optional(),
});

export interface SparklinePoint {
  timestamp: number;
  priceUsd: number;
}

export interface NormalizedTokenSearchResult {
  mint: string;
  name: string;
  symbol: string;
  decimals: number;
  imageUrl: string | null;
  priceUsd: number | null;
  topPoolReserveUsd: number | null;
  volume24hUsd: number | null;
  priceChange24hPct: number | null;
  topPoolName: string | null;
}

export type LiquidityTier = "strong" | "moderate" | "low" | "insufficient";

export interface NormalizedPool {
  address: string;
  name: string;
  dex: string;
  reserveUsd: number | null;
  volume24hUsd: number | null;
  priceChange24hPct: number | null;
  txCount24h: number | null;
  buys24h: number | null;
  sells24h: number | null;
}

export interface NormalizedTokenMarket {
  mint: string;
  name: string;
  symbol: string;
  decimals: number | null;
  imageUrl: string | null;
  priceUsd: number | null;
  totalLiquidityUsd: number | null;
  volume24hUsd: number | null;
  marketCapUsd: number | null;
  fdvUsd: number | null;
  priceChange24hPct: number | null;
  txCount24h: number | null;
  pools: NormalizedPool[];
  sparkline24h: SparklinePoint[];
  liquidityTier: LiquidityTier;
  liquidityWarning: string | null;
  hasSufficientMarketData: boolean;
  /** Always Solana Mainnet for CoinGecko Onchain DEX API */
  marketDataNetwork: "solana-mainnet";
  fetchedAt: string;
  cached: boolean;
}

export interface CoinGeckoApiError {
  code:
    | "UNCONFIGURED"
    | "INVALID_MINT"
    | "RATE_LIMITED"
    | "NOT_FOUND"
    | "UPSTREAM_ERROR"
    | "VALIDATION_ERROR";
  message: string;
  retryAfterSeconds?: number;
}
