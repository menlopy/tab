"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Plus, ShieldAlert } from "lucide-react";
import { TabLogo } from "@/components/brand/TabLogo";
import { WalletButton } from "@/components/wallet/WalletButton";
import { useNetwork } from "@/components/wallet/NetworkContext";

const NAV_LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/my-tabs", label: "My TABs" },
];

export function Navbar() {
  const pathname = usePathname();
  const { mode, config, mainnetAvailable, setMode } = useNetwork();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#111827]/10 bg-[#F4F5F0]/90 backdrop-blur-md">
      {/* Only show top warning strip when Mainnet real-funds mode is active */}
      {mode === "mainnet-beta" && (
        <div className="bg-[#0B111E] text-[#F7F8F4] px-4 py-1.5 text-xs">
          <div className="mx-auto flex max-w-6xl items-center justify-center gap-2">
            <ShieldAlert className="h-3.5 w-3.5 text-[#C7F36B] shrink-0" />
            <span className="truncate font-medium">
              Mainnet Mode Active — Real Solana funds. Verify amounts carefully
              before signing.
            </span>
          </div>
        </div>
      )}

      {/* Main navigation bar */}
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-7">
          <Link href="/" className="flex items-center">
            <TabLogo size="md" />
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`rounded-lg px-3.5 py-2 text-sm font-medium transition-colors ${
                    active
                      ? "bg-[#111827] text-[#F7F8F4]"
                      : "text-[#64707D] hover:text-[#111827] hover:bg-[#111827]/5"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-2.5">
          {/* Compact network indicator / opt-in switch */}
          {mainnetAvailable ? (
            <div className="inline-flex rounded-xl border border-[#111827]/12 bg-white p-0.5 text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setMode("devnet")}
                className={`rounded-lg px-2.5 py-1 transition-colors cursor-pointer ${
                  mode === "devnet"
                    ? "bg-[#111827] text-[#C7F36B]"
                    : "text-[#64707D] hover:text-[#111827]"
                }`}
              >
                Devnet
              </button>
              <button
                type="button"
                onClick={() => setMode("mainnet-beta")}
                className={`rounded-lg px-2.5 py-1 transition-colors cursor-pointer ${
                  mode === "mainnet-beta"
                    ? "bg-[#111827] text-[#C7F36B]"
                    : "text-[#64707D] hover:text-[#111827]"
                }`}
              >
                Mainnet
              </button>
            </div>
          ) : (
            <span
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#111827]/12 bg-white px-3 py-2 text-xs font-semibold text-[#111827]"
              title="Solana Devnet Test USDC Escrow · CoinGecko Live Mainnet Reference Data"
            >
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>{config.shortLabel}</span>
            </span>
          )}

          <Link
            href="/tabs/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C7F36B] px-4 py-2 text-sm font-semibold text-[#111827] hover:bg-[#B6E653] active:scale-[0.98] transition-all shadow-[0_1px_2px_rgba(17,24,39,0.08)]"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>New TAB</span>
          </Link>
          <WalletButton size="md" />
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((v) => !v)}
          className="md:hidden inline-flex items-center justify-center rounded-xl p-2 text-[#111827] hover:bg-[#111827]/6 cursor-pointer"
          aria-label="Toggle navigation menu"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="md:hidden border-t border-[#111827]/10 bg-[#F4F5F0] px-4 py-4 space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-[#111827]/10 bg-white px-3.5 py-2 text-xs">
            <span className="font-medium text-[#64707D]">Active network</span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-[#111827]">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              {config.label}
            </span>
          </div>
          <div className="flex flex-col space-y-1">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                  pathname === item.href
                    ? "bg-[#111827] text-[#F7F8F4]"
                    : "text-[#111827]/80 hover:bg-[#111827]/5"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </div>
          <div className="pt-2 border-t border-[#111827]/10 flex flex-col gap-2.5">
            <Link
              href="/tabs/new"
              onClick={() => setMobileOpen(false)}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#C7F36B] px-4 py-2.5 text-sm font-semibold text-[#111827]"
            >
              <Plus className="h-4 w-4" />
              <span>Create a TAB</span>
            </Link>
            <WalletButton fullWidth />
          </div>
        </div>
      )}
    </header>
  );
}
