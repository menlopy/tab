import {
  CANONICAL_MAINNET_USDC_MINT,
  DEFAULT_DEVNET_USDC_MINT,
  SolanaNetworkMode,
} from "./networks";

export interface SupportedToken {
  /** On-chain SPL mint address (or wrapped SOL mint for native SOL swaps) */
  mint: string;
  /** Canonical Mainnet mint used when querying CoinGecko Onchain API */
  coingeckoMint: string;
  symbol: string;
  name: string;
  decimals: number;
  isNativeSol?: boolean;
  isUsdc?: boolean;
  isTestAsset: boolean;
  /** True if directly accepted by the TAB escrow without a Jupiter swap */
  directEscrowAsset: boolean;
  /** True if executable as a payment token in the active network mode */
  payableInCurrentMode: boolean;
  accentColor: string;
  category: "Stablecoin" | "Native" | "Ecosystem" | "Liquid Staking" | "Long-Tail";
  imageUrl?: string | null;
  isCustom?: boolean;
}

export const WRAPPED_SOL_MINT = "So11111111111111111111111111111111111111112";

export const MAINNET_SUPPORTED_TOKENS: SupportedToken[] = [
  {
    mint: CANONICAL_MAINNET_USDC_MINT,
    coingeckoMint: CANONICAL_MAINNET_USDC_MINT,
    symbol: "USDC",
    name: "USD Coin",
    decimals: 6,
    isUsdc: true,
    isTestAsset: false,
    directEscrowAsset: true,
    payableInCurrentMode: true,
    accentColor: "#2775CA",
    category: "Stablecoin",
  },
  {
    mint: WRAPPED_SOL_MINT,
    coingeckoMint: WRAPPED_SOL_MINT,
    symbol: "SOL",
    name: "Solana",
    decimals: 9,
    isNativeSol: true,
    isTestAsset: false,
    directEscrowAsset: false,
    payableInCurrentMode: true,
    accentColor: "#111827",
    category: "Native",
  },
  {
    mint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    coingeckoMint: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN",
    symbol: "JUP",
    name: "Jupiter",
    decimals: 6,
    isTestAsset: false,
    directEscrowAsset: false,
    payableInCurrentMode: true,
    accentColor: "#22C55E",
    category: "Ecosystem",
  },
  {
    mint: "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn",
    coingeckoMint: "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn",
    symbol: "JitoSOL",
    name: "Jito Staked SOL",
    decimals: 9,
    isTestAsset: false,
    directEscrowAsset: false,
    payableInCurrentMode: true,
    accentColor: "#0F766E",
    category: "Liquid Staking",
  },
  {
    mint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    coingeckoMint: "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263",
    symbol: "BONK",
    name: "Bonk",
    decimals: 5,
    isTestAsset: false,
    directEscrowAsset: false,
    payableInCurrentMode: true,
    accentColor: "#D97706",
    category: "Ecosystem",
  },
  {
    mint: "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3",
    coingeckoMint: "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3",
    symbol: "PYTH",
    name: "Pyth Network",
    decimals: 6,
    isTestAsset: false,
    directEscrowAsset: false,
    payableInCurrentMode: true,
    accentColor: "#4F46E5",
    category: "Ecosystem",
  },
  {
    mint: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
    coingeckoMint: "4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R",
    symbol: "RAY",
    name: "Raydium",
    decimals: 6,
    isTestAsset: false,
    directEscrowAsset: false,
    payableInCurrentMode: true,
    accentColor: "#0284C7",
    category: "Ecosystem",
  },
];

export function getSupportedTokensForNetwork(
  mode: SolanaNetworkMode,
  configuredUsdcMint?: string
): SupportedToken[] {
  if (mode === "mainnet-beta") {
    const usdcMint = configuredUsdcMint || CANONICAL_MAINNET_USDC_MINT;
    return MAINNET_SUPPORTED_TOKENS.map((t) =>
      t.isUsdc ? { ...t, mint: usdcMint } : t
    );
  }

  // Devnet mode: direct test USDC is payable into escrow.
  // Mainnet tokens are included strictly for live CoinGecko market intelligence preview
  // and clearly marked as non-executable on Devnet (Jupiter swaps are Mainnet-only).
  const devnetUsdcMint = configuredUsdcMint || DEFAULT_DEVNET_USDC_MINT;

  const devnetUsdc: SupportedToken = {
    mint: devnetUsdcMint,
    coingeckoMint: CANONICAL_MAINNET_USDC_MINT,
    symbol: "USDC (Test)",
    name: "Devnet Test USDC",
    decimals: 6,
    isUsdc: true,
    isTestAsset: true,
    directEscrowAsset: true,
    payableInCurrentMode: true,
    accentColor: "#2775CA",
    category: "Stablecoin",
  };

  const mainnetReferenceTokens: SupportedToken[] = MAINNET_SUPPORTED_TOKENS.filter(
    (t) => !t.isUsdc
  ).map((t) => ({
    ...t,
    isTestAsset: false,
    directEscrowAsset: false,
    payableInCurrentMode: false,
  }));

  return [devnetUsdc, ...mainnetReferenceTokens];
}

export function findTokenByMint(
  mint: string,
  mode: SolanaNetworkMode,
  configuredUsdcMint?: string
): SupportedToken | undefined {
  const list = getSupportedTokensForNetwork(mode, configuredUsdcMint);
  return list.find((t) => t.mint === mint || t.coingeckoMint === mint);
}
