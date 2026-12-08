"use client";

import React, { useState } from "react";
import { PublicKey } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  RotateCcw,
  Send,
  ShieldCheck,
  AlertCircle,
} from "lucide-react";
import {
  ContributionAccountData,
  getTabUiState,
  TabAccountData,
} from "@/lib/solana/codec";
import {
  buildRefundContributionTransaction,
  buildReleaseFundsTransaction,
} from "@/lib/solana/instructions";
import { getExplorerTxUrl } from "@/lib/solana/explorer";
import { useNetwork } from "@/components/wallet/NetworkContext";
import { WalletButton } from "@/components/wallet/WalletButton";
import { formatUsdc } from "@/lib/utils/amounts";
import { shortenAddress } from "@/lib/utils/format";
import { humanizeTransactionError } from "@/lib/utils/validation";

interface SettlementPanelProps {
  tab: TabAccountData;
  userContribution: ContributionAccountData | null;
  onSettled: () => Promise<void> | void;
}

export function SettlementPanel({
  tab,
  userContribution,
  onSettled,
}: SettlementPanelProps) {
  const { connection } = useConnection();
  const { publicKey, sendTransaction, connected } = useWallet();
  const { mode, config } = useNetwork();

  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [txSignature, setTxSignature] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const uiState = getTabUiState(tab);

  async function handleReleaseFunds() {
    if (!publicKey || !connected) return;
    setError(null);
    setTxSignature(null);
    setBusy(true);
    setStatusMessage("Waiting for wallet approval...");

    try {
      const programId = new PublicKey(config.programId);
      const { transaction } = buildReleaseFundsTransaction({
        programId,
        caller: publicKey,
        tabPda: new PublicKey(tab.address),
        recipient: new PublicKey(tab.recipient),
        usdcMint: new PublicKey(tab.usdcMint),
      });

      const latest = await connection.getLatestBlockhash("confirmed");
      transaction.feePayer = publicKey;
      transaction.recentBlockhash = latest.blockhash;

      const sig = await sendTransaction(transaction, connection);
      setStatusMessage("Releasing escrowed USDC to recipient...");

      await connection.confirmTransaction(
        {
          signature: sig,
          blockhash: latest.blockhash,
          lastValidBlockHeight: latest.lastValidBlockHeight,
        },
        "confirmed"
      );

      setTxSignature(sig);
      setStatusMessage("Funds released to recipient.");
      await onSettled();
    } catch (err) {
      setError(humanizeTransactionError(err));
      setStatusMessage(null);
    } finally {
      setBusy(false);
    }
  }

  async function handleClaimRefund() {
    if (!publicKey || !connected) return;
    setError(null);
    setTxSignature(null);
    setBusy(true);
    setStatusMessage("Waiting for wallet approval...");

    try {
      const programId = new PublicKey(config.programId);
      const { transaction } = buildRefundContributionTransaction({
        programId,
        contributor: publicKey,
        tabPda: new PublicKey(tab.address),
        usdcMint: new PublicKey(tab.usdcMint),
      });

      const latest = await connection.getLatestBlockhash("confirmed");
      transaction.feePayer = publicKey;
      transaction.recentBlockhash = latest.blockhash;

      const sig = await sendTransaction(transaction, connection);
      setStatusMessage("Refunding your USDC from the TAB escrow...");

      await connection.confirmTransaction(
        {
          signature: sig,
          blockhash: latest.blockhash,
          lastValidBlockHeight: latest.lastValidBlockHeight,
        },
        "confirmed"
      );

      setTxSignature(sig);
      setStatusMessage("Your contribution has been refunded to your wallet.");
      await onSettled();
    } catch (err) {
      setError(humanizeTransactionError(err));
      setStatusMessage(null);
    } finally {
      setBusy(false);
    }
  }

  if (uiState === "open") {
    return (
      <div className="rounded-2xl border border-[#111827]/10 bg-white p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F7F8F4] text-[#111827]">
            <ShieldCheck className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-[#111827]">
              Escrow protection active
            </h3>
            <p className="mt-1 text-xs text-[#87919D] leading-relaxed">
              Contributions are held in a program-controlled Solana vault. Funds
              release to{" "}
              <span className="font-mono text-[#111827]">
                {shortenAddress(tab.recipient, 4)}
              </span>{" "}
              only when 100% of the target is met. If the deadline expires
              before the goal is reached, every contributor can reclaim their
              exact USDC deposit.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (uiState === "completed") {
    return (
      <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-emerald-950">
              TAB completed — funds released
            </h3>
            <p className="text-xs text-emerald-800/90 leading-relaxed">
              {formatUsdc(tab.targetAmount, {
                showSymbol: true,
                symbol: config.usdcSymbol,
              })}{" "}
              has been transferred from the escrow vault to{" "}
              <span className="font-mono font-medium">
                {shortenAddress(tab.recipient, 5)}
              </span>
              .
            </p>
            {txSignature && (
              <a
                href={getExplorerTxUrl(txSignature, mode)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-emerald-900 underline"
              >
                View payout on Solana Explorer
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (uiState === "funded_ready") {
    return (
      <div className="rounded-2xl border border-[#111827] bg-[#111827] p-6 text-[#F7F8F4]">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#C7F36B]/15 px-2.5 py-0.5 text-xs font-semibold text-[#C7F36B]">
              <CheckCircle2 className="h-3.5 w-3.5" />
              Funding goal reached
            </div>
            <h3 className="text-base font-semibold">
              Funding goal reached. Funds are ready for release.
            </h3>
            <p className="text-xs text-[#F7F8F4]/70 leading-relaxed">
              Anyone can trigger settlement. The escrow contract enforces that{" "}
              {formatUsdc(tab.totalContributed, {
                showSymbol: true,
                symbol: config.usdcSymbol,
              })}{" "}
              goes strictly to{" "}
              <span className="font-mono text-[#F7F8F4]">
                {shortenAddress(tab.recipient, 5)}
              </span>
              .
            </p>
          </div>

          <div className="shrink-0">
            {connected ? (
              <button
                type="button"
                onClick={handleReleaseFunds}
                disabled={busy}
                className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#C7F36B] px-5 py-3 text-sm font-semibold text-[#111827] hover:bg-[#B8E855] disabled:opacity-60 transition-colors cursor-pointer"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>{busy ? "Releasing..." : "Release funds"}</span>
              </button>
            ) : (
              <WalletButton variant="lime" label="Connect to release" />
            )}
          </div>
        </div>

        {statusMessage && !error && (
          <p className="mt-4 text-xs font-medium text-[#C7F36B]">
            {statusMessage}
          </p>
        )}

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-red-500/15 border border-red-400/30 p-3 text-xs text-red-200">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </div>
    );
  }

  // Expired without reaching goal
  const hasRefundableBalance =
    userContribution !== null &&
    userContribution.amount > BigInt(0) &&
    !userContribution.refunded;

  const alreadyRefunded =
    userContribution !== null && userContribution.refunded;

  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50/75 p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-900">
            <Clock className="h-3.5 w-3.5" />
            Deadline expired
          </div>
          {hasRefundableBalance ? (
            <>
              <h3 className="text-base font-semibold text-[#111827]">
                Your refund is available.
              </h3>
              <p className="text-xs text-[#111827]/75 leading-relaxed">
                This TAB did not reach its goal before the deadline. Reclaim
                your full{" "}
                <strong className="font-semibold text-[#111827]">
                  {formatUsdc(userContribution.amount, {
                    showSymbol: true,
                    symbol: config.usdcSymbol,
                  })}
                </strong>{" "}
                contribution directly from the escrow vault.
              </p>
            </>
          ) : alreadyRefunded ? (
            <>
              <h3 className="text-base font-semibold text-[#111827]">
                Contribution refunded
              </h3>
              <p className="text-xs text-[#111827]/75">
                Your{" "}
                {formatUsdc(userContribution.amount, {
                  showSymbol: true,
                  symbol: config.usdcSymbol,
                })}{" "}
                contribution has already been returned to your wallet.
              </p>
            </>
          ) : (
            <>
              <h3 className="text-base font-semibold text-[#111827]">
                Funding window closed
              </h3>
              <p className="text-xs text-[#111827]/75">
                This TAB expired without meeting its target.{" "}
                {connected
                  ? "No refundable contribution was found for your connected wallet."
                  : "Connect the wallet you contributed with to claim a refund."}
              </p>
            </>
          )}
        </div>

        <div className="shrink-0">
          {!connected ? (
            <WalletButton label="Connect for refund" />
          ) : hasRefundableBalance ? (
            <button
              type="button"
              onClick={handleClaimRefund}
              disabled={busy}
              className="inline-flex w-full sm:w-auto items-center justify-center gap-2 rounded-xl bg-[#111827] px-5 py-3 text-sm font-semibold text-[#F7F8F4] hover:bg-[#1F2937] disabled:opacity-60 transition-colors cursor-pointer"
            >
              {busy ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <RotateCcw className="h-4 w-4 text-[#C7F36B]" />
              )}
              <span>{busy ? "Refunding..." : "Claim refund"}</span>
            </button>
          ) : null}
        </div>
      </div>

      {statusMessage && !error && (
        <div className="mt-4 flex flex-wrap items-center gap-3 text-xs font-medium text-emerald-800">
          <span>{statusMessage}</span>
          {txSignature && (
            <a
              href={getExplorerTxUrl(txSignature, mode)}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 underline"
            >
              View on Solana Explorer
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      )}

      {error && (
        <div className="mt-4 flex items-start gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-xs text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
