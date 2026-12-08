import { SolanaNetworkMode } from "../config/networks";

export function getExplorerTxUrl(
  signature: string,
  mode: SolanaNetworkMode
): string {
  const cluster = mode === "devnet" ? "?cluster=devnet" : "";
  return `https://explorer.solana.com/tx/${signature}${cluster}`;
}

export function getExplorerAddressUrl(
  address: string,
  mode: SolanaNetworkMode
): string {
  const cluster = mode === "devnet" ? "?cluster=devnet" : "";
  return `https://explorer.solana.com/address/${address}${cluster}`;
}
