import { describe, expect, it } from "vitest";
import { Keypair, PublicKey } from "@solana/web3.js";
import {
  humanizeTransactionError,
  validateContributionAmount,
  validateCreateTabInput,
} from "@/lib/utils/validation";
import { USDC_DECIMALS } from "@/lib/utils/amounts";

describe("Validation & wallet error handling", () => {
  const validRecipient = Keypair.generate().publicKey.toBase58();
  const now = 1_750_000_000;

  it("accepts a valid Create TAB payload", () => {
    const res = validateCreateTabInput(
      {
        tabId: "lisbon-trip-01",
        title: "Lisbon Villa Weekend",
        description: "Group booking near Alfama",
        targetUsdc: "400.50",
        recipient: validRecipient,
        deadlineUnix: now + 3600,
      },
      now
    );

    expect(res.ok).toBe(true);
    expect(res.data?.targetAmount).toBe(BigInt(400_500_000));
    expect(res.data?.recipient.toBase58()).toBe(validRecipient);
  });

  it("rejects invalid target amount, past deadline, and invalid recipient", () => {
    const res = validateCreateTabInput(
      {
        tabId: "invalid tab id!",
        title: "   ",
        description: "x".repeat(300),
        targetUsdc: "0",
        recipient: PublicKey.default.toBase58(),
        deadlineUnix: now - 10,
      },
      now
    );

    expect(res.ok).toBe(false);
    expect(res.errors.tabId).toBeDefined();
    expect(res.errors.title).toBeDefined();
    expect(res.errors.description).toBeDefined();
    expect(res.errors.targetUsdc).toBeDefined();
    expect(res.errors.recipient).toBeDefined();
    expect(res.errors.deadline).toBeDefined();
  });

  it("enforces remaining USDC cap on direct contributions", () => {
    const remaining = BigInt(50_000_000);
    const over = validateContributionAmount("55", USDC_DECIMALS, remaining, true);
    expect(over.ok).toBe(false);

    const exact = validateContributionAmount("50", USDC_DECIMALS, remaining, true);
    expect(exact.ok).toBe(true);
    expect(exact.amount).toBe(remaining);
  });

  it("humanizes wallet disconnect, user rejection, and Anchor escrow errors", () => {
    expect(
      humanizeTransactionError(new Error("User rejected the request."))
    ).toContain("declined");
    expect(
      humanizeTransactionError(new Error("WalletDisconnectedError"))
    ).toContain("disconnected");
    expect(
      humanizeTransactionError(
        new Error("AnchorError: Error Code: ExceedsRemainingTarget")
      )
    ).toContain("exceeds the remaining USDC target");
    expect(
      humanizeTransactionError(
        new Error("AnchorError: Error Code: DeadlineNotReached")
      )
    ).toContain("deadline expires");
  });
});
