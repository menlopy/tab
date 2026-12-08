"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, X, Plus, ShieldAlert, FlaskConical } from "lucide-react";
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
    <header className="sticky top-0 z-40 border-b border-[#111827]/10 bg-[#F7F8F4]/92 backdrop-blur-md">
      {/* Network mode strip */}
      <div
        className={
          mode === "mainnet-beta"
            ? "bg-[#111827] text-[#F7F8F4] px-4 py-1.5 text-xs"
            : "bg-[#111827] text-[#F7F8F4]/90 px-4 py-1.5 text-xs"
        }
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            {mode === "mainnet-beta" ? (
              <>
                <ShieldAlert className="h-3.5 w-3.5 text-[#C7F36B] shrink-0" />
                <span className="truncate font-medium">
                  Mainnet Mode Active — Real Solana funds. Verify amounts carefully before signing.
                </span>
              </>
            ) : (
              <>
                <FlaskConical className="h-3.5 w-3.5 text-[#C7F36B] shrink-0" />
                <span className="truncate">
                  <strong className="font-semibold text-[#F7F8F4]">
                    Devnet Demo Mode
                  </strong>
                  <span className="hidden sm:inline text-[#F7F8F4]/70">
                    {" "}
                    · Test USDC escrow · CoinGecko shows live Solana Mainnet reference data
                  </span>
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {mainnetAvailable ? (
              <div className="inline-flex rounded-lg bg-white/10 p-0.5 text-[11px] font-medium">
                <button
                  type="button"
                  onClick={() => setMode("devnet")}
                  className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                    mode === "devnet"
                      ? "bg-[#C7F36B] text-[#111827] font-semibold"
                      : "text-[#F7F8F4]/75 hover:text-white"
                  }`}
                >
                  Devnet
                </button>
                <button
                  type="button"
                  onClick={() => setMode("mainnet-beta")}
                  className={`rounded-md px-2 py-0.5 transition-colors cursor-pointer ${
                    mode === "mainnet-beta"
                      ? "bg-[#C7F36B] text-[#111827] font-semibold"
                      : "text-[#F7F8F4]/75 hover:text-white"
                  }`}
                >
                  Mainnet
                </button>
              </div>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-[#C7F36B]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#C7F36B]" />
                {config.shortLabel}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Main navigation bar */}
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <div className="flex items-center gap-8">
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
                      ? "bg-[#111827]/6 text-[#111827]"
                      : "text-[#87919D] hover:text-[#111827] hover:bg-[#111827]/4"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden md:flex items-center gap-3">
          <Link
            href="/tabs/new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C7F36B] px-4 py-2.5 text-sm font-semibold text-[#111827] hover:bg-[#B8E855] transition-colors"
          >
            <Plus className="h-4 w-4" />
            <span>Create a TAB</span>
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
        <div className="md:hidden border-t border-[#111827]/10 bg-[#F7F8F4] px-4 py-4 space-y-3">
          <div className="flex flex-col space-y-1">
            {NAV_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                  pathname === item.href
                    ? "bg-[#111827]/8 text-[#111827]"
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
