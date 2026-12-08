"use client";

import React from "react";
import { Check } from "lucide-react";
import { SupportedToken } from "@/lib/config/tokens";
import { formatTokenAmount } from "@/lib/utils/amounts";

interface TokenSelectorProps {
  tokens: SupportedToken[];
  selectedMint: string;
  balances: Record<string, bigint>;
  connected: boolean;
  onSelect: (token: SupportedToken) => void;
}

export function TokenSelector({
  tokens,
  selectedMint,
  balances,
  connected,
  onSelect,
}: TokenSelectorProps) {
  return (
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
  );
}
