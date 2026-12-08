import {
  PublicKey,
  SystemProgram,
  SYSVAR_RENT_PUBKEY,
  Transaction,
  TransactionInstruction,
} from "@solana/web3.js";
import {
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddressSync,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import {
  deriveContributionPda,
  deriveTabPda,
  deriveVaultPda,
} from "./pda";
import {
  encodeContributeUsdcData,
  encodeCreateTabData,
  encodeRefundContributionData,
  encodeReleaseFundsData,
} from "./codec";

export function buildCreateTabTransaction(params: {
  programId: PublicKey;
  creator: PublicKey;
  usdcMint: PublicKey;
  tabId: string;
  title: string;
  description: string;
  targetAmount: bigint;
  deadline: number;
  recipient: PublicKey;
}): { transaction: Transaction; tabPda: PublicKey; vaultPda: PublicKey } {
  const [tabPda] = deriveTabPda(params.creator, params.tabId, params.programId);
  const [vaultPda] = deriveVaultPda(tabPda, params.programId);

  const ix = new TransactionInstruction({
    programId: params.programId,
    keys: [
      { pubkey: params.creator, isSigner: true, isWritable: true },
      { pubkey: params.usdcMint, isSigner: false, isWritable: false },
      { pubkey: tabPda, isSigner: false, isWritable: true },
      { pubkey: vaultPda, isSigner: false, isWritable: true },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
      { pubkey: SYSVAR_RENT_PUBKEY, isSigner: false, isWritable: false },
    ],
    data: encodeCreateTabData({
      tabId: params.tabId,
      title: params.title,
      description: params.description,
      targetAmount: params.targetAmount,
      deadline: params.deadline,
      recipient: params.recipient,
    }),
  });

  const transaction = new Transaction().add(ix);
  return { transaction, tabPda, vaultPda };
}

export function buildContributeUsdcTransaction(params: {
  programId: PublicKey;
  contributor: PublicKey;
  tabPda: PublicKey;
  usdcMint: PublicKey;
  amount: bigint;
}): {
  transaction: Transaction;
  vaultPda: PublicKey;
  contributionPda: PublicKey;
} {
  const [vaultPda] = deriveVaultPda(params.tabPda, params.programId);
  const [contributionPda] = deriveContributionPda(
    params.tabPda,
    params.contributor,
    params.programId
  );
  const contributorTokenAccount = getAssociatedTokenAddressSync(
    params.usdcMint,
    params.contributor
  );

  const ix = new TransactionInstruction({
    programId: params.programId,
    keys: [
      { pubkey: params.contributor, isSigner: true, isWritable: true },
      { pubkey: params.tabPda, isSigner: false, isWritable: true },
      { pubkey: params.usdcMint, isSigner: false, isWritable: false },
      { pubkey: vaultPda, isSigner: false, isWritable: true },
      { pubkey: contributorTokenAccount, isSigner: false, isWritable: true },
      { pubkey: contributionPda, isSigner: false, isWritable: true },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
      { pubkey: SystemProgram.programId, isSigner: false, isWritable: false },
    ],
    data: encodeContributeUsdcData(params.amount),
  });

  const transaction = new Transaction().add(ix);
  return { transaction, vaultPda, contributionPda };
}

export function buildReleaseFundsTransaction(params: {
  programId: PublicKey;
  caller: PublicKey;
  tabPda: PublicKey;
  recipient: PublicKey;
  usdcMint: PublicKey;
}): { transaction: Transaction; recipientTokenAccount: PublicKey } {
  const [vaultPda] = deriveVaultPda(params.tabPda, params.programId);
  const recipientTokenAccount = getAssociatedTokenAddressSync(
    params.usdcMint,
    params.recipient
  );

  // Ensure recipient has a USDC ATA so permissionless settlement succeeds cleanly
  const createAtaIx = createAssociatedTokenAccountIdempotentInstruction(
    params.caller,
    recipientTokenAccount,
    params.recipient,
    params.usdcMint
  );

  const releaseIx = new TransactionInstruction({
    programId: params.programId,
    keys: [
      { pubkey: params.caller, isSigner: true, isWritable: true },
      { pubkey: params.tabPda, isSigner: false, isWritable: true },
      { pubkey: params.usdcMint, isSigner: false, isWritable: false },
      { pubkey: vaultPda, isSigner: false, isWritable: true },
      { pubkey: recipientTokenAccount, isSigner: false, isWritable: true },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    ],
    data: encodeReleaseFundsData(),
  });

  const transaction = new Transaction().add(createAtaIx, releaseIx);
  return { transaction, recipientTokenAccount };
}

export function buildRefundContributionTransaction(params: {
  programId: PublicKey;
  contributor: PublicKey;
  tabPda: PublicKey;
  usdcMint: PublicKey;
}): { transaction: Transaction; contributionPda: PublicKey } {
  const [vaultPda] = deriveVaultPda(params.tabPda, params.programId);
  const [contributionPda] = deriveContributionPda(
    params.tabPda,
    params.contributor,
    params.programId
  );
  const contributorTokenAccount = getAssociatedTokenAddressSync(
    params.usdcMint,
    params.contributor
  );

  // Idempotent ATA creation in case the contributor closed their ATA after depositing
  const createAtaIx = createAssociatedTokenAccountIdempotentInstruction(
    params.contributor,
    contributorTokenAccount,
    params.contributor,
    params.usdcMint
  );

  const refundIx = new TransactionInstruction({
    programId: params.programId,
    keys: [
      { pubkey: params.contributor, isSigner: true, isWritable: true },
      { pubkey: params.tabPda, isSigner: false, isWritable: false },
      { pubkey: params.usdcMint, isSigner: false, isWritable: false },
      { pubkey: vaultPda, isSigner: false, isWritable: true },
      { pubkey: contributionPda, isSigner: false, isWritable: true },
      { pubkey: contributorTokenAccount, isSigner: false, isWritable: true },
      { pubkey: TOKEN_PROGRAM_ID, isSigner: false, isWritable: false },
    ],
    data: encodeRefundContributionData(),
  });

  const transaction = new Transaction().add(createAtaIx, refundIx);
  return { transaction, contributionPda };
}
