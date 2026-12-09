"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { PublicKey } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Clock,
  ExternalLink,
  RefreshCw,
  Share2,
  ShieldCheck,
} from "lucide-react";
import { useNetwork } from "@/components/wallet/NetworkContext";
import { StatusBadge } from "@/components/tabs/StatusBadge";
import { ProgressBar } from "@/components/tabs/ProgressBar";
import { ContributorList } from "@/components/tabs/ContributorList";
import { QrShareCard, QrShareModal } from "@/components/tabs/QrShareCard";
import { SettlementPanel } from "@/components/tabs/SettlementPanel";
import { GroupReceiptCard } from "@/components/tabs/GroupReceiptCard";
import {
  ContributionAccountData,
  getTabUiState,
  TabAccountData,
} from "@/lib/solana/codec";
import {
  fetchContributionsForTab,
  fetchTabByAddress,
} from "@/lib/solana/client";
import { deriveVaultPda } from "@/lib/solana/pda";
import { getExplorerAddressUrl } from "@/lib/solana/explorer";
import {
  calculateProgressPercent,
  calculateRemaining,
  formatUsdc,
} from "@/lib/utils/amounts";
import {
  formatCountdown,
  formatTimestamp,
  shortenAddress,
} from "@/lib/utils/format";

export default function TabDetailPage() {
  const params = useParams<{ id: string }>();
  const tabAddress = params?.id || "";

  const { connection } = useConnection();
  const { publicKey } = useWallet();
  const { mode, config } = useNetwork();

  const [tab, setTab] = useState<TabAccountData | null>(null);
  const [contributions, setContributions] = useState<ContributionAccountData[]>(
    []
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [nowUnix, setNowUnix] = useState(() => Math.floor(Date.now() / 1000));
  const [shareModalOpen, setShareModalOpen] = useState(false);

  useEffect(() => {
    const interval = setInterval(() => {
      setNowUnix(Math.floor(Date.now() / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const loadTab = useCallback(async () => {
    if (!tabAddress) return;
    setLoading(true);
    setError(null);
    try {
      const programId = new PublicKey(config.programId);
      const [fetchedTab, fetchedContribs] = await Promise.all([
        fetchTabByAddress(connection, tabAddress),
        fetchContributionsForTab(connection, programId, tabAddress),
      ]);

      if (!fetchedTab) {
        setTab(null);
        setError(
          `No TAB escrow account was found at this address on ${config.label}. Verify the link and active network.`
        );
      } else {
        setTab(fetchedTab);
        setContributions(fetchedContribs);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Failed to load TAB from Solana RPC."
      );
    } finally {
      setLoading(false);
    }
  }, [connection, tabAddress, config]);

  useEffect(() => {
    void loadTab();
  }, [loadTab]);

  const shareUrl = useMemo(() => {
    if (typeof window !== "undefined") {
      return `${window.location.origin}/tabs/${tabAddress}`;
    }
    return `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/tabs/${tabAddress}`;
  }, [tabAddress]);

  const vaultAddress = useMemo(() => {
    try {
      const [vault] = deriveVaultPda(
        new PublicKey(tabAddress),
        new PublicKey(config.programId)
      );
      return vault.toBase58();
    } catch {
      return null;
    }
  }, [tabAddress, config.programId]);

  const userContribution = useMemo(() => {
    if (!publicKey) return null;
    const key = publicKey.toBase58();
    return contributions.find((c) => c.contributor === key) ?? null;
  }, [contributions, publicKey]);

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-6">
        <div className="h-6 w-32 animate-pulse rounded-lg bg-[#111827]/8" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-6">
            <div className="h-64 animate-pulse rounded-3xl bg-[#111827]/12" />
            <div className="h-44 animate-pulse rounded-2xl bg-white border border-[#111827]/8" />
          </div>
          <div className="lg:col-span-4 space-y-6">
            <div className="h-72 animate-pulse rounded-2xl bg-white border border-[#111827]/8" />
          </div>
        </div>
      </div>
    );
  }

  if (error || !tab) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 sm:px-6 text-center space-y-4">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <AlertCircle className="h-6 w-6" />
        </div>
        <h1 className="text-xl font-bold text-[#111827]">TAB not found</h1>
        <p className="text-sm text-[#87919D]">
          {error || "This TAB could not be loaded from Solana."}
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            type="button"
            onClick={() => void loadTab()}
            className="inline-flex items-center gap-2 rounded-xl border border-[#111827]/12 bg-white px-4 py-2.5 text-sm font-semibold text-[#111827] hover:bg-[#F7F8F4] cursor-pointer"
          >
            <RefreshCw className="h-4 w-4" />
            Retry
          </button>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-2 rounded-xl bg-[#111827] px-4 py-2.5 text-sm font-semibold text-[#F7F8F4]"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  const uiState = getTabUiState(tab, nowUnix);
  const pct = calculateProgressPercent(tab.totalContributed, tab.targetAmount);
  const remaining = calculateRemaining(tab.targetAmount, tab.totalContributed);
  const countdown = formatCountdown(tab.deadline, nowUnix);

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-6">
      {/* Top breadcrumb & quick actions */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#87919D] hover:text-[#111827]"
        >
          <ArrowLeft className="h-4 w-4" />
          All TABs
        </Link>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadTab()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#111827]/12 bg-white px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-[#F7F8F4] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#111827]/12 bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#F7F8F4] cursor-pointer"
          >
            <Share2 className="h-3.5 w-3.5" />
            Share
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Main Column */}
        <div className="lg:col-span-8 space-y-6">
          {/* High-Contrast Funding Progress Hero Card */}
          <div className="rounded-3xl bg-[#111827] p-6 sm:p-8 text-[#F7F8F4] shadow-sm space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <StatusBadge state={uiState} size="md" />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-[#F7F8F4]/90">
                <Clock className="h-3.5 w-3.5 text-[#C7F36B]" />
                {countdown.detailed}
              </span>
            </div>

            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
                {tab.title}
              </h1>
              {tab.description && (
                <p className="mt-2 text-sm text-[#F7F8F4]/75 leading-relaxed">
                  {tab.description}
                </p>
              )}
            </div>

            <div className="space-y-3 pt-1">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <span className="text-3xl sm:text-4xl font-bold tracking-tight">
                    {formatUsdc(tab.totalContributed)}
                  </span>
                  <span className="ml-2 text-xs font-medium text-[#F7F8F4]/65">
                    {config.usdcSymbol} collected
                  </span>
                </div>
                <span className="text-sm font-semibold text-[#C7F36B]">
                  {Math.round(pct)}% funded
                </span>
              </div>

              <ProgressBar
                contributed={tab.totalContributed}
                target={tab.targetAmount}
                height="lg"
                darkTrack
              />

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 pt-2">
                <div className="rounded-2xl bg-white/6 p-3.5">
                  <p className="text-[11px] text-[#F7F8F4]/60">Target goal</p>
                  <p className="mt-0.5 text-sm font-semibold">
                    {formatUsdc(tab.targetAmount, {
                      showSymbol: true,
                      symbol: config.usdcSymbol,
                    })}
                  </p>
                </div>
                <div className="rounded-2xl bg-white/6 p-3.5">
                  <p className="text-[11px] text-[#F7F8F4]/60">Remaining</p>
                  <p className="mt-0.5 text-sm font-semibold text-[#C7F36B]">
                    {formatUsdc(remaining, {
                      showSymbol: true,
                      symbol: config.usdcSymbol,
                    })}
                  </p>
                </div>
                <div className="col-span-2 sm:col-span-1 rounded-2xl bg-white/6 p-3.5">
                  <p className="text-[11px] text-[#F7F8F4]/60">Contributors</p>
                  <p className="mt-0.5 text-sm font-semibold">
                    {contributions.length}{" "}
                    {contributions.length === 1 ? "wallet" : "wallets"}
                  </p>
                </div>
              </div>
            </div>

            {uiState === "open" && (
              <div className="pt-2 flex flex-col sm:flex-row gap-3">
                <Link
                  href={`/tabs/${tab.address}/contribute`}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#C7F36B] px-6 py-3.5 text-sm font-semibold text-[#111827] hover:bg-[#B8E855] transition-colors"
                >
                  <span>Contribute to this TAB</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            )}
          </div>

          {/* Settlement / Refund Panel (Screen 07) */}
          <SettlementPanel
            tab={tab}
            userContribution={userContribution}
            onSettled={loadTab}
          />

          {/* Shareable & downloadable On-Chain Group Receipt when 100% funded or completed */}
          <GroupReceiptCard
            tab={tab}
            uiState={uiState}
            contributions={contributions}
            mode={mode}
            usdcSymbol={config.usdcSymbol}
          />

          {/* Contributor List */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-[#111827]">
                Contributors ({contributions.length})
              </h2>
              <span className="text-xs text-[#87919D]">
                Verified on-chain PDAs
              </span>
            </div>
            <ContributorList
              contributions={contributions}
              mode={mode}
              usdcSymbol={config.usdcSymbol}
              currentWallet={publicKey?.toBase58()}
            />
          </section>
        </div>

        {/* Right Sidebar */}
        <div className="lg:col-span-4 space-y-6">
          <QrShareCard
            url={shareUrl}
            title={tab.title}
            tabAddress={tab.address}
            remainingLabel={formatUsdc(remaining, {
              showSymbol: true,
              symbol: config.usdcSymbol,
            })}
            progressPercent={Math.round(pct)}
            compact
          />

          {/* On-Chain Escrow Metadata */}
          <div className="rounded-2xl border border-[#111827]/10 bg-white p-5 space-y-3.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#111827]" />
              <h3 className="text-sm font-semibold text-[#111827]">
                On-chain escrow details
              </h3>
            </div>

            <dl className="space-y-2.5 text-xs">
              {[
                { label: "TAB PDA", addr: tab.address },
                ...(vaultAddress
                  ? [{ label: "USDC Vault PDA", addr: vaultAddress }]
                  : []),
                { label: "Recipient", addr: tab.recipient },
                { label: "Creator", addr: tab.creator },
                { label: "USDC Mint", addr: tab.usdcMint },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-2 border-b border-[#111827]/6 pb-2 last:border-0 last:pb-0"
                >
                  <dt className="text-[#87919D]">{row.label}</dt>
                  <dd>
                    <a
                      href={getExplorerAddressUrl(row.addr, mode)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-mono font-medium text-[#111827] hover:underline"
                    >
                      {shortenAddress(row.addr, 4)}
                      <ExternalLink className="h-3 w-3 text-[#87919D]" />
                    </a>
                  </dd>
                </div>
              ))}
              <div className="flex items-center justify-between gap-2 pt-1">
                <dt className="text-[#87919D]">Deadline</dt>
                <dd className="font-medium text-[#111827]">
                  {formatTimestamp(tab.deadline)}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      </div>

      <QrShareModal
        open={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        url={shareUrl}
        title={tab.title}
        tabAddress={tab.address}
        remainingLabel={formatUsdc(remaining, {
          showSymbol: true,
          symbol: config.usdcSymbol,
        })}
        progressPercent={Math.round(pct)}
      />
    </div>
  );
}
