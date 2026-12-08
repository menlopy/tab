import { PublicKey } from "@solana/web3.js";

export type SolanaNetworkMode = "devnet" | "mainnet-beta";

export interface NetworkConfig {
  mode: SolanaNetworkMode;
  label: string;
  shortLabel: string;
  rpcUrl: string;
  programId: string;
  usdcMint: string;
  usdcSymbol: string;
  usdcName: string;
  isTestNetwork: boolean;
  jupiterEnabled: boolean;
  explorerClusterParam: string;
  isConfigured: boolean;
}

export const DEFAULT_DEVNET_PROGRAM_ID =
  "6ftxoy9LqCNQrmEbr7YbPYMEu1t5446ey23djLwLvKNW";

export const DEFAULT_DEVNET_USDC_MINT =
  "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";

export const CANONICAL_MAINNET_USDC_MINT =
  "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v";

export function isValidPublicKeyString(value: string | undefined | null): boolean {
  if (!value || typeof value !== "string") return false;
  try {
    new PublicKey(value.trim());
    return true;
  } catch {
    return false;
  }
}

export function isMainnetOptInEnabled(): boolean {
  const flagEnabled = process.env.NEXT_PUBLIC_ENABLE_MAINNET === "true";
  const programId = process.env.NEXT_PUBLIC_MAINNET_PROGRAM_ID?.trim();
  return flagEnabled && isValidPublicKeyString(programId);
}

export function getNetworkConfig(mode: SolanaNetworkMode): NetworkConfig {
  if (mode === "mainnet-beta") {
    const programId = process.env.NEXT_PUBLIC_MAINNET_PROGRAM_ID?.trim() || "";
    const usdcMint =
      process.env.NEXT_PUBLIC_MAINNET_USDC_MINT?.trim() ||
      CANONICAL_MAINNET_USDC_MINT;
    const configured =
      isMainnetOptInEnabled() &&
      isValidPublicKeyString(programId) &&
      isValidPublicKeyString(usdcMint);

    return {
      mode: "mainnet-beta",
      label: "Solana Mainnet",
      shortLabel: "Mainnet",
      rpcUrl:
        process.env.NEXT_PUBLIC_MAINNET_RPC_URL?.trim() ||
        "https://api.mainnet-beta.solana.com",
      programId,
      usdcMint,
      usdcSymbol: "USDC",
      usdcName: "USD Coin",
      isTestNetwork: false,
      jupiterEnabled: configured,
      explorerClusterParam: "",
      isConfigured: configured,
    };
  }

  const programId =
    process.env.NEXT_PUBLIC_DEVNET_PROGRAM_ID?.trim() ||
    DEFAULT_DEVNET_PROGRAM_ID;
  const usdcMint =
    process.env.NEXT_PUBLIC_DEVNET_USDC_MINT?.trim() ||
    DEFAULT_DEVNET_USDC_MINT;

  return {
    mode: "devnet",
    label: "Solana Devnet (Demo)",
    shortLabel: "Devnet",
    rpcUrl:
      process.env.NEXT_PUBLIC_DEVNET_RPC_URL?.trim() ||
      "https://api.devnet.solana.com",
    programId,
    usdcMint,
    usdcSymbol: "USDC (Test)",
    usdcName: "Devnet Test USDC",
    isTestNetwork: true,
    jupiterEnabled: false,
    explorerClusterParam: "?cluster=devnet",
    isConfigured:
      isValidPublicKeyString(programId) && isValidPublicKeyString(usdcMint),
  };
}
