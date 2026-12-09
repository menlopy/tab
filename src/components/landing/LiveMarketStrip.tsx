"use client";

import React, { useEffect, useState } from "react";
import { MAINNET_SUPPORTED_TOKENS } from "@/lib/config/tokens";
import { NormalizedTokenMarket } from "@/lib/coingecko/types";
import { formatCompactUsd, formatUsd } from "@/lib/utils/format";

const STRIP_TOKENS = MAINNET_SUPPORTED_TOKENS.filter((t) => !t.isUsdc);

export function LiveMarketStrip() {
  const [marketMap, setMarketMap] = useState<
    Record<string, NormalizedTokenMarket>
  >({});

  useEffect(() => {
    let active = true;
    fetch("/api/coingecko/tokens")
      .then((r) => r.json())
      .then((json) => {
        if (active && json?.ok && json.data) {
          setMarketMap(json.data);
        }
      })
      .catch(() => {
        // Silent degrade
      });
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="border-y border-[#111827]/10 bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-[#64707D]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Solana DEX
          </span>

          {STRIP_TOKENS.map((token) => {
            const market = marketMap[token.coingeckoMint];
            return (
              <div
                key={token.mint}
                className="flex items-baseline gap-1.5 text-xs"
                title={
                  market?.totalLiquidityUsd
                    ? `${token.name} · ${formatCompactUsd(market.totalLiquidityUsd)} DEX TVL`
                    : token.name
                }
              >
                <span className="font-semibold text-[#111827]">
                  {token.symbol}
                </span>
                <span className="font-mono tab-num text-[#64707D]">
                  {market?.priceUsd ? formatUsd(market.priceUsd) : "—"}
                </span>
              </div>
            );
          })}
        </div>

        <a
          href="https://www.coingecko.com/en/api"
          target="_blank"
          rel="noopener noreferrer"
          className="text-[11px] font-medium text-[#64707D] hover:text-[#111827] transition-colors"
        >
          Live reference prices · CoinGecko
        </a>
      </div>
    </div>
  );
}
