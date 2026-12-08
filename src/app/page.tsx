import React from "react";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Coins,
  Link2,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Wallet,
} from "lucide-react";
import { SupportedAssetsGrid } from "@/components/landing/SupportedAssetsGrid";

export default function LandingPage() {
  return (
    <div className="pb-20">
      {/* Hero */}
      <section className="mx-auto max-w-6xl px-4 pt-12 pb-16 sm:px-6 sm:pt-20 sm:pb-24">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#111827]/12 bg-white px-3.5 py-1.5 text-xs font-medium text-[#111827]">
              <span className="h-2 w-2 rounded-full bg-[#C7F36B] ring-1 ring-[#111827]/25" />
              <span>Social Group Checkout on Solana</span>
            </div>

            <h1 className="text-4xl sm:text-5xl lg:text-[3.5rem] font-bold tracking-[-0.035em] text-[#111827] leading-[1.08]">
              One purchase.
              <br />
              Many wallets.
              <br />
              Zero coordination.
            </h1>

            <p className="max-w-xl text-base sm:text-lg text-[#87919D] leading-relaxed">
              Bring everyone together. Pay with the tokens you already own. We
              handle the rest.
            </p>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
              <Link
                href="/tabs/new"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#C7F36B] px-6 py-3.5 text-sm font-semibold text-[#111827] hover:bg-[#B8E855] transition-colors shadow-xs"
              >
                <span>Create a TAB</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#111827]/15 bg-white px-6 py-3.5 text-sm font-semibold text-[#111827] hover:bg-[#111827]/4 transition-colors"
              >
                <span>Explore how it works</span>
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs font-medium text-[#87919D]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#111827]" />
                Non-custodial Solana escrow
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#111827]" />
                Automatic deadline refunds
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#111827]" />
                No account signup required
              </span>
            </div>
          </div>

          {/* Product anatomy preview card */}
          <div className="lg:col-span-5">
            <div className="rounded-3xl bg-[#111827] p-6 sm:p-7 text-[#F7F8F4] shadow-[0_24px_48px_-16px_rgba(17,24,39,0.32)] border border-[#111827]">
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#C7F36B]/15 px-3 py-1 text-xs font-semibold text-[#C7F36B]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#C7F36B]" />
                  Open TAB
                </span>
                <span className="text-[11px] font-medium text-[#F7F8F4]/55">
                  Example Preview
                </span>
              </div>

              <div className="mt-5">
                <h2 className="text-xl font-semibold tracking-tight">
                  Lisbon Villa Weekend
                </h2>
                <p className="mt-1 text-xs text-[#F7F8F4]/65">
                  4-night group booking · Releases automatically at 100%
                </p>
              </div>

              <div className="mt-6 space-y-2.5">
                <div className="flex items-baseline justify-between">
                  <div>
                    <span className="text-3xl font-bold tracking-tight">
                      $900.00
                    </span>
                    <span className="ml-1.5 text-xs text-[#F7F8F4]/60">
                      USDC raised
                    </span>
                  </div>
                  <span className="text-xs font-semibold text-[#C7F36B]">
                    75% of $1,200
                  </span>
                </div>

                <div className="h-3 w-full overflow-hidden rounded-full bg-white/15">
                  <div className="h-full w-3/4 rounded-full bg-[#C7F36B]" />
                </div>

                <div className="flex items-center justify-between text-[11px] text-[#F7F8F4]/60">
                  <span>$300.00 remaining</span>
                  <span>2d 14h left</span>
                </div>
              </div>

              <div className="mt-6 space-y-2 border-t border-white/10 pt-5">
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#F7F8F4]/50">
                  Recent contributions
                </p>
                {[
                  { wallet: "7xKp...9mQa", via: "Paid via SOL -> USDC", amount: "$300.00" },
                  { wallet: "4nRv...2cLw", via: "Paid directly in USDC", amount: "$300.00" },
                  { wallet: "9bTz...6hYe", via: "Paid via JUP -> USDC", amount: "$300.00" },
                ].map((row) => (
                  <div
                    key={row.wallet}
                    className="flex items-center justify-between rounded-xl bg-white/6 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-mono font-medium text-[#F7F8F4]">
                        {row.wallet}
                      </p>
                      <p className="text-[11px] text-[#F7F8F4]/55">{row.via}</p>
                    </div>
                    <span className="font-semibold text-[#C7F36B]">
                      {row.amount}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-5">
                <Link
                  href="/tabs/new"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#C7F36B] px-4 py-3 text-sm font-semibold text-[#111827] hover:bg-[#B8E855] transition-colors"
                >
                  <span>Start your own TAB</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How TAB works */}
      <section
        id="how-it-works"
        className="border-y border-[#111827]/10 bg-white py-16 sm:py-24"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#87919D]">
              How TAB Works
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-[#111827]">
              As simple as sharing a payment link.
            </h2>
            <p className="mt-2 text-sm text-[#87919D]">
              No spreadsheets, no fronting the bill, and no chasing friends for
              reimbursements.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
            {[
              {
                step: "01",
                icon: Link2,
                title: "Create and share a TAB",
                body: "Set the purchase title, USDC target, recipient wallet, and deadline. TAB deploys a dedicated Solana escrow vault and generates a shareable link and QR code.",
              },
              {
                step: "02",
                icon: Coins,
                title: "Everyone pays their way",
                body: "Friends open the link, connect any Solana wallet, and contribute directly in USDC — or swap supported SPL tokens into USDC on Mainnet via Jupiter with live CoinGecko liquidity intelligence.",
              },
              {
                step: "03",
                icon: ShieldCheck,
                title: "Settle or auto-refund",
                body: "Once 100% funded, the full USDC balance releases directly to the predetermined recipient. If the deadline expires short of the goal, every participant reclaims their exact deposit.",
              },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.step}
                  className="rounded-2xl border border-[#111827]/10 bg-[#F7F8F4] p-6 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#111827] text-[#C7F36B]">
                      <Icon className="h-5 w-5" />
                    </div>
                    <span className="font-mono text-xs font-semibold text-[#87919D]">
                      {item.step}
                    </span>
                  </div>
                  <h3 className="text-lg font-semibold text-[#111827]">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#87919D] leading-relaxed">
                    {item.body}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Supported Payment Assets with live CoinGecko data */}
      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24">
        <SupportedAssetsGrid />
      </section>

      {/* Product Benefits */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="rounded-3xl bg-[#111827] p-8 sm:p-12 text-[#F7F8F4]">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#C7F36B]">
              Built for Real Group Commerce
            </p>
            <h2 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight">
              Financial rails that disappear behind a great checkout experience.
            </h2>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: ShieldCheck,
                title: "On-Chain Escrow",
                desc: "Every TAB gets an isolated PDA vault controlled strictly by the Anchor program — never an admin wallet.",
              },
              {
                icon: Sparkles,
                title: "CoinGecko Intelligence",
                desc: "Real-time Solana DEX pricing, pool depth, and low-liquidity warnings before you approve a token.",
              },
              {
                icon: RefreshCcw,
                title: "Trustless Refunds",
                desc: "If the group misses the deadline, each contributor independently pulls back 100% of their USDC.",
              },
              {
                icon: Wallet,
                title: "Wallet-Native Identity",
                desc: "Browse any TAB link without logging in. Connect Phantom, Solflare, or Coinbase Wallet only when signing.",
              },
            ].map((b) => {
              const Icon = b.icon;
              return (
                <div
                  key={b.title}
                  className="rounded-2xl border border-white/10 bg-white/5 p-5 space-y-3"
                >
                  <Icon className="h-5 w-5 text-[#C7F36B]" />
                  <h3 className="text-base font-semibold">{b.title}</h3>
                  <p className="text-xs text-[#F7F8F4]/70 leading-relaxed">
                    {b.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <div className="mt-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-t border-white/10 pt-8">
            <div>
              <p className="text-base font-semibold">
                Ready to split your next group purchase?
              </p>
              <p className="text-sm text-[#F7F8F4]/65">
                Launch a TAB on Solana Devnet in under 30 seconds.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <Link
                href="/tabs/new"
                className="inline-flex items-center gap-2 rounded-xl bg-[#C7F36B] px-5 py-3 text-sm font-semibold text-[#111827] hover:bg-[#B8E855] transition-colors"
              >
                Create a TAB
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 px-5 py-3 text-sm font-semibold text-[#F7F8F4] hover:bg-white/10 transition-colors"
              >
                Open Dashboard
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
