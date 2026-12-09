"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { PublicKey, VersionedTransaction } from "@solana/web3.js";
import { useConnection, useWallet } from "@solana/wallet-adapter-react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useNetwork } from "@/components/wallet/NetworkContext";
import { WalletButton } from "@/components/wallet/WalletButton";
import { TokenSelector } from "@/components/contribute/TokenSelector";
import { CoinGeckoIntelPanel } from "@/components/contribute/CoinGeckoIntelPanel";
import { ContributionSuccess } from "@/components/contribute/ContributionSuccess";
import {
  getSupportedTokensForNetwork,
  SupportedToken,
} from "@/lib/config/tokens";
import {
  CoinGeckoApiError,
  NormalizedTokenMarket,
} from "@/lib/coingecko/types";
import { JupiterOrderResponse } from "@/lib/jupiter/types";
import { getTabUiState, TabAccountData } from "@/lib/solana/codec";
import {
  fetchTabByAddress,
  fetchUsdcBalance,
  fetchWalletTokenBalances,
} from "@/lib/solana/client";
import { buildContributeUsdcTransaction } from "@/lib/solana/instructions";
import { signAndBroadcastTransaction } from "@/lib/solana/sendTx";
import {
  calculateRemaining,
  computeMinOutput,
  formatTokenAmount,
  formatUsdc,
  parseTokenAmount,
  USDC_DECIMALS,
} from "@/lib/utils/amounts";
import {
  humanizeTransactionError,
  validateContributionAmount,
} from "@/lib/utils/validation";

