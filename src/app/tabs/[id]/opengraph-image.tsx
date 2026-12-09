import { ImageResponse } from "next/og";
import { Connection, PublicKey } from "@solana/web3.js";
import { getNetworkConfig } from "@/lib/config/networks";
import { fetchTabByAddress } from "@/lib/solana/client";
import { getTabUiState } from "@/lib/solana/codec";
import {
  calculateProgressPercent,
  calculateRemaining,
  formatUsdc,
} from "@/lib/utils/amounts";

export const alt = "TAB — Solana Group Checkout";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default async function TabOpenGraphImage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let title = "Solana Group Checkout";
  let description = "One purchase. Many wallets. Zero coordination.";
  let raisedStr = "$0.00";
  let targetStr = "$100.00";
  let remainingStr = "$100.00 remaining";
  let pct = 0;
  let statusLabel = "Open TAB";

  try {
    new PublicKey(id);
    const net = getNetworkConfig("devnet");
    const connection = new Connection(net.rpcUrl, "confirmed");
    const tab = await fetchTabByAddress(connection, id);

    if (tab) {
      title = tab.title;
      description =
        tab.description ||
        "Non-custodial Solana USDC escrow · Automatic deadline refunds";
      raisedStr = formatUsdc(tab.totalContributed);
      targetStr = formatUsdc(tab.targetAmount);
      const remaining = calculateRemaining(
        tab.targetAmount,
        tab.totalContributed
      );
      pct = Math.round(
        calculateProgressPercent(tab.totalContributed, tab.targetAmount)
      );
      remainingStr =
        remaining > BigInt(0)
          ? `${formatUsdc(remaining)} USDC remaining`
          : "100% funded";
      const state = getTabUiState(tab);
      statusLabel =
        state === "completed"
          ? "Completed"
          : state === "funded_ready"
            ? "Funded · Ready to Release"
            : state === "open"
              ? "Open TAB · Solana Devnet"
              : "Expired · Refundable";
    }
  } catch {
    // Render branded fallback card
  }

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#111827",
          color: "#F7F8F4",
          padding: "56px 64px",
          fontFamily: "sans-serif",
        }}
      >
        {/* Top Brand + Status */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "14px" }}>
            <div
              style={{
                width: "44px",
                height: "44px",
                borderRadius: "12px",
                backgroundColor: "#C7F36B",
                color: "#111827",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "26px",
                fontWeight: 800,
              }}
            >
              t.
            </div>
            <span
              style={{
                fontSize: "34px",
                fontWeight: 800,
                letterSpacing: "-0.04em",
              }}
            >
              tab<span style={{ color: "#C7F36B" }}>.</span>
            </span>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: "10px",
              borderRadius: "999px",
              backgroundColor: "rgba(199, 243, 107, 0.16)",
              border: "1px solid rgba(199, 243, 107, 0.35)",
              padding: "10px 22px",
              fontSize: "20px",
              fontWeight: 700,
              color: "#C7F36B",
            }}
          >
            {statusLabel}
          </div>
        </div>

        {/* Middle Title & Progress */}
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            <div
              style={{
                fontSize: "54px",
                fontWeight: 800,
                letterSpacing: "-0.03em",
                lineHeight: 1.1,
                maxWidth: "1020px",
                overflow: "hidden",
              }}
            >
              {title}
            </div>
            <div
              style={{
                fontSize: "24px",
                color: "#9CA3AF",
                maxWidth: "960px",
              }}
            >
              {description.slice(0, 110)}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "14px",
              backgroundColor: "rgba(255, 255, 255, 0.06)",
              borderRadius: "24px",
              padding: "28px 32px",
              border: "1px solid rgba(255, 255, 255, 0.1)",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                justifyContent: "space-between",
              }}
            >
              <div style={{ display: "flex", alignItems: "baseline", gap: "12px" }}>
                <span style={{ fontSize: "48px", fontWeight: 800 }}>
                  {raisedStr}
                </span>
                <span style={{ fontSize: "24px", color: "#9CA3AF" }}>
                  of {targetStr} USDC
                </span>
              </div>
              <span
                style={{
                  fontSize: "30px",
                  fontWeight: 800,
                  color: "#C7F36B",
                }}
              >
                {pct}% funded
              </span>
            </div>

            <div
              style={{
                width: "100%",
                height: "20px",
                borderRadius: "999px",
                backgroundColor: "rgba(255, 255, 255, 0.15)",
                overflow: "hidden",
                display: "flex",
              }}
            >
              <div
                style={{
                  width: `${Math.max(pct, 2)}%`,
                  height: "100%",
                  borderRadius: "999px",
                  backgroundColor: "#C7F36B",
                }}
              />
            </div>

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "20px",
                color: "#9CA3AF",
              }}
            >
              <span>{remainingStr}</span>
              <span>Non-custodial Solana Escrow</span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: "20px",
            color: "#9CA3AF",
          }}
        >
          <span>One purchase. Many wallets. Zero coordination.</span>
          <span style={{ color: "#C7F36B", fontWeight: 700 }}>
            Powered by Solana & CoinGecko
          </span>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
