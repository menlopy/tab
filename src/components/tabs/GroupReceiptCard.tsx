"use client";

import React, { useState } from "react";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Receipt,
  Sparkles,
} from "lucide-react";
import {
  ContributionAccountData,
  TabAccountData,
  TabUiState,
} from "@/lib/solana/codec";
import { SolanaNetworkMode } from "@/lib/config/networks";
import { getExplorerAddressUrl } from "@/lib/solana/explorer";
import { formatUsdc } from "@/lib/utils/amounts";
import { formatTimestamp, shortenAddress } from "@/lib/utils/format";

interface GroupReceiptCardProps {
  tab: TabAccountData;
  uiState: TabUiState;
  contributions: ContributionAccountData[];
  mode: SolanaNetworkMode;
  usdcSymbol: string;
}

export function GroupReceiptCard({
  tab,
  uiState,
  contributions,
  mode,
  usdcSymbol,
}: GroupReceiptCardProps) {
  const [copied, setCopied] = useState(false);

  if (uiState !== "completed" && uiState !== "funded_ready") {
    return null;
  }

  const isCompleted = uiState === "completed";
  const explorerUrl = getExplorerAddressUrl(tab.address, mode);

  const sortedContributors = [...contributions].sort((a, b) =>
    b.amount > a.amount ? 1 : b.amount < a.amount ? -1 : 0
  );

  function buildPlainTextReceipt(): string {
    const lines = [
      `TAB On-Chain Group Receipt`,
      `==============================`,
      `Purchase: ${tab.title}`,
      `Status: ${isCompleted ? "SETTLED & RELEASED" : "100% FUNDED (READY FOR RELEASE)"}`,
      `Total: ${formatUsdc(tab.totalContributed, { showSymbol: true, symbol: usdcSymbol })}`,
      `Recipient: ${tab.recipient}`,
      `Network: ${mode === "devnet" ? "Solana Devnet" : "Solana Mainnet"}`,
      ``,
      `Contributors (${sortedContributors.length}):`,
      ...sortedContributors.map((c, idx) => {
        const sharePct =
          tab.targetAmount > BigInt(0)
            ? Number((c.amount * BigInt(10000)) / tab.targetAmount) / 100
            : 0;
        return `${idx + 1}. ${shortenAddress(c.contributor, 5)} — ${formatUsdc(c.amount, { showSymbol: true, symbol: usdcSymbol })} (${sharePct.toFixed(1)}%)`;
      }),
      ``,
      `On-Chain Proof: ${explorerUrl}`,
    ];
    return lines.join("\n");
  }

  async function handleCopyReceipt() {
    try {
      await navigator.clipboard.writeText(buildPlainTextReceipt());
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Ignore clipboard permission errors
    }
  }

  function handleDownloadPng() {
    const width = 920;
    const rowHeight = 46;
    const rows = Math.max(sortedContributors.length, 1);
    const height = 430 + rows * rowHeight;

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Background
    ctx.fillStyle = "#111827";
    ctx.fillRect(0, 0, width, height);

    // Subtle lime top accent bar
    ctx.fillStyle = "#C7F36B";
    ctx.fillRect(0, 0, width, 10);

    // Brand
    ctx.fillStyle = "#F7F8F4";
    ctx.font = "800 34px sans-serif";
    ctx.fillText("tab.", 52, 74);

    // Status pill
    const badgeText = isCompleted ? "SETTLED ON SOLANA" : "100% FUNDED";
    ctx.font = "700 15px sans-serif";
    const badgeW = ctx.measureText(badgeText).width + 32;
    ctx.fillStyle = "rgba(199, 243, 107, 0.18)";
    ctx.beginPath();
    ctx.roundRect(width - 52 - badgeW, 46, badgeW, 34, 17);
    ctx.fill();
    ctx.fillStyle = "#C7F36B";
    ctx.fillText(badgeText, width - 52 - badgeW + 16, 68);

    // Title & Total
    ctx.fillStyle = "#F7F8F4";
    ctx.font = "700 32px sans-serif";
    ctx.fillText(tab.title.slice(0, 42), 52, 136);

    ctx.fillStyle = "#C7F36B";
    ctx.font = "800 44px sans-serif";
    ctx.fillText(
      formatUsdc(tab.totalContributed, { showSymbol: true, symbol: usdcSymbol }),
      52,
      196
    );

    ctx.fillStyle = "#9CA3AF";
    ctx.font = "500 16px sans-serif";
    ctx.fillText(
      `Recipient: ${shortenAddress(tab.recipient, 8)}   ·   TAB PDA: ${shortenAddress(tab.address, 6)}`,
      52,
      232
    );

    // Divider
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(52, 260);
    ctx.lineTo(width - 52, 260);
    ctx.stroke();

    // Contributors header
    ctx.fillStyle = "#9CA3AF";
    ctx.font = "700 14px sans-serif";
    ctx.fillText(
      `VERIFIED ON-CHAIN CONTRIBUTORS (${sortedContributors.length})`,
      52,
      294
    );

    // Contributor rows
    sortedContributors.forEach((c, i) => {
      const y = 326 + i * rowHeight;
      ctx.fillStyle = "rgba(255,255,255,0.05)";
      ctx.beginPath();
      ctx.roundRect(52, y - 22, width - 104, 36, 10);
      ctx.fill();

      const sharePct =
        tab.targetAmount > BigInt(0)
          ? Number((c.amount * BigInt(10000)) / tab.targetAmount) / 100
          : 0;

      ctx.fillStyle = "#F7F8F4";
      ctx.font = "600 16px monospace";
      ctx.fillText(`${i + 1}. ${shortenAddress(c.contributor, 8)}`, 68, y + 2);

      const amtText = `${formatUsdc(c.amount, { showSymbol: true, symbol: usdcSymbol })} (${sharePct.toFixed(1)}%)`;
      ctx.fillStyle = "#C7F36B";
      ctx.font = "700 16px sans-serif";
      const amtW = ctx.measureText(amtText).width;
      ctx.fillText(amtText, width - 68 - amtW, y + 2);
    });

    // Footer
    ctx.fillStyle = "#9CA3AF";
    ctx.font = "500 15px sans-serif";
    ctx.fillText(
      `Created ${formatTimestamp(tab.createdAt)} · Non-custodial Solana Escrow`,
      52,
      height - 44
    );

    const link = document.createElement("a");
    link.download = `tab-receipt-${tab.tabId || "solana"}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-[#111827]/12 bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-[#111827] px-5 py-4 text-[#F7F8F4]">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#C7F36B] text-[#111827]">
            {isCompleted ? (
              <Sparkles className="h-4.5 w-4.5" />
            ) : (
              <Receipt className="h-4.5 w-4.5" />
            )}
          </div>
          <div>
            <h3 className="text-sm font-semibold">
              {isCompleted
                ? "On-Chain Group Settlement Receipt"
                : "100% Funded Split Summary"}
            </h3>
            <p className="text-[11px] text-[#F7F8F4]/65">
              Verified Solana PDAs · {sortedContributors.length}{" "}
              {sortedContributors.length === 1 ? "wallet" : "wallets"}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleCopyReceipt}
            className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 px-3 py-1.5 text-xs font-semibold text-[#F7F8F4] hover:bg-white/18 transition-colors cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-[#C7F36B]" />
                <span>Copied</span>
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                <span>Copy text</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownloadPng}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C7F36B] px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#B8E855] transition-colors cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Save PNG</span>
          </button>
        </div>
      </div>

      <div className="p-5 space-y-4">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-xl bg-[#F7F8F4] p-3">
            <p className="text-[#87919D]">Total pooled</p>
            <p className="mt-0.5 text-sm font-bold text-[#111827]">
              {formatUsdc(tab.totalContributed, {
                showSymbol: true,
                symbol: usdcSymbol,
              })}
            </p>
          </div>
          <div className="rounded-xl bg-[#F7F8F4] p-3">
            <p className="text-[#87919D]">Recipient</p>
            <a
              href={getExplorerAddressUrl(tab.recipient, mode)}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-0.5 inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#111827] hover:underline"
            >
              {shortenAddress(tab.recipient, 5)}
              <ExternalLink className="h-3 w-3 text-[#87919D]" />
            </a>
          </div>
          <div className="col-span-2 sm:col-span-1 rounded-xl bg-[#F7F8F4] p-3">
            <p className="text-[#87919D]">Escrow PDA</p>
            <a
              href={explorerUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-0.5 inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#111827] hover:underline"
            >
              {shortenAddress(tab.address, 5)}
              <ExternalLink className="h-3 w-3 text-[#87919D]" />
            </a>
          </div>
        </div>

        {sortedContributors.length > 0 && (
          <div className="tab-receipt-tear-light pt-4 space-y-2">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64707D]">
              Itemized On-Chain Split
            </p>
            <div className="divide-y divide-[#111827]/8 rounded-xl border border-[#111827]/10">
            {sortedContributors.map((c) => {
              const sharePct =
                tab.targetAmount > BigInt(0)
                  ? Number((c.amount * BigInt(10000)) / tab.targetAmount) / 100
                  : 0;
              return (
                <div
                  key={c.address}
                  className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                >
                  <span className="font-mono font-medium text-[#111827]">
                    {shortenAddress(c.contributor, 6)}
                  </span>
                  <div className="flex items-center gap-2">
                    <span className="rounded-md bg-[#F4F5F0] px-2 py-0.5 font-mono tab-num text-[11px] font-medium text-[#64707D]">
                      {sharePct.toFixed(1)}%
                    </span>
                    <span className="font-mono tab-num font-bold text-[#111827]">
                      {formatUsdc(c.amount, {
                        showSymbol: true,
                        symbol: usdcSymbol,
                      })}
                    </span>
                  </div>
                </div>
              );
            })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