export default function ContributePage() {
  const params = useParams<{ id: string }>();
  const tabAddress = params?.id || "";

  const { connection } = useConnection();
  const { publicKey, connected, sendTransaction, signTransaction } =
    useWallet();
  const { mode, config } = useNetwork();

  const tokens = useMemo(
    () => getSupportedTokensForNetwork(mode, config.usdcMint),
    [mode, config.usdcMint]
  );

  const [customTokens, setCustomTokens] = useState<SupportedToken[]>([]);
  const allTokens = useMemo(
    () => [...tokens, ...customTokens],
    [tokens, customTokens]
  );

  const [tab, setTab] = useState<TabAccountData | null>(null);
  const [tabLoading, setTabLoading] = useState(true);
  const [tabError, setTabError] = useState<string | null>(null);

  const [selectedToken, setSelectedToken] = useState<SupportedToken>(tokens[0]);
  const [amountInput, setAmountInput] = useState("");
  const [balances, setBalances] = useState<Record<string, bigint>>({});

  // CoinGecko intelligence state
  const [marketData, setMarketData] = useState<NormalizedTokenMarket | null>(
    null
  );
  const [marketLoading, setMarketLoading] = useState(false);
  const [marketError, setMarketError] = useState<CoinGeckoApiError | null>(
    null
  );

  // Jupiter Swap V2 quote state (Mainnet non-USDC only)
  const [quote, setQuote] = useState<JupiterOrderResponse | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState<string | null>(null);

  // Transaction execution & two-step recovery state
  const [busy, setBusy] = useState(false);
  const [stepStatus, setStepStatus] = useState<string | null>(null);
  const [txError, setTxError] = useState<string | null>(null);
  const [pendingDepositAfterSwap, setPendingDepositAfterSwap] = useState<{
    usdcAmount: bigint;
    swapSignature: string;
    inputSummary: string;
  } | null>(null);

  // Payment success state (Screen 06)
  const [successData, setSuccessData] = useState<{
    updatedTab: TabAccountData;
    contributedUsdc: bigint;
    inputTokenSummary: string | null;
    depositSignature: string;
    swapSignature: string | null;
  } | null>(null);

  // Keep selected token synced when network mode switches
  useEffect(() => {
    setCustomTokens([]);
    setSelectedToken(tokens[0]);
    setQuote(null);
    setQuoteError(null);
    setTxError(null);
  }, [tokens]);

  const loadTabAndBalances = useCallback(async () => {
    if (!tabAddress) return;
    setTabLoading(true);
    setTabError(null);
    try {
      const fetched = await fetchTabByAddress(connection, tabAddress);
      if (!fetched) {
        setTab(null);
        setTabError(`No TAB found at this address on ${config.label}.`);
      } else {
        setTab(fetched);
      }
      if (publicKey) {
        const walletBals = await fetchWalletTokenBalances(
          connection,
          publicKey
        );
        setBalances(walletBals);
      } else {
        setBalances({});
      }
    } catch (err) {
      setTabError(
        err instanceof Error ? err.message : "Unable to load TAB from RPC."
      );
    } finally {
      setTabLoading(false);
    }
  }, [connection, tabAddress, publicKey, config.label]);

  useEffect(() => {
    void loadTabAndBalances();
  }, [loadTabAndBalances]);

  // Fetch CoinGecko token & pool intelligence whenever selected token changes
  const fetchMarketIntel = useCallback(async (coingeckoMint: string) => {
    setMarketLoading(true);
    setMarketError(null);
    try {
      const res = await fetch(
        `/api/coingecko/token/${encodeURIComponent(coingeckoMint)}`
      );
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setMarketData(null);
        setMarketError(
          json.error || {
            code: "UPSTREAM_ERROR",
            message: "Unable to fetch CoinGecko market data.",
          }
        );
      } else {
        setMarketData(json.data);
      }
    } catch {
      setMarketData(null);
      setMarketError({
        code: "UPSTREAM_ERROR",
        message: "Failed to contact CoinGecko market route.",
      });
    } finally {
      setMarketLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchMarketIntel(selectedToken.coingeckoMint);
  }, [selectedToken.coingeckoMint, fetchMarketIntel]);

  // Debounced Jupiter Swap V2 quote fetch (Mainnet mode + non-USDC token only)
  const needsJupiterSwap =
    mode === "mainnet-beta" &&
    config.jupiterEnabled &&
    !selectedToken.directEscrowAsset;

  const fetchJupiterQuote = useCallback(async () => {
    if (!needsJupiterSwap) {
      setQuote(null);
      setQuoteError(null);
      return;
    }

    const parsed = parseTokenAmount(amountInput, selectedToken.decimals);
    if (!parsed || parsed <= BigInt(0)) {
      setQuote(null);
      setQuoteError(null);
      return;
    }

    setQuoteLoading(true);
    setQuoteError(null);
    try {
      const qs = new URLSearchParams({
        inputMint: selectedToken.mint,
        outputMint: config.usdcMint,
        amount: parsed.toString(),
        slippageBps: "50",
      });
      if (publicKey) {
        qs.set("taker", publicKey.toBase58());
      }

      const res = await fetch(`/api/jupiter/order?${qs.toString()}`);
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setQuote(null);
        setQuoteError(
          json.error?.message || "No executable Jupiter swap route available."
        );
      } else {
        setQuote(json.data);
      }
    } catch {
      setQuote(null);
      setQuoteError("Could not retrieve a Jupiter Swap V2 quote.");
    } finally {
      setQuoteLoading(false);
    }
  }, [
    needsJupiterSwap,
    amountInput,
    selectedToken,
    config.usdcMint,
    publicKey,
  ]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void fetchJupiterQuote();
    }, 450);
    return () => clearTimeout(timer);
  }, [fetchJupiterQuote]);

  const remainingUsdc = tab
    ? calculateRemaining(tab.targetAmount, tab.totalContributed)
    : BigInt(0);

  const selectedBalance = balances[selectedToken.mint] ?? BigInt(0);

  async function executeEscrowDeposit(
    depositUsdcAmount: bigint,
    swapSignature: string | null,
    inputTokenSummary: string | null
  ) {
    if (!publicKey || !tab) return;

    setStepStatus("Waiting for wallet approval for escrow deposit...");
    const programId = new PublicKey(config.programId);

    const { transaction } = buildContributeUsdcTransaction({
      programId,
      contributor: publicKey,
      tabPda: new PublicKey(tab.address),
      usdcMint: new PublicKey(tab.usdcMint),
      amount: depositUsdcAmount,
    });

    const depositSig = await signAndBroadcastTransaction({
      connection,
      transaction,
      feePayer: publicKey,
      signTransaction,
      sendTransaction,
      networkLabel: config.label,
      isTestNetwork: config.isTestNetwork,
      onStatus: setStepStatus,
    });

    const refreshedTab = (await fetchTabByAddress(connection, tab.address)) || {
      ...tab,
      totalContributed: tab.totalContributed + depositUsdcAmount,
    };

    setPendingDepositAfterSwap(null);
    setStepStatus(null);
    setSuccessData({
      updatedTab: refreshedTab,
      contributedUsdc: depositUsdcAmount,
      inputTokenSummary,
      depositSignature: depositSig,
      swapSignature,
    });
  }

  async function handleRetryDeposit() {
    if (!pendingDepositAfterSwap) return;
    setTxError(null);
    setBusy(true);
    try {
      await executeEscrowDeposit(
        pendingDepositAfterSwap.usdcAmount,
        pendingDepositAfterSwap.swapSignature,
        pendingDepositAfterSwap.inputSummary
      );
    } catch (err) {
      setTxError(humanizeTransactionError(err));
      setStepStatus(null);
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmContribution() {
    if (!tab || !publicKey || !connected) return;
    setTxError(null);

    if (!selectedToken.payableInCurrentMode) {
      setTxError(
        "Jupiter swaps are Mainnet-only. In Devnet Demo Mode, select Devnet Test USDC to test direct escrow contributions."
      );
      return;
    }

    const validation = validateContributionAmount(
      amountInput,
      selectedToken.decimals,
      remainingUsdc,
      selectedToken.directEscrowAsset
    );
    if (!validation.ok || !validation.amount) {
      setTxError(validation.error || "Invalid contribution amount.");
      return;
    }

    if (validation.amount > selectedBalance) {
      setTxError(
        `Insufficient ${selectedToken.symbol} balance in your connected wallet.`
      );
      return;
    }

    setBusy(true);

    try {
      // Path A: Direct USDC deposit (1 transaction)
      if (selectedToken.directEscrowAsset) {
        await executeEscrowDeposit(validation.amount, null, null);
        return;
      }

      // Path B: Mainnet 2-step Jupiter V2 Swap -> Escrow Deposit
      if (!signTransaction) {
        throw new Error(
          "Connected wallet does not support transaction signing for Jupiter swaps."
        );
      }

      setStepStatus("Requesting fresh Jupiter Swap V2 order...");
      const orderQs = new URLSearchParams({
        inputMint: selectedToken.mint,
        outputMint: config.usdcMint,
        amount: validation.amount.toString(),
        taker: publicKey.toBase58(),
        slippageBps: "50",
      });
      const orderRes = await fetch(`/api/jupiter/order?${orderQs.toString()}`);
      const orderJson = await orderRes.json();

      if (!orderRes.ok || !orderJson.ok || !orderJson.data?.transaction) {
        throw new Error(
          orderJson.error?.message ||
            "Jupiter could not assemble a swap transaction."
        );
      }

      const freshOrder: JupiterOrderResponse = orderJson.data;
      const estimatedOut = BigInt(freshOrder.outAmount);
      if (estimatedOut > remainingUsdc) {
        throw new Error(
          `Estimated swap output (${formatUsdc(
            estimatedOut
          )}) exceeds the remaining TAB target (${formatUsdc(
            remainingUsdc
          )}). Lower your input amount and try again.`
        );
      }

      const usdcMintKey = new PublicKey(tab.usdcMint);
      const usdcBefore = await fetchUsdcBalance(
        connection,
        publicKey,
        usdcMintKey
      );

      // Step 1: Sign unmodified Jupiter transaction
      setStepStatus("Waiting for wallet approval (Step 1 of 2: Swap to USDC)...");
      const rawTxBytes = Buffer.from(freshOrder.transaction!, "base64");
      const versionedTx = VersionedTransaction.deserialize(rawTxBytes);
      const signedTx = await signTransaction(versionedTx);
      const signedBase64 = Buffer.from(signedTx.serialize()).toString("base64");

      setStepStatus("Swapping your tokens to USDC...");
      const execRes = await fetch("/api/jupiter/execute", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          signedTransaction: signedBase64,
          requestId: freshOrder.requestId,
          lastValidBlockHeight: String(freshOrder.lastValidBlockHeight ?? ""),
        }),
      });
      const execJson = await execRes.json();
      if (!execRes.ok || !execJson.ok || !execJson.data?.signature) {
        throw new Error(
          execJson.error?.message || "Jupiter swap execution failed."
        );
      }

      const swapSignature: string = execJson.data.signature;
      await connection.confirmTransaction(swapSignature, "confirmed");

      // Measure actual received USDC on-chain
      const usdcAfter = await fetchUsdcBalance(
        connection,
        publicKey,
        usdcMintKey
      );
      const receivedDelta =
        usdcAfter > usdcBefore ? usdcAfter - usdcBefore : estimatedOut;
      const depositAmount =
        receivedDelta > remainingUsdc ? remainingUsdc : receivedDelta;

      if (depositAmount <= BigInt(0)) {
        throw new Error(
          "Swap confirmed, but no received USDC delta was detected. Check your wallet balance before depositing."
        );
      }

      const inputSummary = `${amountInput} ${selectedToken.symbol}`;

      // Save recovery payload BEFORE requesting Step 2 signature
      setPendingDepositAfterSwap({
        usdcAmount: depositAmount,
        swapSignature,
        inputSummary,
      });

      // Step 2: Deposit received USDC into TAB escrow
      await executeEscrowDeposit(depositAmount, swapSignature, inputSummary);
    } catch (err) {
      setTxError(humanizeTransactionError(err));
      setStepStatus(null);
    } finally {
      setBusy(false);
    }
  }

  function fillSplitByPeople(people: number) {
    if (!tab || people <= 0) return;

    if (selectedToken.directEscrowAsset) {
      const targetPortion = tab.targetAmount / BigInt(people);
      const bounded =
        targetPortion > remainingUsdc ? remainingUsdc : targetPortion;
      const capped =
        selectedBalance > BigInt(0) && bounded > selectedBalance
          ? selectedBalance
          : bounded;
      setAmountInput(
        formatTokenAmount(capped, USDC_DECIMALS, {
          maxFractionDigits: 2,
          useGrouping: false,
        })
      );
      return;
    }

    if (marketData?.priceUsd && marketData.priceUsd > 0) {
      const targetUsd = Number(tab.targetAmount) / 1_000_000 / people;
      const remUsd = Number(remainingUsdc) / 1_000_000;
      const shareUsd = Math.min(targetUsd, remUsd);
      const qty = shareUsd / marketData.priceUsd;
      setAmountInput(
        qty >= 100 ? qty.toFixed(2) : qty >= 1 ? qty.toFixed(4) : qty.toFixed(6)
      );
    }
  }

  function fillRemainingAmount() {
    if (!tab) return;
    if (selectedToken.directEscrowAsset) {
      const capped =
        selectedBalance > BigInt(0) && remainingUsdc > selectedBalance
          ? selectedBalance
          : remainingUsdc;
      setAmountInput(
        formatTokenAmount(capped, USDC_DECIMALS, {
          maxFractionDigits: 2,
          useGrouping: false,
        })
      );
      return;
    }

    if (marketData?.priceUsd && marketData.priceUsd > 0) {
      const remUsd = Number(remainingUsdc) / 1_000_000;
      const qty = remUsd / marketData.priceUsd;
      setAmountInput(
        qty >= 100 ? qty.toFixed(2) : qty >= 1 ? qty.toFixed(4) : qty.toFixed(6)
      );
    }
  }

  if (tabLoading) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-[#111827]/8" />
        <div className="h-96 animate-pulse rounded-2xl bg-white border border-[#111827]/8" />
      </div>
    );
  }

  if (tabError || !tab) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center space-y-4">
        <AlertCircle className="mx-auto h-8 w-8 text-red-600" />
        <h1 className="text-xl font-bold text-[#111827]">
          Unable to load TAB
        </h1>
        <p className="text-sm text-[#87919D]">{tabError}</p>
        <Link
          href="/dashboard"
          className="inline-flex rounded-xl bg-[#111827] px-5 py-2.5 text-sm font-semibold text-[#F7F8F4]"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  if (successData) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
        <ContributionSuccess
          tab={successData.updatedTab}
          contributedUsdc={successData.contributedUsdc}
          usdcSymbol={config.usdcSymbol}
          inputTokenSummary={successData.inputTokenSummary}
          depositSignature={successData.depositSignature}
          swapSignature={successData.swapSignature}
          mode={mode}
        />
      </div>
    );
  }

  const uiState = getTabUiState(tab);
  const estimatedQuoteOut = quote ? BigInt(quote.outAmount) : null;
  const minQuoteOut =
    quote && estimatedQuoteOut
      ? quote.otherAmountThreshold
        ? BigInt(quote.otherAmountThreshold)
        : computeMinOutput(estimatedQuoteOut, quote.slippageBps ?? 50)
      : null;
  const quoteExceedsRemaining =
    estimatedQuoteOut !== null && estimatedQuoteOut > remainingUsdc;

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
      <Link
        href={`/tabs/${tab.address}`}
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#87919D] hover:text-[#111827]"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to {tab.title}
      </Link>

      {/* TAB Summary Header */}
      <div className="rounded-2xl bg-[#111827] p-5 sm:p-6 text-[#F7F8F4] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#F7F8F4]/60">
            Contributing to
          </p>
          <h1 className="mt-0.5 text-xl font-bold tracking-tight">
            {tab.title}
          </h1>
        </div>
        <div className="sm:text-right">
          <p className="text-xs text-[#F7F8F4]/60">Remaining target</p>
          <p className="mt-0.5 text-2xl font-bold text-[#C7F36B]">
            {formatUsdc(remainingUsdc, {
              showSymbol: true,
              symbol: config.usdcSymbol,
            })}
          </p>
        </div>
      </div>

      {uiState !== "open" ? (
        <div className="rounded-2xl border border-[#111827]/12 bg-white p-8 text-center space-y-3">
          <p className="text-base font-semibold text-[#111827]">
            This TAB is no longer accepting contributions
          </p>
          <p className="text-sm text-[#87919D]">
            Return to the TAB page to view settlement or refund actions.
          </p>
          <Link
            href={`/tabs/${tab.address}`}
            className="inline-flex items-center gap-2 rounded-xl bg-[#111827] px-5 py-2.5 text-sm font-semibold text-[#F7F8F4]"
          >
            View TAB status
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left: Token Selector & Amount Form */}
          <div className="lg:col-span-7 space-y-6">
            {mode === "mainnet-beta" && (
              <div className="flex items-start gap-3 rounded-2xl border border-[#111827] bg-[#111827] p-4 text-xs text-[#F7F8F4]">
                <ShieldAlert className="h-4 w-4 shrink-0 text-[#C7F36B] mt-0.5" />
                <p className="leading-relaxed">
                  <strong className="text-[#C7F36B]">
                    Real-Funds Mainnet Warning:
                  </strong>{" "}
                  You are transacting on Solana Mainnet. Verify token amounts
                  and swap outputs before signing in your wallet.
                </p>
              </div>
            )}

            {/* Recovery card if Step 1 swap succeeded but Step 2 deposit failed */}
            {pendingDepositAfterSwap && (
              <div className="rounded-2xl border border-amber-300 bg-amber-50 p-5 space-y-3">
                <div className="flex items-start gap-2.5">
                  <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700 mt-0.5" />
                  <div className="space-y-1 text-xs">
                    <p className="text-sm font-semibold text-[#111827]">
                      Step 1 complete — your USDC is in your wallet
                    </p>
                    <p className="text-[#111827]/80 leading-relaxed">
                      Your swap from {pendingDepositAfterSwap.inputSummary} to{" "}
                      <strong>
                        {formatUsdc(pendingDepositAfterSwap.usdcAmount, {
                          showSymbol: true,
                          symbol: config.usdcSymbol,
                        })}
                      </strong>{" "}
                      succeeded, and the USDC remains safely in your wallet.
                      Complete Step 2 below to deposit it into the TAB escrow.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRetryDeposit}
                  disabled={busy}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#111827] px-5 py-3 text-sm font-semibold text-[#C7F36B] hover:bg-[#1F2937] disabled:opacity-60 cursor-pointer"
                >
                  {busy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <RefreshCw className="h-4 w-4" />
                  )}
                  <span>
                    Retry Escrow Deposit (
                    {formatUsdc(pendingDepositAfterSwap.usdcAmount)})
                  </span>
                </button>
              </div>
            )}

            <div className="rounded-2xl border border-[#111827]/10 bg-white p-6 space-y-6">
              {/* Step 1: Select Token */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-[#111827]">
                    1. Choose payment token
                  </label>
                  <span className="text-xs text-[#87919D]">
                    {mode === "devnet"
                      ? "Devnet test USDC direct"
                      : "Direct USDC or Jupiter V2 swap"}
                  </span>
                </div>

                <TokenSelector
                  tokens={allTokens}
                  selectedMint={selectedToken.mint}
                  balances={balances}
                  connected={connected}
                  networkMode={mode}
                  onSelect={(tok) => {
                    setSelectedToken(tok);
                    setTxError(null);
                  }}
                  onSelectCustomToken={(tok) => {
                    setCustomTokens((prev) =>
                      prev.some((t) => t.mint === tok.mint)
                        ? prev
                        : [...prev, tok]
                    );
                    setSelectedToken(tok);
                    setTxError(null);
                  }}
                />
              </div>

              {/* Devnet non-USDC educational notice */}
              {!selectedToken.payableInCurrentMode && (
                <div className="rounded-xl border border-[#111827]/12 bg-[#F7F8F4] p-4 text-xs text-[#111827] space-y-1.5">
                  <p className="font-semibold">
                    Live Mainnet market preview — Jupiter swaps require Mainnet
                    mode
                  </p>
                  <p className="text-[#87919D] leading-relaxed">
                    CoinGecko market intelligence for{" "}
                    <strong className="text-[#111827]">
                      {selectedToken.symbol}
                    </strong>{" "}
                    is shown on the right using live Solana Mainnet DEX data.
                    Jupiter Swap API V2 does not run on Devnet, so TAB never
                    simulates fake swaps. Select{" "}
                    <strong className="text-[#111827]">USDC (Test)</strong>{" "}
                    above to make a real Devnet escrow contribution.
                  </p>
                </div>
              )}

              {/* Step 2: Enter Amount */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between text-sm">
                  <label
                    htmlFor="contrib-amount"
                    className="font-semibold text-[#111827]"
                  >
                    2. Contribution amount ({selectedToken.symbol})
                  </label>
                  {connected && selectedToken.payableInCurrentMode && (
                    <span className="text-xs text-[#87919D]">
                      Balance:{" "}
                      <strong className="text-[#111827]">
                        {formatTokenAmount(
                          selectedBalance,
                          selectedToken.decimals,
                          { maxFractionDigits: 4, useGrouping: true }
                        )}{" "}
                        {selectedToken.symbol}
                      </strong>
                    </span>
                  )}
                </div>

                <div className="relative">
                  <input
                    id="contrib-amount"
                    type="text"
                    inputMode="decimal"
                    value={amountInput}
                    onChange={(e) => {
                      setAmountInput(e.target.value);
                      setTxError(null);
                    }}
                    placeholder="0.00"
                    className="w-full rounded-xl border border-[#111827]/15 bg-[#F7F8F4]/60 px-4 pr-28 py-3.5 text-lg font-semibold text-[#111827] placeholder:text-[#87919D] focus:border-[#111827] focus:bg-white focus:outline-none"
                  />
                  <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 rounded-lg bg-[#111827]/6 px-2.5 py-1 text-xs font-semibold text-[#111827]">
                    {selectedToken.symbol}
                  </span>
                </div>

                {(selectedToken.directEscrowAsset ||
                  (marketData?.priceUsd && marketData.priceUsd > 0)) && (
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-medium text-[#87919D]">
                      Smart split presets{" "}
                      {!selectedToken.directEscrowAsset &&
                        `(converted live via CoinGecko)`}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {[2, 3, 4, 5].map((people) => (
                        <button
                          key={people}
                          type="button"
                          onClick={() => fillSplitByPeople(people)}
                          className="rounded-lg border border-[#111827]/12 bg-[#F7F8F4] px-3 py-1 text-xs font-medium text-[#111827] hover:border-[#111827]/35 cursor-pointer"
                        >
                          ÷{people} split
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={fillRemainingAmount}
                        className="rounded-lg border border-[#111827]/20 bg-[#C7F36B]/35 px-3 py-1 text-xs font-semibold text-[#111827] hover:bg-[#C7F36B]/55 cursor-pointer"
                      >
                        Pay remaining ({formatUsdc(remainingUsdc)})
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Jupiter Quote Card (Mainnet non-USDC only) */}
              {needsJupiterSwap && (
                <div className="rounded-2xl border border-[#111827]/12 bg-[#F7F8F4] p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#111827]">
                      <ArrowRightLeft className="h-3.5 w-3.5" />
                      Jupiter Swap API V2 Quote
                    </span>
                    {quoteLoading && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#87919D]" />
                    )}
                  </div>

                  {quoteError && (
                    <p className="text-xs text-red-600">{quoteError}</p>
                  )}

                  {!quoteLoading && !quoteError && !quote && (
                    <p className="text-xs text-[#87919D]">
                      Enter an amount above to preview the live Jupiter route
                      and estimated USDC output.
                    </p>
                  )}

                  {quote && estimatedQuoteOut && (
                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-[#87919D]">
                          Estimated USDC received
                        </span>
                        <span className="text-sm font-bold text-[#111827]">
                          {formatUsdc(estimatedQuoteOut, { showSymbol: true })}
                        </span>
                      </div>
                      {minQuoteOut && (
                        <div className="flex items-center justify-between">
                          <span className="text-[#87919D]">
                            Minimum received (0.5% slippage)
                          </span>
                          <span className="font-medium text-[#111827]">
                            {formatUsdc(minQuoteOut, { showSymbol: true })}
                          </span>
                        </div>
                      )}
                      {quote.priceImpactPct !== undefined && (
                        <div className="flex items-center justify-between">
                          <span className="text-[#87919D]">Price impact</span>
                          <span className="font-medium text-[#111827]">
                            {Number(quote.priceImpactPct).toFixed(3)}%
                          </span>
                        </div>
                      )}
                      {quote.routePlan && quote.routePlan.length > 0 && (
                        <div className="flex items-center justify-between">
                          <span className="text-[#87919D]">Route</span>
                          <span className="font-medium text-[#111827]">
                            {quote.routePlan
                              .map((r) => r.swapInfo?.label || "DEX")
                              .join(" -> ")}
                          </span>
                        </div>
                      )}

                      {quoteExceedsRemaining && (
                        <p className="rounded-lg bg-amber-100 px-2.5 py-1.5 text-amber-950 font-medium">
                          Estimated USDC exceeds the remaining{" "}
                          {formatUsdc(remainingUsdc)} target. Lower your input
                          amount slightly.
                        </p>
                      )}
                    </div>
                  )}

                  <div className="border-t border-[#111827]/8 pt-2.5 text-[11px] text-[#87919D] leading-relaxed">
                    <strong className="text-[#111827]">Two-step flow:</strong>{" "}
                    Step 1 signs the Jupiter swap to USDC. Step 2 deposits the
                    received USDC into the TAB escrow vault.
                  </div>
                </div>
              )}

              {/* Direct Deposit Step Summary */}
              {selectedToken.directEscrowAsset && (
                <div className="flex items-start gap-2.5 rounded-xl bg-[#F7F8F4] p-3.5 text-xs text-[#87919D]">
                  <ShieldCheck className="h-4 w-4 shrink-0 text-[#111827] mt-0.5" />
                  <span>
                    <strong className="text-[#111827]">Single-step deposit:</strong>{" "}
                    Your {selectedToken.symbol} transfers directly into the TAB
                    escrow vault.
                  </span>
                </div>
              )}

              {stepStatus && !txError && (
                <div className="flex items-center gap-2.5 rounded-xl bg-[#111827] px-4 py-3 text-xs font-medium text-[#C7F36B]">
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                  <span>{stepStatus}</span>
                </div>
              )}

              {txError && (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
                  <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                  <span>{txError}</span>
                </div>
              )}

              {/* Action CTA */}
              {!connected ? (
                <WalletButton
                  variant="lime"
                  fullWidth
                  label="Connect wallet to contribute"
                />
              ) : (
                <button
                  type="button"
                  onClick={handleConfirmContribution}
                  disabled={
                    busy ||
                    !selectedToken.payableInCurrentMode ||
                    !amountInput.trim() ||
                    quoteExceedsRemaining ||
                    (needsJupiterSwap && !quote)
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#C7F36B] px-6 py-3.5 text-sm font-semibold text-[#111827] hover:bg-[#B8E855] disabled:opacity-50 disabled:cursor-not-allowed transition-colors cursor-pointer"
                >
                  {busy ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Processing...</span>
                    </>
                  ) : needsJupiterSwap ? (
                    <>
                      <span>Swap & Deposit into Escrow</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  ) : (
                    <>
                      <span>Confirm Escrow Deposit</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              )}
            </div>
          </div>

          {/* Right: Live CoinGecko Market & Liquidity Intelligence */}
          <div className="lg:col-span-5">
            <CoinGeckoIntelPanel
              token={selectedToken}
              networkMode={mode}
              marketData={marketData}
              loading={marketLoading}
              error={marketError}
              remainingUsdc={remainingUsdc}
              enteredTokenAmount={
                Number.isFinite(Number(amountInput)) && Number(amountInput) > 0
                  ? Number(amountInput)
                  : null
              }
              onApplyEstimatedAmount={(amt) => {
                setAmountInput(amt);
                setTxError(null);
              }}
              onRefresh={() => void fetchMarketIntel(selectedToken.coingeckoMint)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
