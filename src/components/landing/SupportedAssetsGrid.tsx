"use client";

import React, { useEffect, useState } from "react";
import { AlertCircle, Droplets, TrendingUp } from "lucide-react";
import { MAINNET_SUPPORTED_TOKENS } from "@/lib/config/tokens";
import {
  CoinGeckoApiError,
  NormalizedTokenMarket,
} from "@/lib/coingecko/types";
import { CoinGeckoAttribution } from "@/components/brand/CoinGeckoAttribution";
import { formatCompactUsd, formatUsd } from "@/lib/utils/format";

export function SupportedAssetsGrid() {
  const [marketMap, setMarketMap] = useState<
    Record<string, NormalizedTokenMarket>
  >({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<CoinGeckoApiError | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await fetch("/api/coingecko/tokens");
        const json = await res.json();
        if (!active) return;
        if (!res.ok || !json.ok) {
          setError(
            json.error || {
              code: "UPSTREAM_ERROR",
              message: "Could not load CoinGecko market data.",
            }
          );
        } else {
          setMarketMap(json.data || {});
        }
      } catch {
        if (!active) return;
        setError({
          code: "UPSTREAM_ERROR",
          message: "Unable to reach CoinGecko market endpoint.",
        });
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#87919D]">
            Supported Payment Assets
          </p>
          <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#111827]">
            Pay with tokens you already hold.
          </h2>
          <p className="mt-2 max-w-2xl text-sm text-[#87919D]">
            Every contribution settles into the TAB escrow as USDC. CoinGecko
            powers live Solana pricing and DEX liquidity intelligence before any
            swap executes on Mainnet.
          </p>
        </div>
        <CoinGeckoAttribution />
      </div>

      {!loading && error && (
        <div className="flex items-start gap-2.5 rounded-2xl border border-[#111827]/10 bg-white px-4 py-3.5 text-xs text-[#87919D]">
          <AlertCircle className="h-4 w-4 shrink-0 text-[#111827] mt-0.5" />
          <p>
            <strong className="font-semibold text-[#111827]">
              Live CoinGecko market metrics unavailable:
            </strong>{" "}
            {error.message}
          </p>
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {MAINNET_SUPPORTED_TOKENS.map((token) => {
          const market = marketMap[token.coingeckoMint];
          return (
            <div
              key={token.mint}
              className="rounded-2xl border border-[#111827]/12 bg-white p-4 shadow-[0_1px_2px_rgba(17,24,39,0.03)] transition-all hover:border-[#111827]/30"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div
                    className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                    style={{ backgroundColor: token.accentColor }}
                  >
                    {token.symbol.slice(0, 3)}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[#111827] truncate">
                      {token.symbol}
                    </p>
                    <p className="text-xs text-[#87919D] truncate">
                      {token.name}
                    </p>
                  </div>
                </div>
                <span className="rounded-full bg-[#F7F8F4] px-2 py-0.5 text-[10px] font-medium text-[#87919D]">
                  {token.isUsdc ? "Direct" : "Via Jupiter"}
                </span>
              </div>

              <div className="mt-4 pt-3 border-t border-[#111827]/8">
                {loading ? (
                  <div className="h-8 animate-pulse rounded-lg bg-[#111827]/6" />
                ) : market ? (
                  <div className="flex items-end justify-between gap-2">
                    <div>
                      <p className="text-[11px] text-[#64707D]">Price</p>
                      <p className="font-mono tab-num text-sm font-bold text-[#111827]">
                        {formatUsd(market.priceUsd)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="inline-flex items-center gap-1 text-[11px] text-[#64707D]">
                        <Droplets className="h-3 w-3" />
                        Liquidity
                      </p>
                      <p className="font-mono tab-num text-xs font-semibold text-[#111827]">
                        {formatCompactUsd(market.totalLiquidityUsd)}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between text-xs text-[#87919D]">
                    <span className="inline-flex items-center gap-1">
                      <TrendingUp className="h-3.5 w-3.5" />
                      {token.category}
                    </span>
                    <span className="font-mono text-[11px]">
                      {token.decimals} dec
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
