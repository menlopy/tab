import React from "react";
import { ExternalLink, RotateCcw, Users } from "lucide-react";
import { ContributionAccountData } from "@/lib/solana/codec";
import { SolanaNetworkMode } from "@/lib/config/networks";
import { getExplorerAddressUrl } from "@/lib/solana/explorer";
import { formatUsdc } from "@/lib/utils/amounts";
import { shortenAddress } from "@/lib/utils/format";

interface ContributorListProps {
  contributions: ContributionAccountData[];
  mode: SolanaNetworkMode;
  usdcSymbol: string;
  currentWallet?: string | null;
  loading?: boolean;
}

export function ContributorList({
  contributions,
  mode,
  usdcSymbol,
  currentWallet,
  loading = false,
}: ContributorListProps) {
  if (loading) {
    return (
      <div className="space-y-3">
        {[1, 2, 3].map((n) => (
          <div
            key={n}
            className="h-14 animate-pulse rounded-xl bg-[#111827]/6"
          />
        ))}
      </div>
    );
  }

  if (contributions.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#111827]/15 bg-[#F7F8F4]/70 px-6 py-10 text-center">
        <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-[#111827]/10 text-[#87919D]">
          <Users className="h-5 w-5" />
        </div>
        <p className="mt-3 text-sm font-semibold text-[#111827]">
          No contributions yet
        </p>
        <p className="mt-1 text-xs text-[#87919D]">
          Share the TAB link or QR code so participants can chip in from their
          Solana wallets.
        </p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-[#111827]/8 rounded-2xl border border-[#111827]/10 bg-white overflow-hidden">
      {contributions.map((item) => {
        const isCurrent =
          currentWallet && item.contributor === currentWallet;
        return (
          <div
            key={item.address}
            className="flex items-center justify-between gap-4 px-4 py-3.5 hover:bg-[#F7F8F4]/60 transition-colors"
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#111827] text-xs font-semibold text-[#C7F36B]">
                {item.contributor.slice(0, 2)}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <a
                    href={getExplorerAddressUrl(item.contributor, mode)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono text-sm font-medium text-[#111827] hover:underline truncate"
                  >
                    {shortenAddress(item.contributor, 5)}
                    <ExternalLink className="h-3 w-3 text-[#87919D]" />
                  </a>
                  {isCurrent && (
                    <span className="rounded-full bg-[#C7F36B]/45 px-2 py-0.5 text-[10px] font-semibold text-[#111827]">
                      You
                    </span>
                  )}
                </div>
                {item.refunded && (
                  <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-amber-700 font-medium">
                    <RotateCcw className="h-3 w-3" />
                    Refunded to wallet
                  </p>
                )}
              </div>
            </div>

            <div className="text-right shrink-0">
              <p className="text-sm font-semibold text-[#111827]">
                {formatUsdc(item.amount, {
                  showSymbol: true,
                  symbol: usdcSymbol,
                })}
              </p>
              <p className="text-[11px] text-[#87919D]">On-chain escrow</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
