"use client";

import React from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  Calculator,
  Clock,
  Droplets,
  Info,
  RefreshCw,
} from "lucide-react";
import {
  CoinGeckoApiError,
  LiquidityTier,
  NormalizedTokenMarket,
} from "@/lib/coingecko/types";
import { SupportedToken } from "@/lib/config/tokens";
import { SolanaNetworkMode } from "@/lib/config/networks";
import { CoinGeckoAttribution } from "@/components/brand/CoinGeckoAttribution";
import { SparklineChart } from "@/components/contribute/SparklineChart";
import { formatCompactUsd, formatUsd } from "@/lib/utils/format";

interface CoinGeckoIntelPanelProps {
  token: SupportedToken;
  networkMode: SolanaNetworkMode;
  marketData: NormalizedTokenMarket | null;
  loading: boolean;
  error: CoinGeckoApiError | null;
  remainingUsdc?: bigint;
  enteredTokenAmount?: number | null;
  onApplyEstimatedAmount?: (amountText: string) => void;
  onRefresh: () => void;
}

function formatEstimatedTokenQty(qty: number): string {
  if (!Number.isFinite(qty) || qty <= 0) return "0";
  if (qty >= 10_000) return Math.round(qty).toString();
  if (qty >= 100) return qty.toFixed(2);
  if (qty >= 1) return qty.toFixed(4);
  return qty.toFixed(6);
}

const TIER_STYLES: Record<
  LiquidityTier,
  { label: string; className: string }
> = {
  strong: {
    label: "Strong DEX liquidity",
    className: "bg-emerald-50 text-emerald-800 border-emerald-200",
  },
  moderate: {
    label: "Moderate DEX liquidity",
    className: "bg-sky-50 text-sky-800 border-sky-200",
  },
  low: {
    label: "Low liquidity warning",
    className: "bg-amber-50 text-amber-900 border-amber-200",
  },
  insufficient: {
    label: "Insufficient market data",
    className: "bg-red-50 text-red-800 border-red-200",
  },
};

