import React from "react";
import Link from "next/link";
import { TabLogo } from "@/components/brand/TabLogo";
import { CoinGeckoAttribution } from "@/components/brand/CoinGeckoAttribution";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-[#111827]/10 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-8 md:flex-row md:items-start md:justify-between">
          <div className="max-w-sm space-y-3">
            <TabLogo size="md" />
            <p className="text-sm text-[#87919D] leading-relaxed">
              One purchase. Many wallets. Zero coordination. Social group
              checkout powered by Solana escrow, CoinGecko market intelligence,
              and Jupiter swaps.
            </p>
            <div className="pt-1">
              <CoinGeckoAttribution />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:gap-12 text-sm">
            <div className="space-y-2.5">
              <p className="font-semibold text-[#111827]">Product</p>
              <ul className="space-y-2 text-[#87919D]">
                <li>
                  <Link href="/tabs/new" className="hover:text-[#111827]">
                    Create a TAB
                  </Link>
                </li>
                <li>
                  <Link href="/dashboard" className="hover:text-[#111827]">
                    Dashboard
                  </Link>
                </li>
                <li>
                  <Link href="/my-tabs" className="hover:text-[#111827]">
                    My TABs
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-2.5">
              <p className="font-semibold text-[#111827]">Ecosystem</p>
              <ul className="space-y-2 text-[#87919D]">
                <li>
                  <a
                    href="https://www.coingecko.com/en/api"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#111827]"
                  >
                    CoinGecko API
                  </a>
                </li>
                <li>
                  <a
                    href="https://developers.jup.ag/docs/swap/index.md"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#111827]"
                  >
                    Jupiter Swap V2
                  </a>
                </li>
                <li>
                  <a
                    href="https://explorer.solana.com/address/De1wXF1gVDnJxQpsK1ZB1EeudWyMa5BVDbAoADEmmmPe?cluster=devnet"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-[#111827]"
                  >
                    Devnet Escrow Program
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-8 flex flex-col gap-3 border-t border-[#111827]/8 pt-6 text-xs text-[#87919D] sm:flex-row sm:items-center sm:justify-between">
          <p>
            Built for the Superteam x CoinGecko Long Tail Hackathon. Hackathon
            prototype — smart contracts are unaudited.
          </p>
          <p className="font-medium text-[#111827]/70">
            Solana Escrow · Non-Custodial
          </p>
        </div>
      </div>
    </footer>
  );
}
