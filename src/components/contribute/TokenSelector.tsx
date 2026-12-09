"use client";

import React, { useEffect, useState } from "react";
import { Check, Flame, Loader2, Search, Sparkles, X } from "lucide-react";
import { SupportedToken } from "@/lib/config/tokens";
import { NormalizedTokenSearchResult } from "@/lib/coingecko/types";
import { SolanaNetworkMode } from "@/lib/config/networks";
import { formatTokenAmount } from "@/lib/utils/amounts";
import { formatCompactUsd, formatUsd, shortenAddress } from "@/lib/utils/format";

interface TokenSelectorProps {
  tokens: SupportedToken[];
  selectedMint: string;
  balances: Record<string, bigint>;
  connected: boolean;
  networkMode: SolanaNetworkMode;
  onSelect: (token: SupportedToken) => void;
  onSelectCustomToken?: (token: SupportedToken) => void;
}

const LONG_TAIL_QUICK_SEARCHES = ["WIF", "POPCAT", "PENGU", "ORCA", "MEW"];

export function TokenSelector({
  tokens,
  selectedMint,
  balances,
  connected,
  networkMode,
  onSelect,
  onSelectCustomToken,
}: TokenSelectorProps) {
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<NormalizedTokenSearchResult[]>([]);
  const [trending, setTrending] = useState<NormalizedTokenSearchResult[]>([]);

  useEffect(() => {
    let active = true;
    fetch("/api/coingecko/trending")
      .then((r) => r.json())
      .then((json) => {
        if (active && json?.ok && Array.isArray(json.data)) {
          setTrending(json.data);
        }
      })
      .catch(() => {
        // Non-fatal: search input still works
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    if (trimmed.length < 2) {
      setResults([]);
      setSearchError(null);
      setSearching(false);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(async () => {
      setSearching(true);
      setSearchError(null);
      try {
        const res = await fetch(
          `/api/coingecko/search?q=${encodeURIComponent(trimmed)}`
        );
        const json = await res.json();
        if (cancelled) return;
        if (!res.ok || !json.ok) {
          setResults([]);
          setSearchError(
            json.error?.message || "Unable to search Solana tokens on CoinGecko."
          );
        } else {
          setResults(json.data || []);
        }
      } catch {
        if (!cancelled) {
          setResults([]);
          setSearchError("Failed to contact CoinGecko token search.");
        }
      } finally {
        if (!cancelled) setSearching(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query]);

  function handlePickSearchResult(hit: NormalizedTokenSearchResult) {
    const existing = tokens.find(
      (t) => t.mint === hit.mint || t.coingeckoMint === hit.mint
    );
    if (existing) {
      onSelect(existing);
      setSearchOpen(false);
      setQuery("");
      setResults([]);
      return;
    }

    const customToken: SupportedToken = {
      mint: hit.mint,
      coingeckoMint: hit.mint,
      symbol: hit.symbol,
      name: hit.name,
      decimals: hit.decimals,
      isTestAsset: false,
      directEscrowAsset: false,
      payableInCurrentMode: networkMode === "mainnet-beta",
      accentColor: "#111827",
      category: "Long-Tail",
      imageUrl: hit.imageUrl,
      isCustom: true,
    };

    if (onSelectCustomToken) {
      onSelectCustomToken(customToken);
    } else {
      onSelect(customToken);
    }
    setSearchOpen(false);
    setQuery("");
    setResults([]);
  }

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {tokens.map((token) => {
          const selected = token.mint === selectedMint;
          const balance = balances[token.mint] ?? BigInt(0);

          return (
            <button
              key={token.mint}
              type="button"
              onClick={() => onSelect(token)}
              className={`flex items-center justify-between gap-3 rounded-xl border p-3 text-left transition-all cursor-pointer ${
                selected
                  ? "border-[#111827] bg-[#111827] text-[#F7F8F4] shadow-xs"
                  : "border-[#111827]/12 bg-white text-[#111827] hover:border-[#111827]/30 hover:bg-[#F7F8F4]/70"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white"
                  style={{ backgroundColor: token.accentColor }}
                >
                  {token.symbol.slice(0, 3)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold truncate">
                      {token.symbol}
                    </span>
                    {token.isTestAsset && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          selected
                            ? "bg-[#C7F36B] text-[#111827]"
                            : "bg-[#C7F36B]/45 text-[#111827]"
                        }`}
                      >
                        Test
                      </span>
                    )}
                    {token.isCustom && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                          selected
                            ? "bg-[#C7F36B] text-[#111827]"
                            : "bg-[#C7F36B]/45 text-[#111827]"
                        }`}
                      >
                        Long-Tail
                      </span>
                    )}
                    {!token.payableInCurrentMode && (
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                          selected
                            ? "bg-white/15 text-[#F7F8F4]/80"
                            : "bg-[#111827]/6 text-[#87919D]"
                        }`}
                      >
                        Mainnet
                      </span>
                    )}
                  </div>
                  <p
                    className={`text-xs truncate ${
                      selected ? "text-[#F7F8F4]/70" : "text-[#87919D]"
                    }`}
                  >
                    {token.name}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0 text-right">
                {connected && token.payableInCurrentMode && (
                  <div>
                    <p
                      className={`text-xs font-semibold ${
                        selected ? "text-[#F7F8F4]" : "text-[#111827]"
                      }`}
                    >
                      {formatTokenAmount(balance, token.decimals, {
                        maxFractionDigits: token.decimals > 6 ? 4 : 2,
                        useGrouping: true,
                      })}
                    </p>
                    <p
                      className={`text-[10px] ${
                        selected ? "text-[#F7F8F4]/60" : "text-[#87919D]"
                      }`}
                    >
                      Available
                    </p>
                  </div>
                )}
                {selected && (
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#C7F36B] text-[#111827]">
                    <Check className="h-3 w-3 stroke-[3]" />
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>

      {/* Long-tail Solana token search & live trending bar powered by CoinGecko Onchain API */}
      <div className="rounded-xl border border-dashed border-[#111827]/20 bg-[#F7F8F4]/65 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111827] hover:underline cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#111827]" />
            <span>
              Search any long-tail Solana token or paste SPL mint address
            </span>
          </button>
          {searchOpen && (
            <button
              type="button"
              onClick={() => {
                setSearchOpen(false);
                setQuery("");
                setResults([]);
                setSearchError(null);
              }}
              className="rounded-md p-1 text-[#87919D] hover:bg-[#111827]/6 hover:text-[#111827] cursor-pointer"
              aria-label="Close long-tail token search"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Live CoinGecko Trending Long-Tail Solana Tokens */}
        {trending.length > 0 && (
          <div className="space-y-1.5">
            <div className="flex items-center gap-1 text-[11px] font-medium text-[#87919D]">
              <Flame className="h-3 w-3 text-amber-600" />
              <span>Live trending long-tail on Solana (CoinGecko):</span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {trending.map((item) => {
                const isSelected = item.mint === selectedMint;
                const chg = item.priceChange24hPct;
                return (
                  <button
                    key={item.mint}
                    type="button"
                    onClick={() => handlePickSearchResult(item)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                      isSelected
                        ? "border-[#111827] bg-[#111827] text-[#C7F36B]"
                        : "border-[#111827]/12 bg-white text-[#111827] hover:border-[#111827]/35"
                    }`}
                    title={`${item.name} · ${formatCompactUsd(item.topPoolReserveUsd)} TVL`}
                  >
                    <span>{item.symbol}</span>
                    {chg !== null && (
                      <span
                        className={`text-[10px] font-medium ${
                          isSelected
                            ? "text-[#F7F8F4]/80"
                            : chg >= 0
                              ? "text-emerald-700"
                              : "text-red-600"
                        }`}
                      >
                        {chg >= 0 ? "+" : ""}
                        {chg > 999 ? "999+" : chg.toFixed(0)}%
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {searchOpen && (
          <div className="space-y-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#87919D]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search symbol (WIF, POPCAT, ORCA) or paste Solana mint..."
                className="w-full rounded-xl border border-[#111827]/15 bg-white pl-9 pr-9 py-2.5 text-xs text-[#111827] placeholder:text-[#87919D] focus:border-[#111827] focus:outline-none"
              />
              {searching && (
                <Loader2 className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-[#87919D]" />
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-[#87919D]">Try long-tail:</span>
              {LONG_TAIL_QUICK_SEARCHES.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => setQuery(sym)}
                  className="rounded-md border border-[#111827]/12 bg-white px-2 py-0.5 text-[11px] font-medium text-[#111827] hover:border-[#111827]/35 cursor-pointer"
                >
                  {sym}
                </button>
              ))}
            </div>

            {searchError && (
              <p className="text-xs text-amber-800">{searchError}</p>
            )}

            {!searching && !searchError && query.trim().length >= 2 && results.length === 0 && (
              <p className="text-xs text-[#87919D]">
                No Solana DEX pools matched &ldquo;{query.trim()}&rdquo; on CoinGecko.
              </p>
            )}

            {results.length > 0 && (
              <div className="max-h-56 overflow-y-auto divide-y divide-[#111827]/8 rounded-xl border border-[#111827]/12 bg-white">
                {results.map((hit) => (
                  <button
                    key={hit.mint}
                    type="button"
                    onClick={() => handlePickSearchResult(hit)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left hover:bg-[#F7F8F4] transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-[#111827]">
                          {hit.symbol}
                        </span>
                        <span className="text-[11px] text-[#87919D] truncate">
                          {hit.name}
                        </span>
                      </div>
                      <p className="font-mono text-[10px] text-[#87919D]">
                        {shortenAddress(hit.mint, 5)}
                        {hit.topPoolName ? ` · ${hit.topPoolName}` : ""}
                      </p>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="text-xs font-semibold text-[#111827]">
                        {formatUsd(hit.priceUsd)}
                      </p>
                      <p className="text-[10px] text-[#87919D]">
                        {formatCompactUsd(hit.topPoolReserveUsd)} TVL
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
