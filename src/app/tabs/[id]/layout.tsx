import type { Metadata } from "next";
import { Connection, PublicKey } from "@solana/web3.js";
import { getNetworkConfig } from "@/lib/config/networks";
import { fetchTabByAddress } from "@/lib/solana/client";
import { calculateProgressPercent, formatUsdc } from "@/lib/utils/amounts";

const METADATA_TTL_MS = 30_000;
const METADATA_RPC_TIMEOUT_MS = 1_200;

const metadataCache = new Map<
  string,
  { value: Metadata; expiresAt: number }
>();

const FALLBACK_METADATA: Metadata = {
  title: "TAB · Solana Group Checkout",
  description:
    "One purchase. Many wallets. Zero coordination. Non-custodial Solana group escrow.",
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;

  const cached = metadataCache.get(id);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.value;
  }

  try {
    new PublicKey(id);
    const net = getNetworkConfig("devnet");
    const connection = new Connection(net.rpcUrl, "confirmed");

    const tab = await Promise.race([
      fetchTabByAddress(connection, id),
      new Promise<null>((resolve) =>
        setTimeout(() => resolve(null), METADATA_RPC_TIMEOUT_MS)
      ),
    ]);

    if (tab) {
      const pct = Math.round(
        calculateProgressPercent(tab.totalContributed, tab.targetAmount)
      );
      const title = `${tab.title} · TAB`;
      const description = `${formatUsdc(tab.totalContributed)} of ${formatUsdc(
        tab.targetAmount
      )} USDC funded (${pct}%). Pay your share from any Solana wallet.`;

      const meta: Metadata = {
        title,
        description,
        openGraph: {
          title,
          description,
          type: "website",
        },
        twitter: {
          card: "summary_large_image",
          title,
          description,
        },
      };

      metadataCache.set(id, {
        value: meta,
        expiresAt: Date.now() + METADATA_TTL_MS,
      });
      return meta;
    }
  } catch {
    // Fall back cleanly without delaying page render
  }

  return FALLBACK_METADATA;
}

export default function TabDetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
