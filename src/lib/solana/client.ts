import { Connection, PublicKey } from "@solana/web3.js";
import {
  getAssociatedTokenAddressSync,
  TOKEN_PROGRAM_ID,
} from "@solana/spl-token";
import bs58 from "bs58";
import {
  ContributionAccountData,
  decodeContributionAccount,
  decodeTabAccount,
  DISCRIMINATORS,
  TabAccountData,
} from "./codec";
import { WRAPPED_SOL_MINT } from "../config/tokens";

const RPC_CACHE_TTL_MS = 12_000;
const tabsInFlight = new Map<string, Promise<TabAccountData[]>>();
const tabsCache = new Map<string, { data: TabAccountData[]; expiresAt: number }>();

export function formatRpcError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("429") || raw.toLowerCase().includes("too many requests")) {
    return "Solana's public Devnet RPC rate-limited this request (HTTP 429). Wait a few seconds and click Refresh, or configure a dedicated free Devnet RPC (e.g. Helius) in NEXT_PUBLIC_DEVNET_RPC_URL.";
  }
  return raw;
}

export async function fetchTabByAddress(
  connection: Connection,
  tabAddress: string
): Promise<TabAccountData | null> {
  let pubkey: PublicKey;
  try {
    pubkey = new PublicKey(tabAddress);
  } catch {
    return null;
  }

  const info = await connection.getAccountInfo(pubkey, "confirmed");
  if (!info || !info.data) return null;
  return decodeTabAccount(pubkey.toBase58(), info.data);
}

export async function fetchAllTabs(
  connection: Connection,
  programId: PublicKey,
  options?: { forceRefresh?: boolean }
): Promise<TabAccountData[]> {
  const cacheKey = `${connection.rpcEndpoint}:${programId.toBase58()}`;

  if (!options?.forceRefresh) {
    const cached = tabsCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.data;
    }
    const pending = tabsInFlight.get(cacheKey);
    if (pending) {
      return pending;
    }
  }

  const request = (async () => {
    try {
      const accounts = await connection.getProgramAccounts(programId, {
        commitment: "confirmed",
        filters: [
          {
            memcmp: {
              offset: 0,
              bytes: bs58.encode(DISCRIMINATORS.tabAccount),
            },
          },
        ],
      });

      const decoded: TabAccountData[] = [];
      for (const acc of accounts) {
        const parsed = decodeTabAccount(acc.pubkey.toBase58(), acc.account.data);
        if (parsed) {
          decoded.push(parsed);
        }
      }

      const sorted = decoded.sort((a, b) => b.createdAt - a.createdAt);
      tabsCache.set(cacheKey, {
        data: sorted,
        expiresAt: Date.now() + RPC_CACHE_TTL_MS,
      });
      return sorted;
    } catch (err) {
      throw new Error(formatRpcError(err));
    } finally {
      tabsInFlight.delete(cacheKey);
    }
  })();

  tabsInFlight.set(cacheKey, request);
  return request;
}

export async function fetchContributionsForTab(
  connection: Connection,
  programId: PublicKey,
  tabAddress: string
): Promise<ContributionAccountData[]> {
  let tabPubkey: PublicKey;
  try {
    tabPubkey = new PublicKey(tabAddress);
  } catch {
    return [];
  }

  const accounts = await connection.getProgramAccounts(programId, {
    commitment: "confirmed",
    filters: [
      {
        memcmp: {
          offset: 0,
          bytes: bs58.encode(DISCRIMINATORS.contributionAccount),
        },
      },
      {
        memcmp: {
          offset: 8,
          bytes: tabPubkey.toBase58(),
        },
      },
    ],
  });

  const decoded: ContributionAccountData[] = [];
  for (const acc of accounts) {
    const parsed = decodeContributionAccount(
      acc.pubkey.toBase58(),
      acc.account.data
    );
    if (parsed) {
      decoded.push(parsed);
    }
  }

  return decoded.sort((a, b) =>
    b.amount > a.amount ? 1 : b.amount < a.amount ? -1 : 0
  );
}

export async function fetchContributionsByWallet(
  connection: Connection,
  programId: PublicKey,
  walletAddress: string
): Promise<ContributionAccountData[]> {
  let walletPubkey: PublicKey;
  try {
    walletPubkey = new PublicKey(walletAddress);
  } catch {
    return [];
  }

  const accounts = await connection.getProgramAccounts(programId, {
    commitment: "confirmed",
    filters: [
      {
        memcmp: {
          offset: 0,
          bytes: bs58.encode(DISCRIMINATORS.contributionAccount),
        },
      },
      {
        memcmp: {
          offset: 8 + 32,
          bytes: walletPubkey.toBase58(),
        },
      },
    ],
  });

  const decoded: ContributionAccountData[] = [];
  for (const acc of accounts) {
    const parsed = decodeContributionAccount(
      acc.pubkey.toBase58(),
      acc.account.data
    );
    if (parsed) {
      decoded.push(parsed);
    }
  }

  return decoded;
}

export async function fetchUsdcBalance(
  connection: Connection,
  wallet: PublicKey,
  usdcMint: PublicKey
): Promise<bigint> {
  try {
    const ata = getAssociatedTokenAddressSync(usdcMint, wallet);
    const bal = await connection.getTokenAccountBalance(ata, "confirmed");
    return BigInt(bal.value.amount);
  } catch {
    return BigInt(0);
  }
}

/**
 * Reads native SOL balance (keyed by WRAPPED_SOL_MINT) + all SPL token balances for a wallet.
 */
export async function fetchWalletTokenBalances(
  connection: Connection,
  wallet: PublicKey
): Promise<Record<string, bigint>> {
  const balances: Record<string, bigint> = {};

  const [lamports, tokenAccounts] = await Promise.all([
    connection.getBalance(wallet, "confirmed"),
    connection.getParsedTokenAccountsByOwner(wallet, {
      programId: TOKEN_PROGRAM_ID,
    }),
  ]);

  balances[WRAPPED_SOL_MINT] = BigInt(lamports);

  for (const { account } of tokenAccounts.value) {
    const parsed = account.data?.parsed;
    const mint: string | undefined = parsed?.info?.mint;
    const amountStr: string | undefined = parsed?.info?.tokenAmount?.amount;
    if (mint && amountStr) {
      const current = balances[mint] ?? BigInt(0);
      balances[mint] = current + BigInt(amountStr);
    }
  }

  return balances;
}
