import React from "react";
import { TabUiState } from "@/lib/solana/codec";

interface StatusBadgeProps {
  state: TabUiState;
  size?: "sm" | "md";
}

const STATE_CONFIG: Record<
  TabUiState,
  { label: string; className: string; dotClass: string }
> = {
  open: {
    label: "Open",
    className: "bg-[#C7F36B]/35 text-[#111827] border-[#111827]/12",
    dotClass: "bg-[#111827]",
  },
  funded_ready: {
    label: "Ready for payout",
    className: "bg-[#111827] text-[#C7F36B] border-[#111827]",
    dotClass: "bg-[#C7F36B]",
  },
  completed: {
    label: "Completed",
    className: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dotClass: "bg-emerald-600",
  },
  expired_refundable: {
    label: "Refund available",
    className: "bg-amber-50 text-amber-900 border-amber-200",
    dotClass: "bg-amber-500",
  },
  expired_no_funds: {
    label: "Deadline expired",
    className: "bg-[#111827]/6 text-[#87919D] border-[#111827]/10",
    dotClass: "bg-[#87919D]",
  },
};

export function StatusBadge({ state, size = "sm" }: StatusBadgeProps) {
  const cfg = STATE_CONFIG[state];
  const sizeClass =
    size === "md" ? "px-3 py-1 text-xs" : "px-2.5 py-0.5 text-[11px]";

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-semibold ${sizeClass} ${cfg.className}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${cfg.dotClass}`} />
      {cfg.label}
    </span>
  );
}
