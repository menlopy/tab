"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { PublicKey } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import { Plus, RefreshCw, Wallet } from "lucide-react";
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

type FilterKey = "created" | "contributed" | "refunds";

export default function MyTabsPage() {
  const { connection } = useConnection();
  const { publicKey, connected } = useWallet();
  const { config } = useNetwork();

  const [filter, setFilter] = useState<FilterKey>("created");
  const [tabs, setTabs] = useState<TabAccountData[]>([]);
  const [contributions, setContributions] = useState<ContributionAccountData[]>(
    []
  );
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    if (!publicKey || !config.isConfigured) {
      setTabs([]);
      setContributions([]);
      return;
    }
    setLoading(true);
    try {
      const programId = new PublicKey(config.programId);
      const [allTabs, myContribs] = await Promise.all([
        fetchAllTabs(connection, programId),
        fetchContributionsByWallet(connection, programId, publicKey.toBase58()),
      ]);
      setTabs(allTabs);
      setContributions(myContribs);
    } catch {
      // Handled by empty state
    } finally {
      setLoading(false);
    }
  }, [connection, publicKey, config]);

  useEffect(() => {
    void load();
  }, [load]);

  const contribByTab = useMemo(() => {
    const map = new Map<string, ContributionAccountData>();
    for (const c of contributions) map.set(c.tab, c);
    return map;
  }, [contributions]);

  const createdTabs = useMemo(() => {
    if (!publicKey) return [];
    const walletStr = publicKey.toBase58();
    return tabs.filter(
      (t) => t.creator === walletStr || t.recipient === walletStr
    );
  }, [tabs, publicKey]);

  const contributedTabs = useMemo(
    () => tabs.filter((t) => contribByTab.has(t.address)),
    [tabs, contribByTab]
  );

  const refundableTabs = useMemo(
    () =>
      tabs.filter((t) => {
        const c = contribByTab.get(t.address);
        return (
          getTabUiState(t) === "expired_refundable" &&
          c !== undefined &&
          c.amount > BigInt(0) &&
          !c.refunded
        );
      }),
    [tabs, contribByTab]
  );

  const visibleTabs =
    filter === "created"
      ? createdTabs
      : filter === "contributed"
        ? contributedTabs
        : refundableTabs;

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-widest text-[#87919D]">
            Personal Ledger · {config.shortLabel}
          </p>
          <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#111827]">
            My TABs
          </h1>
          <p className="mt-1 text-sm text-[#87919D]">
            Every TAB you created, received, or contributed to — read directly
            from Solana.
          </p>
        </div>

        <div className="flex items-center gap-3">
          {connected && (
            <button
              type="button"
              onClick={() => void load()}
              disabled={loading}
              className="inline-flex items-center gap-2 rounded-xl border border-[#111827]/12 bg-white px-3.5 py-2.5 text-sm font-medium text-[#111827] hover:bg-[#F7F8F4] cursor-pointer"
            >
              <RefreshCw
                className={`h-4 w-4 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
          )}
          <Link
            href="/tabs/new"
            className="inline-flex items-center gap-2 rounded-xl bg-[#C7F36B] px-5 py-2.5 text-sm font-semibold text-[#111827] hover:bg-[#B8E855]"
          >
            <Plus className="h-4 w-4" />
            Create a TAB
          </Link>
        </div>
      </div>

      {!connected ? (
        <div className="rounded-2xl border border-[#111827]/10 bg-white px-6 py-16 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#111827] text-[#C7F36B]">
            <Wallet className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-semibold text-[#111827]">
            Connect your wallet to view your TABs
          </h2>
          <p className="mx-auto max-w-md text-sm text-[#87919D]">
            TAB uses your Solana wallet as your identity — no email or password
            required.
          </p>
          <div className="pt-1 flex justify-center">
            <WalletButton variant="lime" />
          </div>
        </div>
      ) : (
        <>
          <div className="inline-flex rounded-xl border border-[#111827]/10 bg-white p-1">
            {(
              [
                { key: "created", label: `Created / Receiving (${createdTabs.length})` },
                { key: "contributed", label: `Contributions (${contributedTabs.length})` },
                { key: "refunds", label: `Refundable (${refundableTabs.length})` },
              ] as const
            ).map((tabItem) => (
              <button
                key={tabItem.key}
                type="button"
                onClick={() => setFilter(tabItem.key)}
                className={`rounded-lg px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  filter === tabItem.key
                    ? "bg-[#111827] text-[#F7F8F4]"
                    : "text-[#87919D] hover:text-[#111827]"
                }`}
              >
                {tabItem.label}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {[1, 2, 3].map((n) => (
                <div
                  key={n}
                  className="h-52 animate-pulse rounded-2xl bg-white border border-[#111827]/8"
                />
              ))}
            </div>
          ) : visibleTabs.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#111827]/15 bg-white px-6 py-12 text-center space-y-3">
              <p className="text-base font-semibold text-[#111827]">
                No TABs in this view yet
              </p>
              <p className="text-sm text-[#87919D]">
                {filter === "created"
                  ? "Create a TAB to start collecting group contributions."
                  : filter === "contributed"
                    ? "Open a TAB link and contribute to see your history here."
                    : "You have no expired TABs awaiting a refund."}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {visibleTabs.map((tab) => {
                const c = contribByTab.get(tab.address);
                return (
                  <TabCard
                    key={tab.address}
                    tab={tab}
                    usdcSymbol={config.usdcSymbol}
                    userContribution={c?.amount}
                    userRefunded={c?.refunded}
                  />
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
}
