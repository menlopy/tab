"use client";

import React, { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, Share2, X } from "lucide-react";

interface QrShareCardProps {
  url: string;
  title: string;
  compact?: boolean;
}

export function QrShareCard({ url, title, compact = false }: QrShareCardProps) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  }

  async function handleNativeShare() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `Contribute to ${title} on TAB`,
          text: `Chip in on "${title}" using any supported Solana token.`,
          url,
        });
        return;
      } catch {
        // User cancelled or share unsupported
      }
    }
    await handleCopy();
  }

  return (
    <div className="rounded-2xl border border-[#111827]/10 bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[#111827]">Share this TAB</p>
          <p className="text-xs text-[#87919D]">
            Friends can scan or open the link to contribute.
          </p>
        </div>
        <button
          type="button"
          onClick={handleNativeShare}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#111827]/12 px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-[#F7F8F4] transition-colors cursor-pointer"
        >
          <Share2 className="h-3.5 w-3.5" />
          Share
        </button>
      </div>

      <div
        className={`mt-4 flex flex-col items-center justify-center rounded-xl bg-[#F7F8F4] ${
          compact ? "p-4" : "p-6"
        }`}
      >
        <div className="rounded-xl bg-white p-3 shadow-xs border border-[#111827]/8">
          <QRCodeSVG
            value={url}
            size={compact ? 148 : 176}
            bgColor="#FFFFFF"
            fgColor="#111827"
            level="M"
          />
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2">
        <input
          type="text"
          readOnly
          value={url}
          aria-label="Shareable TAB link"
          className="w-full rounded-xl border border-[#111827]/12 bg-[#F7F8F4] px-3 py-2 font-mono text-xs text-[#111827] focus:outline-none"
        />
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-[#111827] px-3.5 py-2 text-xs font-semibold text-[#F7F8F4] hover:bg-[#1F2937] transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#C7F36B]" />
              Copied
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Copy
            </>
          )}
        </button>
      </div>
    </div>
  );
}

export function QrShareModal({
  open,
  onClose,
  url,
  title,
}: {
  open: boolean;
  onClose: () => void;
  url: string;
  title: string;
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#111827]/60 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 z-10 rounded-lg p-1.5 text-[#87919D] hover:bg-[#F7F8F4] hover:text-[#111827] cursor-pointer"
          aria-label="Close share dialog"
        >
          <X className="h-4 w-4" />
        </button>
        <QrShareCard url={url} title={title} />
      </div>
    </div>
  );
}
