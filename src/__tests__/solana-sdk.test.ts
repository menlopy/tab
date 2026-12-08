import crypto from "crypto";
import { describe, expect, it } from "vitest";
import { Keypair, PublicKey } from "@solana/web3.js";
import {
  decodeContributionAccount,
  decodeTabAccount,
  DISCRIMINATORS,
  encodeContributeUsdcData,
  encodeCreateTabData,
  getTabUiState,
  TabAccountData,
} from "@/lib/solana/codec";
import {
  deriveContributionPda,
  deriveTabPda,
  deriveVaultPda,
} from "@/lib/solana/pda";
import {
  buildContributeUsdcTransaction,
  buildCreateTabTransaction,
  buildRefundContributionTransaction,
  buildReleaseFundsTransaction,
} from "@/lib/solana/instructions";
import { DEFAULT_DEVNET_PROGRAM_ID } from "@/lib/config/networks";

function sha256Disc(label: string): number[] {
  return Array.from(
    crypto.createHash("sha256").update(label).digest().subarray(0, 8)
  );
}

describe("Solana Anchor SDK codec, PDAs, and state machine", () => {
  const programId = new PublicKey(DEFAULT_DEVNET_PROGRAM_ID);

  it("matches exact Anchor 8-byte instruction and account discriminators", () => {
    expect(Array.from(DISCRIMINATORS.createTab)).toEqual(
      sha256Disc("global:create_tab")
    );
    expect(Array.from(DISCRIMINATORS.contributeUsdc)).toEqual(
      sha256Disc("global:contribute_usdc")
    );
    expect(Array.from(DISCRIMINATORS.releaseFunds)).toEqual(
      sha256Disc("global:release_funds")
    );
    expect(Array.from(DISCRIMINATORS.refundContribution)).toEqual(
      sha256Disc("global:refund_contribution")
    );
    expect(Array.from(DISCRIMINATORS.tabAccount)).toEqual(
      sha256Disc("account:Tab")
    );
    expect(Array.from(DISCRIMINATORS.contributionAccount)).toEqual(
      sha256Disc("account:Contribution")
    );
  });

  it("derives deterministic PDAs for Tab, Vault, and Contribution", () => {
    const creator = Keypair.generate().publicKey;
    const contributor = Keypair.generate().publicKey;

    const [tab1, bump1] = deriveTabPda(creator, "dinner-01", programId);
    const [tab2, bump2] = deriveTabPda(creator, "dinner-01", programId);
    expect(tab1.toBase58()).toBe(tab2.toBase58());
    expect(bump1).toBe(bump2);

    const [vault1] = deriveVaultPda(tab1, programId);
    const [contrib1] = deriveContributionPda(tab1, contributor, programId);
    expect(vault1.toBase58()).not.toBe(tab1.toBase58());
    expect(contrib1.toBase58()).not.toBe(vault1.toBase58());
  });

  it("encodes instructions and decodes Anchor Tab & Contribution accounts", () => {
    const creator = Keypair.generate().publicKey;
    const recipient = Keypair.generate().publicKey;
    const usdcMint = Keypair.generate().publicKey;
    const contributor = Keypair.generate().publicKey;

    const createData = encodeCreateTabData({
      tabId: "trip-1",
      title: "Surf Trip",
      description: "Board rental",
      targetAmount: BigInt(150_000_000),
      deadline: 1_800_000_000,
      recipient,
    });
    expect(createData.subarray(0, 8)).toEqual(
      Buffer.from(DISCRIMINATORS.createTab)
    );

    const contribIxData = encodeContributeUsdcData(BigInt(25_000_000));
    expect(contribIxData.length).toBe(16);
    expect(contribIxData.readBigUInt64LE(8)).toBe(BigInt(25_000_000));

    // Build mock Anchor-serialized Tab buffer and verify decoder
    const strBuf = (s: string) => {
      const utf8 = Buffer.from(s, "utf8");
      const len = Buffer.alloc(4);
      len.writeUInt32LE(utf8.length, 0);
      return Buffer.concat([len, utf8]);
    };
    const u64Buf = (v: bigint) => {
      const b = Buffer.alloc(8);
      b.writeBigUInt64LE(v, 0);
      return b;
    };
    const i64Buf = (v: bigint) => {
      const b = Buffer.alloc(8);
      b.writeBigInt64LE(v, 0);
      return b;
    };

    const rawTab = Buffer.concat([
      Buffer.from(DISCRIMINATORS.tabAccount),
      strBuf("trip-1"),
      creator.toBuffer(),
      recipient.toBuffer(),
      strBuf("Surf Trip"),
      strBuf("Board rental"),
      u64Buf(BigInt(150_000_000)),
      u64Buf(BigInt(50_000_000)),
      i64Buf(BigInt(1_800_000_000)),
      usdcMint.toBuffer(),
      Buffer.from([0]), // Open
      i64Buf(BigInt(1_790_000_000)),
      Buffer.from([254, 253]),
    ]);

    const decodedTab = decodeTabAccount("mockTabAddr", rawTab);
    expect(decodedTab).not.toBeNull();
    expect(decodedTab?.title).toBe("Surf Trip");
    expect(decodedTab?.targetAmount).toBe(BigInt(150_000_000));
    expect(decodedTab?.totalContributed).toBe(BigInt(50_000_000));
    expect(decodedTab?.status).toBe("open");

    const [tabPda] = deriveTabPda(creator, "trip-1", programId);
    const rawContrib = Buffer.concat([
      Buffer.from(DISCRIMINATORS.contributionAccount),
      tabPda.toBuffer(),
      contributor.toBuffer(),
      u64Buf(BigInt(50_000_000)),
      Buffer.from([0, 251]),
    ]);
    const decodedContrib = decodeContributionAccount("mockContrib", rawContrib);
    expect(decodedContrib?.amount).toBe(BigInt(50_000_000));
    expect(decodedContrib?.refunded).toBe(false);

    // Ensure transaction builders assemble valid instructions
    const tx1 = buildCreateTabTransaction({
      programId,
      creator,
      usdcMint,
      tabId: "trip-1",
      title: "Surf Trip",
      description: "Board rental",
      targetAmount: BigInt(150_000_000),
      deadline: 1_800_000_000,
      recipient,
    });
    expect(tx1.transaction.instructions.length).toBe(1);

    const tx2 = buildContributeUsdcTransaction({
      programId,
      contributor,
      tabPda: tx1.tabPda,
      usdcMint,
      amount: BigInt(25_000_000),
    });
    expect(tx2.transaction.instructions.length).toBe(1);

    const tx3 = buildReleaseFundsTransaction({
      programId,
      caller: contributor,
      tabPda: tx1.tabPda,
      recipient,
      usdcMint,
    });
    expect(tx3.transaction.instructions.length).toBe(2); // ATA idempotent + release

    const tx4 = buildRefundContributionTransaction({
      programId,
      contributor,
      tabPda: tx1.tabPda,
      usdcMint,
    });
    expect(tx4.transaction.instructions.length).toBe(2); // ATA idempotent + refund
  });

  it("derives accurate UI escrow lifecycle states", () => {
    const base: TabAccountData = {
      address: "addr",
      tabId: "t1",
      creator: "c",
      recipient: "r",
      title: "Test",
      description: "",
      targetAmount: BigInt(100_000_000),
      totalContributed: BigInt(40_000_000),
      deadline: 1_000,
      usdcMint: "m",
      status: "open",
      createdAt: 500,
      bump: 255,
      vaultBump: 254,
    };

    expect(getTabUiState(base, 900)).toBe("open");
    expect(getTabUiState(base, 1_100)).toBe("expired_refundable");
    expect(getTabUiState({ ...base, totalContributed: BigInt(0) }, 1_100)).toBe(
      "expired_no_funds"
    );
    expect(
      getTabUiState(
        { ...base, totalContributed: BigInt(100_000_000), status: "funded" },
        900
      )
    ).toBe("funded_ready");
    expect(
      getTabUiState(
        { ...base, totalContributed: BigInt(100_000_000), status: "released" },
        1_100
      )
    ).toBe("completed");
  });
});
