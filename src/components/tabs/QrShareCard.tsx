"use client";

import React, { useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Check, Copy, MessageCircle, Send, Share2, X, Zap } from "lucide-react";

interface QrShareCardProps {
  url: string;
  title: string;
  compact?: boolean;
  tabAddress?: string;
  remainingLabel?: string;
  progressPercent?: number;
}

export function QrShareCard({
  url,
  title,
  compact = false,
  tabAddress,
  remainingLabel,
  progressPercent,
}: QrShareCardProps) {
  const [copied, setCopied] = useState(false);
  const [copiedBlink, setCopiedBlink] = useState(false);

  const inviteText = useMemo(() => {
    const progressPart =
      progressPercent !== undefined && remainingLabel
        ? ` (${progressPercent}% funded, ${remainingLabel} left)`
        : "";
    return `Chip in on "${title}"${progressPart} on TAB — non-custodial Solana group checkout:`;
  }, [title, progressPercent, remainingLabel]);

  const blinkDialUrl = useMemo(() => {
    if (!tabAddress) return null;
    try {
      const origin = new URL(url).origin;
      const actionUrl = `solana-action:${origin}/api/actions/tabs/${tabAddress}`;
      return `https://dial.to/?action=${encodeURIComponent(actionUrl)}&cluster=devnet`;
    } catch {
      return null;
    }
  }, [url, tabAddress]);

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback ignored
    }
  }

  async function handleCopyBlink() {
    if (!blinkDialUrl) return;
    try {
      await navigator.clipboard.writeText(blinkDialUrl);
      setCopiedBlink(true);
      setTimeout(() => setCopiedBlink(false), 2000);
    } catch {
      // Fallback ignored
    }
  }

  async function handleNativeShare() {
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: `Contribute to ${title} on TAB`,
          text: inviteText,
          url,
        });
        return;
      } catch {
        // User cancelled or share unsupported
      }
    }
    await handleCopy();
  }

  const whatsappHref = `https://wa.me/?text=${encodeURIComponent(`${inviteText} ${url}`)}`;
  const telegramHref = `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(inviteText)}`;
  const twitterHref = `https://twitter.com/intent/tweet?text=${encodeURIComponent(`${inviteText} ${url}`)}`;

  return (
    <div className="rounded-2xl border border-[#111827]/10 bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-[#111827]">Share this TAB</p>
          <p className="text-xs text-[#87919D]">
            Friends can scan, open, or pay via Solana Blink.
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

      {/* Social quick-share row */}
      <div className="mt-3 grid grid-cols-3 gap-2">
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#111827]/12 bg-[#F7F8F4]/70 px-2.5 py-2 text-xs font-medium text-[#111827] hover:bg-[#111827]/6 transition-colors"
        >
          <MessageCircle className="h-3.5 w-3.5" />
          <span>WhatsApp</span>
        </a>
        <a
          href={telegramHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#111827]/12 bg-[#F7F8F4]/70 px-2.5 py-2 text-xs font-medium text-[#111827] hover:bg-[#111827]/6 transition-colors"
        >
          <Send className="h-3.5 w-3.5" />
          <span>Telegram</span>
        </a>
        <a
          href={twitterHref}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#111827]/12 bg-[#F7F8F4]/70 px-2.5 py-2 text-xs font-medium text-[#111827] hover:bg-[#111827]/6 transition-colors"
        >
          <span className="font-bold">𝕏</span>
          <span>Post</span>
        </a>
      </div>

      {/* Solana Action / Blink URL copy */}
      {blinkDialUrl && (
        <button
          type="button"
          onClick={handleCopyBlink}
          className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#111827]/15 bg-[#C7F36B]/30 px-3 py-2 text-xs font-semibold text-[#111827] hover:bg-[#C7F36B]/50 transition-colors cursor-pointer"
        >
          {copiedBlink ? (
            <>
              <Check className="h-3.5 w-3.5" />
              <span>Solana Blink link copied!</span>
            </>
          ) : (
            <>
              <Zap className="h-3.5 w-3.5" />
              <span>Copy Solana Blink (Action) link</span>
            </>
          )}
        </button>
      )}
    </div>
  );
}

export function QrShareModal({
  open,
  onClose,
  url,
  title,
  tabAddress,
  remainingLabel,
  progressPercent,
}: {
  open: boolean;
  onClose: () => void;
  url: string;
  title: string;
  tabAddress?: string;
  remainingLabel?: string;
  progressPercent?: number;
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
        <QrShareCard
          url={url}
          title={title}
          tabAddress={tabAddress}
          remainingLabel={remainingLabel}
          progressPercent={progressPercent}
        />
      </div>
    </div>
  );
}
