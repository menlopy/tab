"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PublicKey } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Wallet,
} from "lucide-react";
import { useNetwork } from "@/components/wallet/NetworkContext";
import { WalletButton } from "@/components/wallet/WalletButton";
import { TabCard } from "@/components/tabs/TabCard";
import {
  ContributionAccountData,
  getTabUiState,
  TabAccountData,
} from "@/lib/solana/codec";
import {
  fetchAllTabs,
  fetchContributionsByWallet,
} from "@/lib/solana/client";
import { formatUsdc } from "@/lib/utils/amounts";
import { shortenAddress } from "@/lib/utils/format";

export default function DashboardPage() {
  const router = useRouter();
  const { connection } = useConnection();
  const { publicKey, connected } = useWallet();
  const { config } = useNetwork();

  const [tabs, setTabs] = useState<TabAccountData[]>([]);
  const [myContributions, setMyContributions] = useState<
    ContributionAccountData[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lookupAddress, setLookupAddress] = useState("");
  const [lookupError, setLookupError] = useState<string | null>(null);

  const loadData = useCallback(async (forceRefresh = false) => {
    setLoading(true);
    setError(null);
    try {
      if (!config.isConfigured) {
        setTabs([]);
        setMyContributions([]);
        setError(
          `Program ID is not configured for ${config.label}. Check your environment variables.`
        );
        return;
      }

      const programId = new PublicKey(config.programId);
      const [allTabs, walletContribs] = await Promise.all([
        fetchAllTabs(connection, programId, { forceRefresh }),
        publicKey
          ? fetchContributionsByWallet(
              connection,
              programId,
              publicKey.toBase58()
            )
          : Promise.resolve([]),
      ]);

      setTabs(allTabs);
      setMyContributions(walletContribs);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to read TAB escrow accounts from Solana RPC."
      );
    } finally {
      setLoading(false);
    }
  }, [connection, config, publicKey]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const contribByTab = useMemo(() => {
    const map = new Map<string, ContributionAccountData>();
    for (const c of myContributions) {
      map.set(c.tab, c);
    }
    return map;
  }, [myContributions]);

  const activeTabs = useMemo(
    () =>
      tabs.filter((t) => {
        const s = getTabUiState(t);
        return s === "open" || s === "funded_ready";
      }),
    [tabs]
  );

  const completedTabs = useMemo(
    () => tabs.filter((t) => getTabUiState(t) === "completed"),
    [tabs]
  );

  const pendingRefundTabs = useMemo(
    () =>
      tabs.filter((t) => {
        const s = getTabUiState(t);
        if (s !== "expired_refundable") return false;
        const c = contribByTab.get(t.address);
        return c !== undefined && c.amount > BigInt(0) && !c.refunded;
      }),
    [tabs, contribByTab]
  );

  const recentContributedTabs = useMemo(
    () => tabs.filter((t) => contribByTab.has(t.address)),
    [tabs, contribByTab]
  );

  const totalPooledUsdc = useMemo(
    () => tabs.reduce((acc, t) => acc + t.totalContributed, BigInt(0)),
    [tabs]
  );

  function handleLookupSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLookupError(null);
    const trimmed = lookupAddress.trim();
    try {
      new PublicKey(trimmed);
      router.push(`/tabs/${trimmed}`);
    } catch {
      setLookupError("Enter a valid Solana TAB account address.");
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-10">
      {/* Header & Welcome */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#87919D]">
            {config.label}
          </p>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#111827]">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-[#87919D]">
            {connected && publicKey
              ? `Connected as ${shortenAddress(publicKey.toBase58(), 5)}. Track active group purchases, contributions, and refunds.`
              : "Browse public on-chain TABs or connect a Solana wallet to track your personal contributions."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void loadData(true)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-[#111827]/12 bg-white px-4 py-2.5 text-sm font-medium text-[#111827] hover:bg-[#F7F8F4] disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </button>
          <Link
            href="/tabs/new"
            className="inline-flex items-center gap-2 rounded-xl bg-[#C7F36B] px-5 py-2.5 text-sm font-semibold text-[#111827] hover:bg-[#B8E855] transition-colors"
          >
            <Plus className="h-4 w-4" />
            Create a TAB
          </Link>
        </div>
      </div>

      {/* 4-Column Fintech KPI Ledger */}
      <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#111827]/10 rounded-2xl border border-[#111827]/12 bg-white shadow-[0_1px_2px_rgba(17,24,39,0.04)] overflow-hidden">
        <div className="p-5">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64707D]">
            Total Pooled On-Chain
          </p>
          <p className="mt-1.5 font-mono tab-num text-2xl font-bold tracking-tight text-[#111827]">
            {loading
              ? "—"
              : formatUsdc(totalPooledUsdc, {
                  showSymbol: false,
                })}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64707D]">{config.usdcSymbol}</p>
        </div>
        <div className="p-5 border-l border-[#111827]/10 lg:border-l-0">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64707D]">
            Active TABs
          </p>
          <p className="mt-1.5 font-mono tab-num text-2xl font-bold tracking-tight text-[#111827]">
            {loading ? "—" : activeTabs.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64707D]">Open or ready</p>
        </div>
        <div className="p-5">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64707D]">
            Completed
          </p>
          <p className="mt-1.5 font-mono tab-num text-2xl font-bold tracking-tight text-[#111827]">
            {loading ? "—" : completedTabs.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64707D]">Released to host</p>
        </div>
        <div className="p-5 border-l border-[#111827]/10 lg:border-l-0">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#64707D]">
            Your Pending Refunds
          </p>
          <p
            className={`mt-1.5 font-mono tab-num text-2xl font-bold tracking-tight ${
              pendingRefundTabs.length > 0 ? "text-amber-700" : "text-[#111827]"
            }`}
          >
            {loading ? "—" : pendingRefundTabs.length}
          </p>
          <p className="mt-0.5 text-[11px] text-[#64707D]">
            {connected ? "Claimable now" : "Connect wallet"}
          </p>
        </div>
      </div>

      {/* Wallet Status + Direct TAB Lookup Strip */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="lg:col-span-5 rounded-2xl bg-[#111827] p-5 text-[#F7F8F4] flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs font-medium text-[#F7F8F4]/60">
              Wallet status
            </p>
            {connected && publicKey ? (
              <>
                <p className="mt-1 font-mono text-sm font-semibold text-[#C7F36B] truncate">
                  {shortenAddress(publicKey.toBase58(), 6)}
                </p>
                <p className="mt-0.5 text-xs text-[#F7F8F4]/70">
                  {myContributions.length} on-chain contribution
                  {myContributions.length === 1 ? "" : "s"} ·{" "}
                  {pendingRefundTabs.length} pending refund
                  {pendingRefundTabs.length === 1 ? "" : "s"}
                </p>
              </>
            ) : (
              <>
                <p className="mt-1 text-sm font-semibold">Not connected</p>
                <p className="mt-0.5 text-xs text-[#F7F8F4]/70">
                  Connect to create TABs or claim refunds.
                </p>
              </>
            )}
          </div>
          {!connected && (
            <div className="shrink-0">
              <WalletButton variant="lime" size="sm" />
            </div>
          )}
          {connected && (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/10 text-[#C7F36B]">
              <Wallet className="h-5 w-5" />
            </div>
          )}
        </div>

        <form
          onSubmit={handleLookupSubmit}
          className="lg:col-span-7 rounded-2xl border border-[#111827]/10 bg-white p-5 flex flex-col justify-center"
        >
          <label
            htmlFor="tab-lookup"
            className="text-xs font-semibold text-[#111827]"
          >
            Jump to a TAB by on-chain address
          </label>
          <div className="mt-2 flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#87919D]" />
              <input
                id="tab-lookup"
                type="text"
                value={lookupAddress}
                onChange={(e) => {
                  setLookupAddress(e.target.value);
                  setLookupError(null);
                }}
                placeholder="Paste a Solana TAB PDA address..."
                className="w-full rounded-xl border border-[#111827]/12 bg-[#F7F8F4] pl-9 pr-3 py-2 text-sm text-[#111827] placeholder:text-[#87919D] focus:border-[#111827] focus:bg-white focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#111827] px-4 py-2 text-sm font-semibold text-[#F7F8F4] hover:bg-[#1F2937] cursor-pointer"
            >
              Open
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {lookupError && (
            <p className="mt-1.5 text-xs text-red-600">{lookupError}</p>
          )}
        </form>
      </div>

      {/* Pending Refunds Alert Banner */}
      {pendingRefundTabs.length > 0 && (
        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 space-y-4">
          <div className="flex items-center gap-2 text-amber-950">
            <RotateCcw className="h-4 w-4 text-amber-700" />
            <h2 className="text-sm font-semibold">
              Pending refunds available ({pendingRefundTabs.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {pendingRefundTabs.map((tab) => {
              const contrib = contribByTab.get(tab.address);
              return (
                <TabCard
                  key={tab.address}
                  tab={tab}
                  usdcSymbol={config.usdcSymbol}
                  userContribution={contrib?.amount}
                  userRefunded={contrib?.refunded}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Error State */}
      {error && (
        <div className="flex items-start gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
          <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Unable to fetch on-chain TABs</p>
            <p className="mt-0.5 text-xs text-red-700">{error}</p>
          </div>
        </div>
      )}

      {/* Active TABs */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#111827]">
            Active TABs {!loading && `(${activeTabs.length})`}
          </h2>
          <Link
            href="/my-tabs"
            className="text-xs font-semibold text-[#111827] hover:underline"
          >
            View my TABs
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-52 animate-pulse rounded-2xl border border-[#111827]/8 bg-white p-5"
              />
            ))}
          </div>
        ) : activeTabs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#111827]/15 bg-white px-6 py-12 text-center space-y-3">
            <p className="text-base font-semibold text-[#111827]">
              No active TABs on {config.shortLabel} yet
            </p>
            <p className="mx-auto max-w-md text-sm text-[#87919D]">
              Create the first group purchase TAB to generate a shareable
              payment link and live Solana escrow vault.
            </p>
            <div className="pt-2">
              <Link
                href="/tabs/new"
                className="inline-flex items-center gap-2 rounded-xl bg-[#C7F36B] px-5 py-2.5 text-sm font-semibold text-[#111827] hover:bg-[#B8E855]"
              >
                <Plus className="h-4 w-4" />
                Create a TAB
              </Link>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {activeTabs.map((tab) => {
              const contrib = contribByTab.get(tab.address);
              return (
                <TabCard
                  key={tab.address}
                  tab={tab}
                  usdcSymbol={config.usdcSymbol}
                  userContribution={contrib?.amount}
                  userRefunded={contrib?.refunded}
                />
              );
            })}
          </div>
        )}
      </section>

      {/* User's Recent Contributions */}
      {connected && (
        <section className="space-y-4">
          <h2 className="text-lg font-semibold text-[#111827]">
            Your recent contributions
          </h2>
          {loading ? (
            <div className="h-28 animate-pulse rounded-2xl bg-white border border-[#111827]/8" />
          ) : recentContributedTabs.length === 0 ? (
            <div className="rounded-2xl border border-[#111827]/10 bg-white px-5 py-8 text-center text-sm text-[#87919D]">
              You haven&apos;t contributed to any TABs on {config.shortLabel}{" "}
              yet.
            </div>
          ) : (
            <div className="divide-y divide-[#111827]/8 rounded-2xl border border-[#111827]/10 bg-white overflow-hidden">
              {recentContributedTabs.map((tab) => {
                const contrib = contribByTab.get(tab.address)!;
                return (
                  <Link
                    key={tab.address}
                    href={`/tabs/${tab.address}`}
                    className="flex items-center justify-between gap-4 px-5 py-4 hover:bg-[#F7F8F4]/70 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#111827] truncate">
                        {tab.title}
                      </p>
                      <p className="text-xs text-[#87919D]">
                        {contrib.refunded ? "Refunded" : "Escrowed"} · Target{" "}
                        {formatUsdc(tab.targetAmount)}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-semibold text-[#111827]">
                        {formatUsdc(contrib.amount, {
                          showSymbol: true,
                          symbol: config.usdcSymbol,
                        })}
                      </p>
                      <p className="text-xs text-[#87919D]">View details</p>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Completed TABs */}
      {completedTabs.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            <h2 className="text-lg font-semibold text-[#111827]">
              Completed TABs ({completedTabs.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
            {completedTabs.map((tab) => {
              const contrib = contribByTab.get(tab.address);
              return (
                <TabCard
                  key={tab.address}
                  tab={tab}
                  usdcSymbol={config.usdcSymbol}
                  userContribution={contrib?.amount}
                  userRefunded={contrib?.refunded}
                />
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
