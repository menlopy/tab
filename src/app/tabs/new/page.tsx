"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { PublicKey } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  ExternalLink,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useNetwork } from "@/components/wallet/NetworkContext";
import { WalletButton } from "@/components/wallet/WalletButton";
import { QrShareCard } from "@/components/tabs/QrShareCard";
import { buildCreateTabTransaction } from "@/lib/solana/instructions";
import { signAndBroadcastTransaction } from "@/lib/solana/sendTx";
import { getExplorerTxUrl } from "@/lib/solana/explorer";
import {
  humanizeTransactionError,
  validateCreateTabInput,
} from "@/lib/utils/validation";
import { formatUsdc } from "@/lib/utils/amounts";
import { generateTabId, shortenAddress } from "@/lib/utils/format";

const TARGET_PRESETS = ["25", "100", "250", "500"];
const TAB_TEMPLATES = [
  {
    label: "Group Trip",
    title: "Lisbon Villa Weekend",
    description: "4-night Airbnb split for the crew — releases automatically once 100% funded.",
    targetUsdc: "20",
    hours: 72,
  },
  {
    label: "Team Dinner",
    title: "Friday Team Dinner",
    description: "Splitting dinner & drinks evenly across wallets. No awkward IOUs.",
    targetUsdc: "12",
    hours: 24,
  },
  {
    label: "Concert Tickets",
    title: "Festival Group Pass",
    description: "Buying 4 group tickets together before the tier sells out.",
    targetUsdc: "16",
    hours: 48,
  },
  {
    label: "Shared Gift",
    title: "Birthday Gift Pool",
    description: "Chipping in together for a group present. Auto-refund if target isn't met.",
    targetUsdc: "10",
    hours: 168,
  },
];
const DEADLINE_PRESETS = [
  { label: "24 hours", hours: 24 },
  { label: "3 days", hours: 72 },
  { label: "7 days", hours: 168 },
  { label: "14 days", hours: 336 },
];

function toDatetimeLocalValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate()
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export default function CreateTabPage() {
  const { connection } = useConnection();
  const { publicKey, connected, sendTransaction, signTransaction } = useWallet();
  const { mode, config } = useNetwork();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [targetUsdc, setTargetUsdc] = useState("100");
  const [useCustomRecipient, setUseCustomRecipient] = useState(false);
  const [customRecipient, setCustomRecipient] = useState("");
  const [deadlineLocal, setDeadlineLocal] = useState(() =>
    toDatetimeLocalValue(new Date(Date.now() + 72 * 3600 * 1000))
  );

  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [createdResult, setCreatedResult] = useState<{
    tabPda: string;
    signature: string;
    title: string;
    targetAmount: bigint;
    shareUrl: string;
  } | null>(null);

  useEffect(() => {
    if (!useCustomRecipient && publicKey) {
      setCustomRecipient(publicKey.toBase58());
    }
  }, [publicKey, useCustomRecipient]);

  function applyDeadlinePreset(hours: number) {
    setDeadlineLocal(
      toDatetimeLocalValue(new Date(Date.now() + hours * 3600 * 1000))
    );
    setFieldErrors((prev) => ({ ...prev, deadline: "" }));
  }

  function applyDeadlineMinutes(minutes: number) {
    setDeadlineLocal(
      toDatetimeLocalValue(new Date(Date.now() + minutes * 60 * 1000))
    );
    setFieldErrors((prev) => ({ ...prev, deadline: "" }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    setFieldErrors({});

    if (!connected || !publicKey) {
      setSubmitError("Connect your Solana wallet to create an on-chain TAB.");
      return;
    }

    if (!config.isConfigured) {
      setSubmitError(
        `TAB escrow program is not configured for ${config.label}.`
      );
      return;
    }

    const deadlineMs = new Date(deadlineLocal).getTime();
    const deadlineUnix = Math.floor(deadlineMs / 1000);
    const recipientStr = useCustomRecipient
      ? customRecipient
      : publicKey.toBase58();

    const tabId = generateTabId();
    const validated = validateCreateTabInput({
      tabId,
      title,
      description,
      targetUsdc,
      recipient: recipientStr,
      deadlineUnix,
    });

    if (!validated.ok || !validated.data) {
      setFieldErrors(validated.errors);
      return;
    }

    setSubmitting(true);
    setStatusMessage("Waiting for wallet approval...");

    try {
      const programId = new PublicKey(config.programId);
      const usdcMint = new PublicKey(config.usdcMint);

      const { transaction, tabPda } = buildCreateTabTransaction({
        programId,
        creator: publicKey,
        usdcMint,
        tabId: validated.data.tabId,
        title: validated.data.title,
        description: validated.data.description,
        targetAmount: validated.data.targetAmount,
        deadline: validated.data.deadline,
        recipient: validated.data.recipient,
      });

      const signature = await signAndBroadcastTransaction({
        connection,
        transaction,
        feePayer: publicKey,
        signTransaction,
        sendTransaction,
        networkLabel: config.label,
        isTestNetwork: config.isTestNetwork,
        onStatus: setStatusMessage,
      });

      const origin =
        typeof window !== "undefined"
          ? window.location.origin
          : process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";

      setCreatedResult({
        tabPda: tabPda.toBase58(),
        signature,
        title: validated.data.title,
        targetAmount: validated.data.targetAmount,
        shareUrl: `${origin}/tabs/${tabPda.toBase58()}`,
      });
      setStatusMessage(null);
    } catch (err) {
      setSubmitError(humanizeTransactionError(err));
      setStatusMessage(null);
    } finally {
      setSubmitting(false);
    }
  }

  if (createdResult) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 space-y-6">
        <div className="rounded-2xl border border-[#111827]/10 bg-white p-6 sm:p-8 text-center space-y-3">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#111827] text-[#C7F36B]">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#111827]">
            Your TAB is live on {config.shortLabel}
          </h1>
          <p className="text-sm text-[#87919D]">
            <strong className="font-semibold text-[#111827]">
              {createdResult.title}
            </strong>{" "}
            · Target{" "}
            {formatUsdc(createdResult.targetAmount, {
              showSymbol: true,
              symbol: config.usdcSymbol,
            })}
          </p>
          <div className="pt-1">
            <a
              href={getExplorerTxUrl(createdResult.signature, mode)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-full bg-[#F7F8F4] px-3.5 py-1.5 font-mono text-xs font-medium text-[#111827] hover:bg-[#111827]/8"
            >
              Tx {shortenAddress(createdResult.signature, 6)}
              <ExternalLink className="h-3.5 w-3.5 text-[#87919D]" />
            </a>
          </div>
        </div>

        <QrShareCard
          url={createdResult.shareUrl}
          title={createdResult.title}
          tabAddress={createdResult.tabPda}
          remainingLabel={formatUsdc(createdResult.targetAmount, {
            showSymbol: true,
            symbol: config.usdcSymbol,
          })}
          progressPercent={0}
        />

        <div className="flex flex-col sm:flex-row gap-3">
          <Link
            href={`/tabs/${createdResult.tabPda}`}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#C7F36B] px-5 py-3.5 text-sm font-semibold text-[#111827] hover:bg-[#B8E855] transition-colors"
          >
            <span>Open TAB page</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center justify-center rounded-xl border border-[#111827]/12 bg-white px-5 py-3.5 text-sm font-semibold text-[#111827] hover:bg-[#F7F8F4]"
          >
            Go to Dashboard
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 sm:px-6 space-y-8">
      <div>
        <p className="text-xs font-semibold uppercase tracking-widest text-[#87919D]">
          New Group Checkout · {config.label}
        </p>
        <h1 className="mt-1.5 text-3xl font-bold tracking-tight text-[#111827]">
          Create a TAB
        </h1>
        <p className="mt-1.5 text-sm text-[#87919D]">
          Set the shared purchase details. TAB deploys a dedicated Solana escrow
          vault and generates a shareable payment link.
        </p>
      </div>

      {mode === "mainnet-beta" && (
        <div className="flex items-start gap-3 rounded-2xl border border-[#111827] bg-[#111827] p-4 text-xs text-[#F7F8F4]">
          <ShieldAlert className="h-4 w-4 shrink-0 text-[#C7F36B] mt-0.5" />
          <p className="leading-relaxed">
            <strong className="text-[#C7F36B]">Mainnet Mode:</strong> Creating
            this TAB deploys a real Solana Mainnet escrow account using
            canonical USDC. Double-check the recipient address and target before
            signing.
          </p>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-[#111827]/10 bg-white p-6 sm:p-8 shadow-xs space-y-6"
      >
        {/* Quick Templates */}
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#87919D]">
            Quick templates
          </p>
          <div className="flex flex-wrap gap-2">
            {TAB_TEMPLATES.map((tpl) => (
              <button
                key={tpl.label}
                type="button"
                onClick={() => {
                  setTitle(tpl.title);
                  setDescription(tpl.description);
                  setTargetUsdc(tpl.targetUsdc);
                  applyDeadlinePreset(tpl.hours);
                  setFieldErrors({});
                }}
                className="rounded-xl border border-[#111827]/12 bg-[#F7F8F4] px-3 py-1.5 text-xs font-medium text-[#111827] hover:border-[#111827]/35 hover:bg-[#C7F36B]/30 transition-colors cursor-pointer"
              >
                {tpl.label}
              </button>
            ))}
          </div>
        </div>

        {/* Purchase Title */}
        <div className="space-y-1.5">
          <label
            htmlFor="title"
            className="block text-sm font-semibold text-[#111827]"
          >
            Purchase title
          </label>
          <input
            id="title"
            type="text"
            maxLength={64}
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              setFieldErrors((p) => ({ ...p, title: "" }));
            }}
            placeholder="e.g., Lisbon Villa Weekend, Team Dinner, Concert Tickets"
            className="w-full rounded-xl border border-[#111827]/15 bg-[#F7F8F4]/60 px-4 py-3 text-sm text-[#111827] placeholder:text-[#87919D] focus:border-[#111827] focus:bg-white focus:outline-none"
          />
          <div className="flex items-center justify-between text-xs">
            <span className="text-red-600">{fieldErrors.title || ""}</span>
            <span className="text-[#87919D]">{title.length}/64</span>
          </div>
        </div>

        {/* Description */}
        <div className="space-y-1.5">
          <label
            htmlFor="description"
            className="block text-sm font-semibold text-[#111827]"
          >
            Description{" "}
            <span className="font-normal text-[#87919D]">(optional)</span>
          </label>
          <textarea
            id="description"
            rows={3}
            maxLength={256}
            value={description}
            onChange={(e) => {
              setDescription(e.target.value);
              setFieldErrors((p) => ({ ...p, description: "" }));
            }}
            placeholder="Add context for your group — booking reference, split notes, or what this covers."
            className="w-full rounded-xl border border-[#111827]/15 bg-[#F7F8F4]/60 px-4 py-3 text-sm text-[#111827] placeholder:text-[#87919D] focus:border-[#111827] focus:bg-white focus:outline-none resize-none"
          />
          <div className="flex items-center justify-between text-xs">
            <span className="text-red-600">
              {fieldErrors.description || ""}
            </span>
            <span className="text-[#87919D]">{description.length}/256</span>
          </div>
        </div>

        {/* Target USDC Amount */}
        <div className="space-y-2">
          <label
            htmlFor="targetUsdc"
            className="block text-sm font-semibold text-[#111827]"
          >
            Target amount ({config.usdcSymbol})
          </label>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#87919D]">
              $
            </span>
            <input
              id="targetUsdc"
              type="text"
              inputMode="decimal"
              value={targetUsdc}
              onChange={(e) => {
                setTargetUsdc(e.target.value);
                setFieldErrors((p) => ({ ...p, targetUsdc: "" }));
              }}
              placeholder="100.00"
              className="w-full rounded-xl border border-[#111827]/15 bg-[#F7F8F4]/60 pl-8 pr-28 py-3 text-base font-semibold text-[#111827] placeholder:text-[#87919D] focus:border-[#111827] focus:bg-white focus:outline-none"
            />
            <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 rounded-lg bg-[#111827]/6 px-2.5 py-1 text-xs font-semibold text-[#111827]">
              {config.usdcSymbol}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {TARGET_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setTargetUsdc(preset)}
                className={`rounded-lg border px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  targetUsdc === preset
                    ? "border-[#111827] bg-[#111827] text-[#F7F8F4]"
                    : "border-[#111827]/12 bg-[#F7F8F4] text-[#111827] hover:border-[#111827]/30"
                }`}
              >
                ${preset}
              </button>
            ))}
          </div>
          {fieldErrors.targetUsdc && (
            <p className="text-xs text-red-600">{fieldErrors.targetUsdc}</p>
          )}
        </div>

        {/* Recipient Wallet */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="recipient"
              className="block text-sm font-semibold text-[#111827]"
            >
              Recipient wallet
            </label>
            <button
              type="button"
              onClick={() => {
                setUseCustomRecipient((v) => !v);
                setFieldErrors((p) => ({ ...p, recipient: "" }));
              }}
              className="text-xs font-semibold text-[#111827] underline cursor-pointer"
            >
              {useCustomRecipient
                ? "Use my connected wallet"
                : "Send to another wallet"}
            </button>
          </div>

          {!useCustomRecipient ? (
            <div className="rounded-xl border border-[#111827]/12 bg-[#F7F8F4] px-4 py-3 text-sm">
              {connected && publicKey ? (
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[#111827] truncate">
                    {publicKey.toBase58()}
                  </span>
                  <span className="shrink-0 rounded-full bg-[#C7F36B]/50 px-2.5 py-0.5 text-[11px] font-semibold text-[#111827]">
                    Your wallet
                  </span>
                </div>
              ) : (
                <span className="text-xs text-[#87919D]">
                  Defaults to your connected wallet once connected.
                </span>
              )}
            </div>
          ) : (
            <input
              id="recipient"
              type="text"
              value={customRecipient}
              onChange={(e) => {
                setCustomRecipient(e.target.value);
                setFieldErrors((p) => ({ ...p, recipient: "" }));
              }}
              placeholder="Recipient Solana wallet address"
              className="w-full rounded-xl border border-[#111827]/15 bg-[#F7F8F4]/60 px-4 py-3 font-mono text-xs text-[#111827] placeholder:text-[#87919D] focus:border-[#111827] focus:bg-white focus:outline-none"
            />
          )}
          <p className="text-xs text-[#87919D]">
            Escrowed USDC can only be released to this exact address once 100%
            funded.
          </p>
          {fieldErrors.recipient && (
            <p className="text-xs text-red-600">{fieldErrors.recipient}</p>
          )}
        </div>

        {/* Deadline */}
        <div className="space-y-2">
          <label
            htmlFor="deadline"
            className="block text-sm font-semibold text-[#111827]"
          >
            Funding deadline
          </label>
          <div className="relative">
            <Calendar className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#87919D]" />
            <input
              id="deadline"
              type="datetime-local"
              value={deadlineLocal}
              onChange={(e) => {
                setDeadlineLocal(e.target.value);
                setFieldErrors((p) => ({ ...p, deadline: "" }));
              }}
              className="w-full rounded-xl border border-[#111827]/15 bg-[#F7F8F4]/60 pl-10 pr-4 py-3 text-sm text-[#111827] focus:border-[#111827] focus:bg-white focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {config.isTestNetwork && (
              <button
                type="button"
                onClick={() => applyDeadlineMinutes(3)}
                className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900 hover:bg-amber-100 cursor-pointer"
                title="Short deadline for quickly testing the expired refund flow on Devnet"
              >
                +3 min (test refund)
              </button>
            )}
            {DEADLINE_PRESETS.map((p) => (
              <button
                key={p.label}
                type="button"
                onClick={() => applyDeadlinePreset(p.hours)}
                className="rounded-lg border border-[#111827]/12 bg-[#F7F8F4] px-3 py-1 text-xs font-medium text-[#111827] hover:border-[#111827]/30 cursor-pointer"
              >
                +{p.label}
              </button>
            ))}
          </div>
          <p className="text-xs text-[#87919D]">
            If the goal is not reached by this time, contributors can
            individually claim full refunds.
          </p>
          {fieldErrors.deadline && (
            <p className="text-xs text-red-600">{fieldErrors.deadline}</p>
          )}
        </div>

        {/* Escrow guarantee summary */}
        <div className="flex items-start gap-3 rounded-xl bg-[#F7F8F4] p-4 text-xs text-[#87919D]">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#111827] mt-0.5" />
          <p className="leading-relaxed">
            Creating a TAB initializes a program-owned PDA account and USDC
            escrow vault on{" "}
            <strong className="text-[#111827]">{config.label}</strong>. Small
            Solana account rent (~0.005 SOL) is paid by your wallet.
          </p>
        </div>

        {statusMessage && !submitError && (
          <div className="flex items-center gap-2.5 rounded-xl bg-[#111827] px-4 py-3 text-xs font-medium text-[#C7F36B]">
            <Loader2 className="h-4 w-4 animate-spin shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {submitError && (
          <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-700">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{submitError}</span>
          </div>
        )}

        <div className="pt-2">
          {connected ? (
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#C7F36B] px-6 py-3.5 text-sm font-semibold text-[#111827] hover:bg-[#B8E855] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Creating on-chain TAB...</span>
                </>
              ) : (
                <>
                  <span>Create TAB on {config.shortLabel}</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          ) : (
            <WalletButton
              variant="lime"
              fullWidth
              label="Connect wallet to create TAB"
            />
          )}
        </div>
      </form>
    </div>
  );
}
