import { PublicKey } from "@solana/web3.js";
import { parseTokenAmount, USDC_DECIMALS } from "./amounts";

export const MAX_TAB_ID_LEN = 32;
export const MAX_TITLE_LEN = 64;
export const MAX_DESCRIPTION_LEN = 256;
export const MAX_U64 = BigInt("18446744073709551615");

export interface CreateTabInput {
  tabId: string;
  title: string;
  description: string;
  targetUsdc: string;
  recipient: string;
  deadlineUnix: number;
}

export interface ValidationResult<T> {
  ok: boolean;
  data?: T;
  errors: Record<string, string>;
}

export interface ValidatedCreateTab {
  tabId: string;
  title: string;
  description: string;
  targetAmount: bigint;
  recipient: PublicKey;
  deadline: number;
}

export function validateCreateTabInput(
  input: CreateTabInput,
  nowUnix: number = Math.floor(Date.now() / 1000)
): ValidationResult<ValidatedCreateTab> {
  const errors: Record<string, string> = {};

  const tabId = input.tabId.trim();
  const title = input.title.trim();
  const description = input.description.trim();
  const recipientStr = input.recipient.trim();

  if (!tabId || tabId.length > MAX_TAB_ID_LEN || !/^[a-zA-Z0-9_-]+$/.test(tabId)) {
    errors.tabId = `TAB ID must be 1–${MAX_TAB_ID_LEN} letters, numbers, hyphens, or underscores.`;
  }

  if (!title) {
    errors.title = "Enter a purchase title.";
  } else if (new TextEncoder().encode(title).length > MAX_TITLE_LEN) {
    errors.title = `Title must be at most ${MAX_TITLE_LEN} bytes.`;
  }

  if (new TextEncoder().encode(description).length > MAX_DESCRIPTION_LEN) {
    errors.description = `Description must be at most ${MAX_DESCRIPTION_LEN} bytes.`;
  }

  const targetAmount = parseTokenAmount(input.targetUsdc, USDC_DECIMALS);
  if (targetAmount === null || targetAmount <= BigInt(0)) {
    errors.targetUsdc = "Enter a valid USDC target greater than 0 (up to 6 decimals).";
  } else if (targetAmount > MAX_U64) {
    errors.targetUsdc = "Target amount exceeds maximum supported value.";
  }

  let recipientPubkey: PublicKey | null = null;
  try {
    recipientPubkey = new PublicKey(recipientStr);
    if (recipientPubkey.equals(PublicKey.default)) {
      errors.recipient = "Recipient cannot be the default zero address.";
    }
  } catch {
    errors.recipient = "Enter a valid Solana wallet address.";
  }

  if (!Number.isFinite(input.deadlineUnix) || input.deadlineUnix <= nowUnix + 60) {
    errors.deadline = "Deadline must be at least 1 minute in the future.";
  }

  if (Object.keys(errors).length > 0 || !targetAmount || !recipientPubkey) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    errors: {},
    data: {
      tabId,
      title,
      description,
      targetAmount,
      recipient: recipientPubkey,
      deadline: Math.floor(input.deadlineUnix),
    },
  };
}

export function validateContributionAmount(
  amountInput: string,
  decimals: number,
  remainingUsdc?: bigint,
  isDirectUsdc?: boolean
): { ok: boolean; amount?: bigint; error?: string } {
  const parsed = parseTokenAmount(amountInput, decimals);
  if (parsed === null || parsed <= BigInt(0)) {
    return { ok: false, error: "Enter a contribution amount greater than zero." };
  }
  if (parsed > MAX_U64) {
    return { ok: false, error: "Amount exceeds maximum supported limit." };
  }
  if (isDirectUsdc && remainingUsdc !== undefined && parsed > remainingUsdc) {
    return {
      ok: false,
      error: "Amount exceeds the remaining USDC needed for this TAB.",
    };
  }
  return { ok: true, amount: parsed };
}

/**
 * Translates raw Solana / Wallet Adapter / Anchor errors into clear user-facing copy.
 */
export function humanizeTransactionError(error: unknown): string {
  const raw =
    error instanceof Error
      ? error.message
      : typeof error === "string"
        ? error
        : "Unknown transaction error";

  const lower = raw.toLowerCase();

  if (
    lower.includes("user rejected") ||
    lower.includes("rejected the request") ||
    lower.includes("cancelled") ||
    lower.includes("canceled")
  ) {
    return "Transaction approval was declined in your wallet. No funds were moved.";
  }

  if (
    lower.includes("wallet not connected") ||
    lower.includes("walletdisconnectederror")
  ) {
    return "Your wallet is disconnected. Reconnect your wallet to continue.";
  }

  if (lower.includes("insufficient funds") || lower.includes("0x1")) {
    return "Insufficient token or SOL balance to complete this transaction.";
  }

  if (lower.includes("exceedsremainingtarget") || lower.includes("0x1779")) {
    return "Your contribution exceeds the remaining USDC target for this TAB.";
  }

  if (lower.includes("deadlinepassed") || lower.includes("0x1778")) {
    return "This TAB's deadline has already passed.";
  }

  if (lower.includes("tabnotopen") || lower.includes("0x1777")) {
    return "This TAB is already funded or closed.";
  }

  if (lower.includes("alreadyreleased") || lower.includes("0x177c")) {
    return "Funds have already been released to the recipient.";
  }

  if (lower.includes("alreadyrefunded") || lower.includes("0x1781")) {
    return "Your contribution has already been refunded.";
  }

  if (lower.includes("deadlinenotreached") || lower.includes("0x177f")) {
    return "Refunds unlock only after the TAB deadline expires.";
  }

  if (lower.includes("blockhash not found") || lower.includes("expired")) {
    return "Transaction expired before network confirmation. Please try again.";
  }

  if (
    lower.includes("program that does not exist") ||
    lower.includes("attempt to load a program")
  ) {
    return "The TAB escrow program is not deployed at the configured Program ID on this network. Check your .env.local configuration.";
  }

  if (lower.includes("unexpected error")) {
    return "Wallet returned an unexpected error. Ensure your wallet is unlocked, set to Solana Devnet (Settings → Developer Settings → Testnet Mode), and has Devnet SOL for fees.";
  }

  return raw.length > 220 ? `${raw.slice(0, 217)}...` : raw;
}
