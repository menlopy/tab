"use client";

import React from "react";
import Link from "next/link";
import { ArrowUpRight, Clock, User } from "lucide-react";
import { getTabUiState, TabAccountData } from "@/lib/solana/codec";
import {
  calculateProgressPercent,
  calculateRemaining,
  formatUsdc,
} from "@/lib/utils/amounts";
import { formatCountdown, shortenAddress } from "@/lib/utils/format";
import { StatusBadge } from "./StatusBadge";
import { ProgressBar } from "./ProgressBar";

interface TabCardProps {
  tab: TabAccountData;
  usdcSymbol?: string;
  userContribution?: bigint;
  userRefunded?: boolean;
}

export function TabCard({
  tab,
  usdcSymbol = "USDC",
  userContribution,
  userRefunded,
}: TabCardProps) {
  const uiState = getTabUiState(tab);
  const pct = calculateProgressPercent(tab.totalContributed, tab.targetAmount);
  const remaining = calculateRemaining(tab.targetAmount, tab.totalContributed);
  const countdown = formatCountdown(tab.deadline);

  return (
    <Link
      href={`/tabs/${tab.address}`}
      className="group flex flex-col justify-between rounded-2xl border border-[#111827]/12 bg-white p-5 shadow-[0_1px_2px_rgba(17,24,39,0.04)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[#111827]/30 hover:shadow-[0_14px_30px_-14px_rgba(17,24,39,0.16)]"
    >
      <div>
        <div className="flex items-start justify-between gap-3">
          <StatusBadge state={uiState} />
          <span className="inline-flex items-center gap-1 text-xs text-[#87919D]">
            <Clock className="h-3.5 w-3.5" />
            {countdown.label}
          </span>
        </div>

        <div className="mt-3.5">
          <h3 className="text-base font-semibold text-[#111827] group-hover:text-[#111827] line-clamp-1">
            {tab.title}
          </h3>
          {tab.description ? (
            <p className="mt-1 text-sm text-[#87919D] line-clamp-2 leading-relaxed">
              {tab.description}
            </p>
          ) : (
            <p className="mt-1 text-sm text-[#87919D]/70 italic">
              Group purchase escrow
            </p>
          )}
        </div>
      </div>

      <div className="mt-5 space-y-3">
        <div>
          <div className="mb-1.5 flex items-baseline justify-between text-sm">
            <span className="font-mono tab-num font-bold text-[#111827]">
              {formatUsdc(tab.totalContributed, {
                showSymbol: true,
                symbol: usdcSymbol,
              })}
            </span>
            <span className="font-mono tab-num text-xs font-medium text-[#64707D]">
              / {formatUsdc(tab.targetAmount)} ({Math.round(pct)}%)
            </span>
          </div>
          <ProgressBar
            contributed={tab.totalContributed}
            target={tab.targetAmount}
            height="sm"
          />
        </div>

        {userContribution !== undefined && userContribution > BigInt(0) && (
          <div className="flex items-center justify-between rounded-xl bg-[#F7F8F4] px-3 py-2 text-xs">
            <span className="text-[#87919D]">Your contribution</span>
            <span className="font-semibold text-[#111827]">
              {formatUsdc(userContribution, {
                showSymbol: true,
                symbol: usdcSymbol,
              })}
              {userRefunded ? " · Refunded" : ""}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-[#111827]/8 pt-3 text-xs text-[#87919D]">
          <span className="inline-flex items-center gap-1.5 font-mono">
            <User className="h-3.5 w-3.5" />
            {shortenAddress(tab.recipient, 4)}
          </span>
          <span className="inline-flex items-center gap-1 font-semibold text-[#111827]">
            {remaining > BigInt(0) && uiState === "open"
              ? `${formatUsdc(remaining)} left`
              : "View TAB"}
            <ArrowUpRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
          </span>
        </div>
      </div>
    </Link>
  );
}
