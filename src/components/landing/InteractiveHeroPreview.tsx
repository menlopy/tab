"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Lock } from "lucide-react";
import { MAINNET_SUPPORTED_TOKENS } from "@/lib/config/tokens";
import { NormalizedTokenMarket } from "@/lib/coingecko/types";
import { formatCompactUsd, formatUsd } from "@/lib/utils/format";

const HERO_TOKEN_SYMBOLS = ["SOL", "BONK", "JUP", "USDC"] as const;
const REMAINING_USD = 300;
const TARGET_USD = 1200;

function formatTokenQty(qty: number): string {
  if (!Number.isFinite(qty) || qty <= 0) return "—";
  if (qty >= 1_000_000) return `${(qty / 1_000_000).toFixed(2)}M`;
  if (qty >= 10_000) return Math.round(qty).toLocaleString();
  if (qty >= 100) return qty.toFixed(1);
  if (qty >= 1) return qty.toFixed(3);
  return qty.toFixed(5);
}

export function InteractiveHeroPreview() {
  const heroTokens = MAINNET_SUPPORTED_TOKENS.filter((t) =>
    (HERO_TOKEN_SYMBOLS as readonly string[]).includes(t.symbol)
  );

  const [selectedSymbol, setSelectedSymbol] = useState<string>("SOL");
  const [simulatedFunded, setSimulatedFunded] = useState(false);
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
        // Silently degrade if market route is unavailable
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedToken =
    heroTokens.find((t) => t.symbol === selectedSymbol) ?? heroTokens[0];
  const market = selectedToken ? marketMap[selectedToken.coingeckoMint] : null;
  const priceUsd =
    selectedToken?.isUsdc
      ? 1
      : market?.priceUsd && market.priceUsd > 0
        ? market.priceUsd
        : null;
  const tokenQty = priceUsd ? REMAINING_USD / priceUsd : null;

  const raisedUsd = simulatedFunded ? TARGET_USD : TARGET_USD - REMAINING_USD;
  const pct = simulatedFunded ? 100 : 75;

  return (
    <div className="relative overflow-hidden rounded-[26px] bg-[#0B111E] text-[#F7F8F4] shadow-[0_32px_64px_-20px_rgba(11,17,30,0.42)] border border-[#111827]">
      {/* Signature lime ledger edge */}
      <div className="h-1.5 w-full bg-[#C7F36B]" />

      <div className="p-6 sm:p-7">
        {/* Top receipt header */}
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C7F36B]/14 border border-[#C7F36B]/25 px-3 py-1 text-[11px] font-semibold text-[#C7F36B]">
            {simulatedFunded ? (
              <CheckCircle2 className="h-3.5 w-3.5" />
            ) : (
              <span className="h-1.5 w-1.5 rounded-full bg-[#C7F36B]" />
            )}
            {simulatedFunded ? "FUNDED · READY TO RELEASE" : "OPEN ESCROW TAB"}
          </span>
          <span className="font-mono text-[11px] text-[#F7F8F4]/45">
            TAB #0419
          </span>
        </div>

        {/* Purchase title & progress */}
        <div className="mt-5">
          <h2 className="text-2xl font-bold tracking-tight text-[#F7F8F4]">
            Lisbon Villa Weekend
          </h2>
          <p className="mt-1 text-xs text-[#F7F8F4]/60">
            4-night group booking · Releases strictly to host at 100%
          </p>
        </div>

        <div className="mt-5 space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <div className="flex items-baseline gap-2">
              <span className="font-mono tab-num text-3xl font-bold tracking-tight text-[#F7F8F4]">
                ${raisedUsd.toLocaleString()}.00
              </span>
              <span className="text-xs text-[#F7F8F4]/55">USDC</span>
            </div>
            <span className="font-mono tab-num text-xs font-semibold text-[#C7F36B]">
              {pct}% / ${TARGET_USD.toLocaleString()}
            </span>
          </div>

          <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/12">
            <div
              className="h-full rounded-full bg-[#C7F36B] transition-all duration-500 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>

          <div className="flex items-center justify-between font-mono tab-num text-[11px] text-[#F7F8F4]/55">
            <span>
              {simulatedFunded
                ? "Target reached — vault unlocked"
                : `$${REMAINING_USD}.00 remaining`}
            </span>
            <span>2d 14h left</span>
          </div>
        </div>

        {/* Perforated receipt tear-line */}
        <div className="tab-receipt-tear my-5" />

        {/* Interactive live CoinGecko pay-with-any-token calculator */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#F7F8F4]/55">
              Cover last ${REMAINING_USD} with
            </p>
            <div className="flex items-center gap-1">
              {HERO_TOKEN_SYMBOLS.map((sym) => {
                const active = sym === selectedSymbol;
                return (
                  <button
                    key={sym}
                    type="button"
                    onClick={() => setSelectedSymbol(sym)}
                    className={`rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold transition-all active:scale-95 cursor-pointer ${
                      active
                        ? "bg-[#C7F36B] text-[#111827]"
                        : "bg-white/8 text-[#F7F8F4]/75 hover:bg-white/15"
                    }`}
                  >
                    {sym}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/[0.04] px-3.5 py-3">
            <div className="min-w-0">
              <p className="font-mono tab-num text-sm font-bold text-[#C7F36B] truncate">
                {tokenQty !== null
                  ? `~${formatTokenQty(tokenQty)} ${selectedSymbol}`
                  : `Live ${selectedSymbol} quote`}
              </p>
              <p className="mt-0.5 font-mono tab-num text-[10px] text-[#F7F8F4]/55 truncate">
                {priceUsd !== null
                  ? `1 ${selectedSymbol} = ${formatUsd(priceUsd)}${
                      market?.totalLiquidityUsd
                        ? ` · ${formatCompactUsd(market.totalLiquidityUsd)} TVL`
                        : ""
                    }`
                  : "Live CoinGecko DEX price"}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSimulatedFunded((v) => !v)}
              className="shrink-0 rounded-lg border border-[#C7F36B]/40 bg-[#C7F36B]/12 px-3 py-1.5 text-[11px] font-semibold text-[#C7F36B] hover:bg-[#C7F36B]/22 active:scale-95 transition-all cursor-pointer"
            >
              {simulatedFunded ? "Reset" : "Simulate +$300"}
            </button>
          </div>
        </div>

        {/* Ledger entries */}
        <div className="mt-5 space-y-1.5">
          {[
            {
              wallet: "7xKp...9mQa",
              via: "SOL → USDC",
              amount: "$300.00",
            },
            {
              wallet: "4nRv...2cLw",
              via: "Direct USDC",
              amount: "$300.00",
            },
            {
              wallet: simulatedFunded ? "You (preview)" : "9bTz...6hYe",
              via: simulatedFunded
                ? `${selectedSymbol} → USDC`
                : "JUP → USDC",
              amount: "$300.00",
            },
          ].map((row) => (
            <div
              key={row.wallet}
              className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-mono font-medium text-[#F7F8F4]">
                  {row.wallet}
                </span>
                <span className="rounded bg-white/8 px-1.5 py-0.5 font-mono text-[10px] text-[#F7F8F4]/60">
                  {row.via}
                </span>
              </div>
              <span className="font-mono tab-num font-semibold text-[#C7F36B]">
                {row.amount}
              </span>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between gap-3 pt-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-[#F7F8F4]/50">
            <Lock className="h-3 w-3 text-[#C7F36B]" />
            PDA Vault Escrow
          </span>
          <Link
            href="/tabs/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C7F36B] px-4 py-2.5 text-xs font-bold text-[#111827] hover:bg-[#B6E653] active:scale-[0.98] transition-all"
          >
            <span>Open a real TAB</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
