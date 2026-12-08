import { PublicKey } from "@solana/web3.js";

export const TAB_SEED = new TextEncoder().encode("tab");
export const VAULT_SEED = new TextEncoder().encode("vault");
export const CONTRIBUTION_SEED = new TextEncoder().encode("contribution");

export function deriveTabPda(
  creator: PublicKey,
  tabId: string,
  programId: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [TAB_SEED, creator.toBytes(), new TextEncoder().encode(tabId)],
    programId
  );
}

export function deriveVaultPda(
  tabPda: PublicKey,
  programId: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [VAULT_SEED, tabPda.toBytes()],
    programId
  );
}

export function deriveContributionPda(
  tabPda: PublicKey,
  contributor: PublicKey,
  programId: PublicKey
): [PublicKey, number] {
  return PublicKey.findProgramAddressSync(
    [CONTRIBUTION_SEED, tabPda.toBytes(), contributor.toBytes()],
    programId
  );
}
