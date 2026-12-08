import React from "react";
import { calculateProgressPercent } from "@/lib/utils/amounts";

interface ProgressBarProps {
  contributed: bigint;
  target: bigint;
  height?: "sm" | "md" | "lg";
  darkTrack?: boolean;
}

export function ProgressBar({
  contributed,
  target,
  height = "md",
  darkTrack = false,
}: ProgressBarProps) {
  const pct = calculateProgressPercent(contributed, target);
  const clamped = Math.max(0, Math.min(100, pct));

  const heightClass =
    height === "sm" ? "h-2" : height === "lg" ? "h-3.5" : "h-2.5";

  return (
    <div
      className={`w-full overflow-hidden rounded-full ${heightClass} ${
        darkTrack ? "bg-white/15" : "bg-[#111827]/8"
      }`}
      role="progressbar"
      aria-valuenow={Math.round(clamped)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full bg-[#C7F36B] transition-all duration-500 ease-out"
        style={{
          width: `${clamped}%`,
          boxShadow: clamped > 0 ? "inset 0 0 0 1px rgba(17,24,39,0.12)" : "none",
        }}
      />
    </div>
  );
}
