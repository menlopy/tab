import React from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ExternalLink } from "lucide-react";
import { SolanaNetworkMode } from "@/lib/config/networks";
import { TabAccountData } from "@/lib/solana/codec";
import { getExplorerTxUrl } from "@/lib/solana/explorer";
import {
  calculateProgressPercent,
  formatUsdc,
} from "@/lib/utils/amounts";
import { shortenAddress } from "@/lib/utils/format";
import { ProgressBar } from "@/components/tabs/ProgressBar";

interface ContributionSuccessProps {
  tab: TabAccountData;
  contributedUsdc: bigint;
  usdcSymbol: string;
  inputTokenSummary?: string | null;
  depositSignature: string;
  swapSignature?: string | null;
  mode: SolanaNetworkMode;
}

export function ContributionSuccess({
  tab,
  contributedUsdc,
  usdcSymbol,
  inputTokenSummary,
  depositSignature,
  swapSignature,
  mode,
}: ContributionSuccessProps) {
  const pct = calculateProgressPercent(tab.totalContributed, tab.targetAmount);

  return (
    <div className="mx-auto max-w-xl rounded-2xl border border-[#111827]/10 bg-white p-6 sm:p-8 shadow-xs space-y-6">
      <div className="text-center space-y-3">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#111827] text-[#C7F36B]">
          <CheckCircle2 className="h-7 w-7" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
          Contribution confirmed
        </h1>
        <p className="text-sm text-[#87919D]">
          Your contribution is secured in the TAB escrow.
        </p>
      </div>

      <div className="rounded-2xl bg-[#F7F8F4] p-5 space-y-3 text-sm">
        <div className="flex items-center justify-between">
          <span className="text-[#87919D]">Escrowed amount</span>
          <span className="text-base font-bold text-[#111827]">
            {formatUsdc(contributedUsdc, {
              showSymbol: true,
              symbol: usdcSymbol,
            })}
          </span>
        </div>

        {inputTokenSummary && (
          <div className="flex items-center justify-between">
            <span className="text-[#87919D]">Original payment asset</span>
            <span className="font-medium text-[#111827]">
              {inputTokenSummary}
            </span>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-[#111827]/8 pt-3">
          <span className="text-[#87919D]">Escrow deposit tx</span>
          <a
            href={getExplorerTxUrl(depositSignature, mode)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 font-mono text-xs font-medium text-[#111827] hover:underline"
          >
            {shortenAddress(depositSignature, 6)}
            <ExternalLink className="h-3.5 w-3.5 text-[#87919D]" />
          </a>
        </div>

        {swapSignature && (
          <div className="flex items-center justify-between">
            <span className="text-[#87919D]">Jupiter swap tx</span>
            <a
              href={getExplorerTxUrl(swapSignature, mode)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-mono text-xs font-medium text-[#111827] hover:underline"
            >
              {shortenAddress(swapSignature, 6)}
              <ExternalLink className="h-3.5 w-3.5 text-[#87919D]" />
            </a>
          </div>
        )}
      </div>

      <div className="rounded-2xl bg-[#111827] p-5 text-[#F7F8F4] space-y-3">
        <div className="flex items-baseline justify-between">
          <p className="text-xs font-medium text-[#F7F8F4]/70">
            Updated group progress · {tab.title}
          </p>
          <p className="text-xs font-semibold text-[#C7F36B]">
            {Math.round(pct)}%
          </p>
        </div>
        <ProgressBar
          contributed={tab.totalContributed}
          target={tab.targetAmount}
          darkTrack
        />
        <div className="flex items-baseline justify-between text-xs text-[#F7F8F4]/80">
          <span>
            {formatUsdc(tab.totalContributed, {
              showSymbol: true,
              symbol: usdcSymbol,
            })}{" "}
            raised
          </span>
          <span>Goal {formatUsdc(tab.targetAmount)}</span>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <Link
          href={`/tabs/${tab.address}`}
          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#C7F36B] px-5 py-3 text-sm font-semibold text-[#111827] hover:bg-[#B8E855] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to TAB details
        </Link>
        <Link
          href="/dashboard"
          className="inline-flex items-center justify-center rounded-xl border border-[#111827]/12 px-5 py-3 text-sm font-semibold text-[#111827] hover:bg-[#F7F8F4] transition-colors"
        >
          Dashboard
        </Link>
      </div>
    </div>
  );
}
