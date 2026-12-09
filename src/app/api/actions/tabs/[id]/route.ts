import { NextRequest, NextResponse } from "next/server";
import { Connection, PublicKey } from "@solana/web3.js";
import { getNetworkConfig } from "@/lib/config/networks";
import { fetchTabByAddress } from "@/lib/solana/client";
import { getTabUiState } from "@/lib/solana/codec";
import { buildContributeUsdcTransaction } from "@/lib/solana/instructions";
import {
  calculateProgressPercent,
  calculateRemaining,
  formatTokenAmount,
  formatUsdc,
  parseTokenAmount,
  USDC_DECIMALS,
} from "@/lib/utils/amounts";

export const dynamic = "force-dynamic";

// CAIP-2 chain ID for Solana Devnet
const SOLANA_DEVNET_CAIP2 = "solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1";

const ACTIONS_CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids",
  "X-Action-Version": "2.1.3",
  "X-Blockchain-Ids": SOLANA_DEVNET_CAIP2,
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: ACTIONS_CORS_HEADERS });
}

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const origin = request.nextUrl.origin;

  try {
    new PublicKey(id);
  } catch {
    return NextResponse.json(
      { message: "Invalid TAB escrow address." },
      { status: 400, headers: ACTIONS_CORS_HEADERS }
    );
  }

  const net = getNetworkConfig("devnet");
  const connection = new Connection(net.rpcUrl, "confirmed");
  const tab = await fetchTabByAddress(connection, id);

  if (!tab) {
    return NextResponse.json(
      { message: "TAB escrow account not found on Solana Devnet." },
      { status: 404, headers: ACTIONS_CORS_HEADERS }
    );
  }

  const uiState = getTabUiState(tab);
  const remaining = calculateRemaining(tab.targetAmount, tab.totalContributed);
  const pct = Math.round(
    calculateProgressPercent(tab.totalContributed, tab.targetAmount)
  );

  const quarter = remaining / BigInt(4);
  const half = remaining / BigInt(2);

  const toAmountParam = (units: bigint) =>
    formatTokenAmount(units, USDC_DECIMALS, {
      maxFractionDigits: 2,
      useGrouping: false,
    });

  const baseHref = `/api/actions/tabs/${id}`;
  const actions: Array<{
    type: "transaction";
    label: string;
    href: string;
    parameters?: Array<{
      name: string;
      label: string;
      required?: boolean;
      type?: string;
    }>;
  }> = [];

  if (uiState === "open" && remaining > BigInt(0)) {
    if (quarter > BigInt(0)) {
      const qStr = toAmountParam(quarter);
      actions.push({
        type: "transaction",
        label: `Pay 25% ($${qStr})`,
        href: `${baseHref}?amount=${encodeURIComponent(qStr)}`,
      });
    }
    if (half > BigInt(0) && half !== quarter) {
      const hStr = toAmountParam(half);
      actions.push({
        type: "transaction",
        label: `Pay 50% ($${hStr})`,
        href: `${baseHref}?amount=${encodeURIComponent(hStr)}`,
      });
    }
    const remStr = toAmountParam(remaining);
    actions.push({
      type: "transaction",
      label: `Fill Remaining ($${remStr})`,
      href: `${baseHref}?amount=${encodeURIComponent(remStr)}`,
    });
    actions.push({
      type: "transaction",
      label: "Contribute",
      href: `${baseHref}?amount={amount}`,
      parameters: [
        {
          name: "amount",
          label: `Custom USDC amount (max ${remStr})`,
          required: true,
          type: "number",
        },
      ],
    });
  }

  const statusSummary =
    uiState === "completed"
      ? "Completed — funds released to recipient."
      : uiState === "funded_ready"
        ? "100% funded — ready for permissionless release."
        : uiState === "open"
          ? `${formatUsdc(tab.totalContributed)} / ${formatUsdc(tab.targetAmount)} USDC (${pct}% funded) · ${formatUsdc(remaining)} remaining.`
          : "Deadline expired — contributors can claim full refunds on TAB.";

  return NextResponse.json(
    {
      type: "action",
      icon: `${origin}/tabs/${id}/opengraph-image`,
      title: `${tab.title} · TAB`,
      description: `${statusSummary} Non-custodial Solana escrow — one purchase, many wallets.`,
      label: uiState === "open" ? "Contribute USDC" : "TAB Closed",
      disabled: uiState !== "open",
      links: {
        actions,
      },
    },
    { status: 200, headers: ACTIONS_CORS_HEADERS }
  );
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;

  let tabPda: PublicKey;
  try {
    tabPda = new PublicKey(id);
  } catch {
    return NextResponse.json(
      { message: "Invalid TAB address." },
      { status: 400, headers: ACTIONS_CORS_HEADERS }
    );
  }

  let body: { account?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Invalid JSON request body." },
      { status: 400, headers: ACTIONS_CORS_HEADERS }
    );
  }

  if (!body.account) {
    return NextResponse.json(
      { message: "Missing contributor wallet 'account' in request body." },
      { status: 400, headers: ACTIONS_CORS_HEADERS }
    );
  }

  let contributor: PublicKey;
  try {
    contributor = new PublicKey(body.account);
  } catch {
    return NextResponse.json(
      { message: "Invalid Solana wallet address." },
      { status: 400, headers: ACTIONS_CORS_HEADERS }
    );
  }

  const amountParam = request.nextUrl.searchParams.get("amount") || "";
  const amountUnits = parseTokenAmount(amountParam, USDC_DECIMALS);
  if (!amountUnits || amountUnits <= BigInt(0)) {
    return NextResponse.json(
      { message: "Provide a valid positive USDC amount." },
      { status: 400, headers: ACTIONS_CORS_HEADERS }
    );
  }

  const net = getNetworkConfig("devnet");
  const connection = new Connection(net.rpcUrl, "confirmed");
  const tab = await fetchTabByAddress(connection, id);

  if (!tab) {
    return NextResponse.json(
      { message: "TAB escrow account not found on Solana Devnet." },
      { status: 404, headers: ACTIONS_CORS_HEADERS }
    );
  }

  const uiState = getTabUiState(tab);
  if (uiState !== "open") {
    return NextResponse.json(
      { message: "This TAB is no longer open for contributions." },
      { status: 400, headers: ACTIONS_CORS_HEADERS }
    );
  }

  const remaining = calculateRemaining(tab.targetAmount, tab.totalContributed);
  if (amountUnits > remaining) {
    return NextResponse.json(
      {
        message: `Amount exceeds remaining target (${formatUsdc(remaining, {
          showSymbol: true,
        })}).`,
      },
      { status: 400, headers: ACTIONS_CORS_HEADERS }
    );
  }

  const { transaction } = buildContributeUsdcTransaction({
    programId: new PublicKey(net.programId),
    contributor,
    tabPda,
    usdcMint: new PublicKey(tab.usdcMint),
    amount: amountUnits,
  });

  const latest = await connection.getLatestBlockhash("confirmed");
  transaction.feePayer = contributor;
  transaction.recentBlockhash = latest.blockhash;

  const serialized = transaction
    .serialize({ requireAllSignatures: false, verifySignatures: false })
    .toString("base64");

  return NextResponse.json(
    {
      type: "transaction",
      transaction: serialized,
      message: `Contributing ${formatUsdc(amountUnits, {
        showSymbol: true,
      })} to "${tab.title}" on TAB.`,
    },
    { status: 200, headers: ACTIONS_CORS_HEADERS }
  );
}
