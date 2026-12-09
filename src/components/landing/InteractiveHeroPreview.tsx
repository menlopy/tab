"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Sparkles } from "lucide-react";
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
    <div className="rounded-3xl bg-[#111827] p-6 sm:p-7 text-[#F7F8F4] shadow-[0_24px_48px_-16px_rgba(17,24,39,0.32)] border border-[#111827]">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C7F36B]/15 px-3 py-1 text-xs font-semibold text-[#C7F36B]">
          {simulatedFunded ? (
            <CheckCircle2 className="h-3.5 w-3.5" />
          ) : (
            <span className="h-1.5 w-1.5 rounded-full bg-[#C7F36B]" />
          )}
          {simulatedFunded ? "Funded · Ready to Release" : "Open TAB"}
        </span>
        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#F7F8F4]/55">
          <Sparkles className="h-3 w-3 text-[#C7F36B]" />
          Live Preview
        </span>
      </div>

      <div className="mt-5">
        <h2 className="text-xl font-semibold tracking-tight">
          Lisbon Villa Weekend
        </h2>
        <p className="mt-1 text-xs text-[#F7F8F4]/65">
          4-night group booking · Releases automatically at 100%
        </p>
      </div>

      <div className="mt-5 space-y-2.5">
        <div className="flex items-baseline justify-between">
          <div>
            <span className="text-3xl font-bold tracking-tight">
              ${raisedUsd.toLocaleString()}.00
            </span>
            <span className="ml-1.5 text-xs text-[#F7F8F4]/60">
              USDC raised
            </span>
          </div>
          <span className="text-xs font-semibold text-[#C7F36B]">
            {pct}% of ${TARGET_USD.toLocaleString()}
          </span>
        </div>

        <div className="h-3 w-full overflow-hidden rounded-full bg-white/15">
          <div
            className="h-full rounded-full bg-[#C7F36B] transition-all duration-500 ease-out"
            style={{ width: `${pct}%` }}
          />
        </div>

        <div className="flex items-center justify-between text-[11px] text-[#F7F8F4]/60">
          <span>
            {simulatedFunded
              ? "100% funded — escrow unlocked"
              : `$${REMAINING_USD}.00 remaining`}
          </span>
          <span>2d 14h left</span>
        </div>
      </div>

      {/* Interactive live CoinGecko pay-with-any-token calculator */}
      <div className="mt-5 rounded-2xl border border-white/10 bg-white/5 p-3.5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[11px] font-medium text-[#F7F8F4]/70">
            Pay the last ${REMAINING_USD} with:
          </p>
          <div className="flex items-center gap-1">
            {HERO_TOKEN_SYMBOLS.map((sym) => {
              const active = sym === selectedSymbol;
              return (
                <button
                  key={sym}
                  type="button"
                  onClick={() => setSelectedSymbol(sym)}
                  className={`rounded-lg px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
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

        <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0B111E] px-3.5 py-2.5">
          <div>
            <p className="font-mono text-sm font-bold text-[#C7F36B]">
              {tokenQty !== null
                ? `~${formatTokenQty(tokenQty)} ${selectedSymbol}`
                : `Live ${selectedSymbol} quote`}
            </p>
            <p className="text-[10px] text-[#F7F8F4]/55">
              {priceUsd !== null
                ? `1 ${selectedSymbol} = ${formatUsd(priceUsd)}${
                    market?.totalLiquidityUsd
                      ? ` · ${formatCompactUsd(market.totalLiquidityUsd)} DEX TVL`
                      : ""
                  }`
                : "Live pricing via CoinGecko Onchain API"}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setSimulatedFunded((v) => !v)}
            className="shrink-0 rounded-lg border border-[#C7F36B]/40 bg-[#C7F36B]/15 px-2.5 py-1.5 text-[11px] font-semibold text-[#C7F36B] hover:bg-[#C7F36B]/25 transition-colors cursor-pointer"
          >
            {simulatedFunded ? "Reset" : "Try +$300"}
          </button>
        </div>
      </div>

      <div className="mt-5 space-y-2 border-t border-white/10 pt-4">
        <p className="text-[11px] font-medium uppercase tracking-wider text-[#F7F8F4]/50">
          Recent contributions
        </p>
        {[
          {
            wallet: "7xKp...9mQa",
            via: "Paid via SOL -> USDC",
            amount: "$300.00",
          },
          {
            wallet: "4nRv...2cLw",
            via: "Paid directly in USDC",
            amount: "$300.00",
          },
          {
            wallet: simulatedFunded ? "You (preview)" : "9bTz...6hYe",
            via: simulatedFunded
              ? `Paid via ${selectedSymbol} -> USDC`
              : "Paid via JUP -> USDC",
            amount: "$300.00",
          },
        ].map((row) => (
          <div
            key={row.wallet}
            className="flex items-center justify-between rounded-xl bg-white/6 px-3.5 py-2 text-xs"
          >
            <div>
              <p className="font-mono font-medium text-[#F7F8F4]">
                {row.wallet}
              </p>
              <p className="text-[11px] text-[#F7F8F4]/55">{row.via}</p>
            </div>
            <span className="font-semibold text-[#C7F36B]">{row.amount}</span>
          </div>
        ))}
      </div>

      <div className="mt-5">
        <Link
          href="/tabs/new"
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C7F36B] px-4 py-3 text-sm font-semibold text-[#111827] hover:bg-[#B8E855] transition-colors"
        >
          <span>Start your own TAB</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </div>
  );
}