export function CoinGeckoIntelPanel({
  token,
  networkMode,
  marketData,
  loading,
  error,
  remainingUsdc,
  enteredTokenAmount,
  onApplyEstimatedAmount,
  onRefresh,
}: CoinGeckoIntelPanelProps) {
  const tierInfo = marketData ? TIER_STYLES[marketData.liquidityTier] : null;
  const remainingUsd =
    remainingUsdc !== undefined ? Number(remainingUsdc) / 1_000_000 : null;
  const estimatedTokensForRemaining =
    !token.directEscrowAsset &&
    remainingUsd !== null &&
    remainingUsd > 0 &&
    marketData?.priceUsd &&
    marketData.priceUsd > 0
      ? remainingUsd / marketData.priceUsd
      : null;
  const enteredUsdValue =
    enteredTokenAmount &&
    enteredTokenAmount > 0 &&
    marketData?.priceUsd &&
    marketData.priceUsd > 0
      ? enteredTokenAmount * marketData.priceUsd
      : null;
  const topPoolReserve = marketData?.pools[0]?.reserveUsd ?? marketData?.totalLiquidityUsd ?? null;
  const activeUsdForImpact = enteredUsdValue ?? remainingUsd;
  const poolSharePct =
    activeUsdForImpact &&
    activeUsdForImpact > 0 &&
    topPoolReserve &&
    topPoolReserve > 0
      ? (activeUsdForImpact / topPoolReserve) * 100
      : null;

  const swapStatusLabel = token.directEscrowAsset
    ? networkMode === "devnet"
      ? "Direct Test-USDC Escrow Deposit"
      : "Direct Mainnet USDC Deposit"
    : networkMode === "mainnet-beta"
      ? "Swappable via Jupiter V2 -> USDC"
      : "Mainnet-Only Swap (Devnet Preview)";

  return (
    <div className="rounded-2xl border border-[#111827]/10 bg-white p-5 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm font-semibold text-[#111827]">
              Token Market Intelligence
            </h3>
            <span className="rounded-full bg-[#F7F8F4] border border-[#111827]/10 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#87919D]">
              Solana Mainnet Data
            </span>
          </div>
          <p className="mt-0.5 text-xs text-[#87919D]">
            Mint-verified pricing and DEX liquidity for{" "}
            <span className="font-medium text-[#111827]">{token.name}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-lg border border-[#111827]/10 px-2.5 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F7F8F4] disabled:opacity-50 cursor-pointer"
          title="Refresh CoinGecko market data"
        >
          <RefreshCw
            className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
          />
          <span>Refresh</span>
        </button>
      </div>

      {/* Clear separation between market-data availability and swap availability */}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#111827]/5 px-2.5 py-1 font-medium text-[#111827]">
          Payment route: {swapStatusLabel}
        </span>
        {tierInfo && (
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-1 font-semibold ${tierInfo.className}`}
          >
            {tierInfo.label}
          </span>
        )}
      </div>

      {loading && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-16 animate-pulse rounded-xl bg-[#111827]/6"
            />
          ))}
        </div>
      )}

      {!loading && error && (
        <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950 space-y-1.5">
          <div className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0" />
            <span>
              {error.code === "UNCONFIGURED"
                ? "CoinGecko API Key Required"
                : error.code === "RATE_LIMITED"
                  ? "CoinGecko Rate Limit Reached"
                  : "CoinGecko Market Data Unavailable"}
            </span>
          </div>
          <p className="text-amber-900/90 leading-relaxed">{error.message}</p>
          {error.code === "UNCONFIGURED" && (
            <p className="text-[11px] text-amber-800/80">
              TAB never substitutes fabricated numbers when CoinGecko data is
              unavailable. Add{" "}
              <code className="rounded bg-amber-900/10 px-1 py-0.5 font-mono">
                COINGECKO_API_KEY
              </code>{" "}
              to{" "}
              <code className="rounded bg-amber-900/10 px-1 py-0.5 font-mono">
                .env.local
              </code>{" "}
              and restart the server.
            </p>
          )}
        </div>
      )}

      {!loading && !error && marketData && (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-[#F7F8F4] p-3">
              <p className="text-[11px] font-medium text-[#87919D]">
                Reference Price
              </p>
              <p className="mt-1 text-base font-semibold text-[#111827]">
                {formatUsd(marketData.priceUsd)}
              </p>
              {marketData.priceChange24hPct !== null && (
                <p
                  className={`mt-0.5 text-[11px] font-medium ${
                    marketData.priceChange24hPct >= 0
                      ? "text-emerald-700"
                      : "text-red-600"
                  }`}
                >
                  {marketData.priceChange24hPct >= 0 ? "+" : ""}
                  {marketData.priceChange24hPct.toFixed(2)}% (24h)
                </p>
              )}
            </div>

            <div className="rounded-xl bg-[#F7F8F4] p-3">
              <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#87919D]">
                <Droplets className="h-3 w-3" />
                DEX Liquidity
              </p>
              <p className="mt-1 text-base font-semibold text-[#111827]">
                {formatCompactUsd(marketData.totalLiquidityUsd)}
              </p>
              <p className="mt-0.5 text-[11px] text-[#87919D]">
                Total pool reserves
              </p>
            </div>

            <div className="rounded-xl bg-[#F7F8F4] p-3">
              <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#87919D]">
                <BarChart3 className="h-3 w-3" />
                24h Volume
              </p>
              <p className="mt-1 text-base font-semibold text-[#111827]">
                {formatCompactUsd(marketData.volume24hUsd)}
              </p>
              <p className="mt-0.5 text-[11px] text-[#87919D]">
                Solana DEX volume
              </p>
            </div>

            <div className="rounded-xl bg-[#F7F8F4] p-3">
              <p className="inline-flex items-center gap-1 text-[11px] font-medium text-[#87919D]">
                <Activity className="h-3 w-3" />
                24h Activity
              </p>
              <p className="mt-1 text-base font-semibold text-[#111827]">
                {marketData.txCount24h !== null
                  ? marketData.txCount24h.toLocaleString()
                  : `${marketData.pools.length} pools`}
              </p>
              <p className="mt-0.5 text-[11px] text-[#87919D]">
                {marketData.txCount24h !== null
                  ? "Top pool swaps"
                  : "Indexed pools"}
              </p>
            </div>
          </div>

          {marketData.sparkline24h && marketData.sparkline24h.length >= 2 && (
            <SparklineChart
              points={marketData.sparkline24h}
              symbol={token.symbol}
            />
          )}

          {!token.directEscrowAsset &&
            estimatedTokensForRemaining !== null &&
            remainingUsd !== null && (
              <div className="rounded-xl border border-[#111827]/12 bg-[#111827] p-4 text-[#F7F8F4] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C7F36B]">
                    <Calculator className="h-3.5 w-3.5" />
                    Live Pay-With-{token.symbol} Estimator
                  </span>
                  <span className="text-[10px] text-[#F7F8F4]/60">
                    CoinGecko Ref Price
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs text-[#F7F8F4]/75">
                    To cover remaining {formatUsd(remainingUsd)}:
                  </span>
                  <span className="font-mono text-sm font-bold text-[#C7F36B]">
                    ~{Number(formatEstimatedTokenQty(estimatedTokensForRemaining)).toLocaleString()}{" "}
                    {token.symbol}
                  </span>
                </div>

                {enteredUsdValue !== null && (
                  <div className="flex items-baseline justify-between gap-2 text-xs border-t border-white/10 pt-2">
                    <span className="text-[#F7F8F4]/70">
                      Your entered amount value:
                    </span>
                    <span className="font-semibold text-[#F7F8F4]">
                      ~{formatUsd(enteredUsdValue)}
                    </span>
                  </div>
                )}

                {poolSharePct !== null && (
                  <div className="flex items-center justify-between gap-2 text-[11px] border-t border-white/10 pt-2">
                    <span className="text-[#F7F8F4]/65">
                      Order vs. top pool TVL:
                    </span>
                    <span
                      className={`font-semibold ${
                        poolSharePct > 1
                          ? "text-amber-300"
                          : poolSharePct > 0.1
                            ? "text-sky-300"
                            : "text-[#C7F36B]"
                      }`}
                    >
                      {poolSharePct < 0.01
                        ? "<0.01% (Deep)"
                        : `${poolSharePct.toFixed(2)}%${
                            poolSharePct > 1 ? " (High impact)" : " (Healthy)"
                          }`}
                    </span>
                  </div>
                )}

                {onApplyEstimatedAmount && (
                  <button
                    type="button"
                    onClick={() =>
                      onApplyEstimatedAmount(
                        formatEstimatedTokenQty(estimatedTokensForRemaining)
                      )
                    }
                    className="w-full rounded-lg bg-[#C7F36B] px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-[#B8E855] transition-colors cursor-pointer"
                  >
                    Preview ~{Number(formatEstimatedTokenQty(estimatedTokensForRemaining)).toLocaleString()}{" "}
                    {token.symbol} in calculator
                  </button>
                )}
              </div>
            )}

          {marketData.liquidityWarning && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-700 mt-0.5" />
              <p className="leading-relaxed">{marketData.liquidityWarning}</p>
            </div>
          )}

          {marketData.pools.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#111827]">
                Top Solana Liquidity Pools
              </p>
              <div className="divide-y divide-[#111827]/8 rounded-xl border border-[#111827]/8 overflow-hidden">
                {marketData.pools.slice(0, 3).map((pool) => (
                  <div
                    key={pool.address}
                    className="flex items-center justify-between gap-3 bg-[#F7F8F4]/50 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-[#111827] truncate">
                        {pool.name}
                      </p>
                      <p className="text-[11px] text-[#87919D] uppercase">
                        {pool.dex.replace(/_/g, " ")}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-semibold text-[#111827]">
                        {formatCompactUsd(pool.reserveUsd)} TVL
                      </p>
                      <p className="text-[11px] text-[#87919D]">
                        {formatCompactUsd(pool.volume24hUsd)} 24h vol
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#111827]/8 text-[11px] text-[#87919D]">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              Updated{" "}
              {new Date(marketData.fetchedAt).toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
                second: "2-digit",
              })}
              {marketData.cached ? " (cached)" : " (live)"}
            </span>
            <CoinGeckoAttribution compact />
          </div>
        </>
      )}

      {!marketData && (
        <div className="flex items-center justify-between pt-2 border-t border-[#111827]/8">
          <CoinGeckoAttribution compact />
        </div>
      )}

      <p className="flex items-start gap-1.5 text-[11px] text-[#87919D] leading-relaxed">
        <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
        <span>
          CoinGecko metrics reflect observed DEX pricing and pool liquidity only;
          they do not constitute a security audit or prove token safety.
        </span>
      </p>
    </div>
  );
}
