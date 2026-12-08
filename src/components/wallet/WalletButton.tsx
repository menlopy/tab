"use client";

import React, { useState, useRef, useEffect } from "react";
import { useWallet } from "@solana/wallet-adapter-react";
import { useWalletModal } from "@solana/wallet-adapter-react-ui";
import { Wallet, Copy, Check, LogOut, ChevronDown } from "lucide-react";
import { shortenAddress } from "@/lib/utils/format";

interface WalletButtonProps {
  variant?: "dark" | "lime";
  size?: "sm" | "md";
  fullWidth?: boolean;
  label?: string;
}

export function WalletButton({
  variant = "dark",
  size = "md",
  fullWidth = false,
  label = "Connect wallet",
}: WalletButtonProps) {
  const { publicKey, connected, disconnect, connecting } = useWallet();
  const { setVisible } = useWalletModal();
  const [menuOpen, setMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const sizeClass =
    size === "sm" ? "px-3.5 py-2 text-xs" : "px-4 py-2.5 text-sm";

  if (!connected || !publicKey) {
    const colorClass =
      variant === "lime"
        ? "bg-[#C7F36B] text-[#111827] hover:bg-[#B8E855]"
        : "bg-[#111827] text-[#F7F8F4] hover:bg-[#1F2937]";

    return (
      <button
        type="button"
        onClick={() => setVisible(true)}
        disabled={connecting}
        className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all cursor-pointer disabled:opacity-60 ${sizeClass} ${colorClass} ${
          fullWidth ? "w-full" : ""
        }`}
      >
        <Wallet className="h-4 w-4 shrink-0" />
        <span>{connecting ? "Connecting..." : label}</span>
      </button>
    );
  }

  const address = publicKey.toBase58();

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(address);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  }

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        onClick={() => setMenuOpen((prev) => !prev)}
        className={`inline-flex items-center justify-center gap-2 rounded-xl border border-[#111827]/12 bg-white text-[#111827] hover:bg-[#F7F8F4] font-medium transition-colors cursor-pointer ${sizeClass} ${
          fullWidth ? "w-full" : ""
        }`}
      >
        <span className="h-2 w-2 rounded-full bg-[#22C55E]" />
        <span className="font-mono text-xs">{shortenAddress(address, 4)}</span>
        <ChevronDown className="h-3.5 w-3.5 text-[#87919D]" />
      </button>

      {menuOpen && (
        <div className="absolute right-0 mt-2 w-52 rounded-xl border border-[#111827]/10 bg-white p-1.5 shadow-lg z-50">
          <div className="px-2.5 py-2 border-b border-[#111827]/8">
            <p className="text-[11px] font-medium uppercase tracking-wider text-[#87919D]">
              Connected Wallet
            </p>
            <p className="mt-0.5 font-mono text-xs text-[#111827] break-all">
              {shortenAddress(address, 6)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="mt-1 flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#111827] hover:bg-[#F7F8F4] cursor-pointer"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-[#87919D]" />
            )}
            <span>{copied ? "Address copied" : "Copy address"}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              setVisible(true);
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-[#111827] hover:bg-[#F7F8F4] cursor-pointer"
          >
            <Wallet className="h-3.5 w-3.5 text-[#87919D]" />
            <span>Switch wallet</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMenuOpen(false);
              void disconnect();
            }}
            className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Disconnect</span>
          </button>
        </div>
      )}
    </div>
  );
}
