import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Coins,
  Link2,
  Lock,
  RefreshCcw,
  ShieldCheck,
  TrendingUp,
  Zap,
} from "lucide-react";
import { SupportedAssetsGrid } from "@/components/landing/SupportedAssetsGrid";
import { InteractiveHeroPreview } from "@/components/landing/InteractiveHeroPreview";
import { LiveMarketStrip } from "@/components/landing/LiveMarketStrip";
import { DEFAULT_DEVNET_PROGRAM_ID } from "@/lib/config/networks";
import { shortenAddress } from "@/lib/utils/format";

export default function LandingPage() {
  const programId =
    process.env.NEXT_PUBLIC_DEVNET_PROGRAM_ID || DEFAULT_DEVNET_PROGRAM_ID;

  return (
    <div className="pb-20">
      {/* Editorial Architectural Hero */}
      <section className="relative overflow-hidden bg-tab-grid">
        {/* Soft edge fade into warm stone canvas */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#F4F5F0] to-transparent"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 sm:pt-18 sm:pb-22">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-7 space-y-6">
              {/* Live on-chain proof pill */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-2 rounded-full border border-[#111827]/12 bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111827] shadow-[0_1px_2px_rgba(17,24,39,0.04)]">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  <span>Live on Solana Devnet</span>
                </span>
                <a
                  href={`https://explorer.solana.com/address/${programId}?cluster=devnet`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-full border border-[#111827]/10 bg-white/80 px-3 py-1.5 font-mono text-[11px] font-medium text-[#64707D] hover:border-[#111827]/25 hover:text-[#111827] transition-colors"
                >
                  <span>Program {shortenAddress(programId, 5)}</span>
                  <ArrowUpRight className="h-3 w-3" />
                </a>
              </div>

              <h1 className="text-4xl sm:text-5xl lg:text-[3.75rem] font-bold tracking-[-0.04em] text-[#111827] leading-[1.03]">
                One purchase.
                <br />
                Many wallets.
                <br />
                <span className="relative inline-block">
                  <span className="relative z-10">Zero coordination.</span>
                  <span
                    className="absolute inset-x-0 bottom-1.5 -z-0 h-3.5 bg-[#C7F36B]/85 rounded-sm"
                    aria-hidden="true"
                  />
                </span>
              </h1>

              <p className="max-w-xl text-base sm:text-lg text-[#64707D] leading-relaxed">
                Split group trips, tickets, and team bills directly on Solana.
                Contributors inspect live CoinGecko DEX liquidity, chip in from
                any wallet, and settle into one non-custodial USDC escrow.
              </p>

              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                <Link
                  href="/tabs/new"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#111827] px-6 py-3.5 text-sm font-semibold text-[#C7F36B] hover:bg-[#1F2937] active:scale-[0.98] transition-all shadow-[0_6px_20px_-6px_rgba(17,24,39,0.35)]"
                >
                  <span>Create a TAB</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#111827]/15 bg-white px-6 py-3.5 text-sm font-semibold text-[#111827] hover:border-[#111827]/35 hover:bg-[#F4F5F0]/60 active:scale-[0.98] transition-all"
                >
                  <span>Browse live TABs</span>
                </Link>
              </div>

              {/* Clean architectural metrics strip */}
              <div className="grid grid-cols-3 gap-4 border-t border-[#111827]/10 pt-5 max-w-lg">
                <div>
                  <p className="font-mono tab-num text-lg font-bold text-[#111827]">
                    0%
                  </p>
                  <p className="text-[11px] font-medium text-[#64707D]">
                    Protocol fee
                  </p>
                </div>
                <div>
                  <p className="font-mono tab-num text-lg font-bold text-[#111827]">
                    100%
                  </p>
                  <p className="text-[11px] font-medium text-[#64707D]">
                    On-chain refunds
                  </p>
                </div>
                <div>
                  <p className="font-mono tab-num text-lg font-bold text-[#111827]">
                    16/16
                  </p>
                  <p className="text-[11px] font-medium text-[#64707D]">
                    Anchor tests pass
                  </p>
                </div>
              </div>
            </div>

            {/* Interactive physical receipt-style preview card */}
            <div className="lg:col-span-5">
              <InteractiveHeroPreview />
            </div>
          </div>
        </div>
      </section>

      {/* Live CoinGecko Solana DEX Price Strip */}
      <LiveMarketStrip />

      {/* Asymmetric Bento Architecture Section */}
      <section
        id="how-it-works"
        className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-22 space-y-8"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[#64707D]">
              Settlement Architecture
            </p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#111827]">
              Financial rails that disappear behind a simple link.
            </h2>
          </div>
          <p className="text-xs font-medium text-[#64707D] max-w-xs">
            Every dollar stays verifiable on-chain from the first contribution
            to final settlement.
          </p>
        </div>

        {/* Top Asymmetric Row: 7-col Visual Flow + 5-col On-Chain Proof */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* 7-col Escrow Flow Diagram Card */}
          <div className="lg:col-span-7 rounded-3xl border border-[#111827]/12 bg-white p-6 sm:p-8 shadow-[0_1px_2px_rgba(17,24,39,0.04)] flex flex-col justify-between gap-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#F4F5F0] px-2.5 py-1 font-mono text-[11px] font-semibold text-[#111827]">
                4-STEP ON-CHAIN LIFECYCLE
              </span>
              <h3 className="mt-3 text-xl font-bold tracking-tight text-[#111827]">
                From group chat link to trustless USDC payout
              </h3>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {[
                {
                  step: "01",
                  icon: Link2,
                  title: "Deploy TAB PDA",
                  body: "Set target USDC, recipient, and deadline. Get a link, QR code, and Solana Blink.",
                },
                {
                  step: "02",
                  icon: TrendingUp,
                  title: "CoinGecko Pre-Check",
                  body: "Inspect live DEX price, 24h OHLCV sparkline, and pool depth for any long-tail token.",
                },
                {
                  step: "03",
                  icon: Coins,
                  title: "Pool into Vault",
                  body: "Each friend chips in from their own wallet. Multiple deposits safely aggregate per PDA.",
                },
                {
                  step: "04",
                  icon: RefreshCcw,
                  title: "Release or Refund",
                  body: "Hit 100% to release permissionlessly to the recipient — or auto-unlock full refunds.",
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div
                    key={item.step}
                    className="rounded-2xl border border-[#111827]/8 bg-[#F4F5F0]/70 p-4 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#111827] text-[#C7F36B]">
                        <Icon className="h-4 w-4" />
                      </span>
                      <span className="font-mono text-xs font-bold text-[#64707D]">
                        {item.step}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-[#111827]">
                      {item.title}
                    </p>
                    <p className="text-xs text-[#64707D] leading-relaxed">
                      {item.body}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 5-col Obsidian On-Chain Security Spec Card */}
          <div className="lg:col-span-5 rounded-3xl bg-[#0B111E] p-6 sm:p-8 text-[#F7F8F4] flex flex-col justify-between gap-6 border border-[#111827]">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#C7F36B]/15 px-2.5 py-1 font-mono text-[11px] font-semibold text-[#C7F36B]">
                <Lock className="h-3.5 w-3.5" />
                ANCHOR ESCROW INVARIANTS
              </div>
              <h3 className="text-xl font-bold tracking-tight">
                No custody. No admin backdoor.
              </h3>
              <p className="text-xs text-[#F7F8F4]/65 leading-relaxed">
                Every TAB initializes an isolated SPL token vault owned strictly
                by its Program Derived Address. Even TAB&apos;s creators cannot
                redirect funds.
              </p>
            </div>

            <div className="space-y-2.5 border-y border-white/10 py-5 font-mono text-xs">
              {[
                { label: "Vault Authority", val: "Tab PDA only" },
                { label: "Release Destination", val: "Immutable recipient" },
                { label: "Overfunding Guard", val: "Checked math" },
                { label: "Double-Refund Guard", val: "Per-wallet flag" },
              ].map((row) => (
                <div
                  key={row.label}
                  className="flex items-center justify-between gap-2"
                >
                  <span className="text-[#F7F8F4]/55">{row.label}</span>
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#C7F36B]">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {row.val}
                  </span>
                </div>
              ))}
            </div>

            <a
              href={`https://explorer.solana.com/address/${programId}?cluster=devnet`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-between rounded-xl border border-white/12 bg-white/[0.04] px-4 py-3 text-xs font-semibold text-[#F7F8F4] hover:bg-white/10 transition-colors"
            >
              <span className="font-mono text-[#C7F36B]">
                {shortenAddress(programId, 8)}
              </span>
              <span className="inline-flex items-center gap-1 text-[#F7F8F4]/75">
                Inspect on Explorer
                <ArrowUpRight className="h-3.5 w-3.5" />
              </span>
            </a>
          </div>
        </div>

        {/* Bottom 3-col Feature Highlights */}
        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {[
            {
              icon: TrendingUp,
              tag: "COINGECKO ONCHAIN",
              title: "Long-Tail Token Search & 24h Sparklines",
              desc: "Search any Solana SPL token or live trending pool to inspect TVL, 24h OHLCV trends, and order-to-pool price impact before paying.",
            },
            {
              icon: Zap,
              tag: "SOLANA BLINKS",
              title: "Shareable Actions & Dynamic OG Cards",
              desc: "Every TAB exposes a Solana Action endpoint and live OpenGraph progress preview for WhatsApp, Telegram, and X.",
            },
            {
              icon: ShieldCheck,
              tag: "SETTLEMENT PROOF",
              title: "Exportable On-Chain Group Receipts",
              desc: "Once a TAB hits 100%, anyone can release funds and save a verifiable PNG or text receipt with every contributor's exact share.",
            },
          ].map((feat) => {
            const Icon = feat.icon;
            return (
              <div
                key={feat.title}
                className="rounded-2xl border border-[#111827]/10 bg-white p-6 shadow-[0_1px_2px_rgba(17,24,39,0.03)] space-y-3"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold tracking-wider text-[#64707D]">
                    {feat.tag}
                  </span>
                  <Icon className="h-4 w-4 text-[#111827]" />
                </div>
                <h3 className="text-base font-bold text-[#111827]">
                  {feat.title}
                </h3>
                <p className="text-xs text-[#64707D] leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Live CoinGecko Supported Assets Grid */}
      <section className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <SupportedAssetsGrid />
      </section>

      {/* Compact Editorial Closing CTA */}
      <section className="mx-auto max-w-6xl px-4 pt-8 sm:px-6">
        <div className="rounded-3xl bg-[#0B111E] p-8 sm:p-10 text-[#F7F8F4] flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between border border-[#111827]">
          <div className="space-y-2 max-w-xl">
            <p className="font-mono text-xs font-semibold uppercase tracking-widest text-[#C7F36B]">
              Ready in 30 seconds
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Start splitting on Solana without chasing a single friend.
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <Link
              href="/tabs/new"
              className="inline-flex items-center gap-2 rounded-xl bg-[#C7F36B] px-5 py-3 text-sm font-bold text-[#111827] hover:bg-[#B6E653] active:scale-[0.98] transition-all"
            >
              <span>Create a TAB</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold text-[#F7F8F4] hover:bg-white/10 transition-colors"
            >
              <span>Open Dashboard</span>
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
