"use client";

import React from "react";
import { SparklinePoint } from "@/lib/coingecko/types";
import { formatUsd } from "@/lib/utils/format";

interface SparklineChartProps {
  points: SparklinePoint[];
  symbol: string;
}

export function SparklineChart({ points, symbol }: SparklineChartProps) {
  if (points.length < 2) {
    return null;
  }

  const prices = points.map((p) => p.priceUsd);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const firstPrice = prices[0];
  const lastPrice = prices[prices.length - 1];
  const pctChange =
    firstPrice > 0 ? ((lastPrice - firstPrice) / firstPrice) * 100 : 0;
  const isPositive = pctChange >= 0;

  const width = 320;
  const height = 68;
  const padX = 4;
  const padY = 8;
  const range = maxPrice - minPrice || maxPrice * 0.01 || 1;

  const coords = points.map((pt, idx) => {
    const x =
      padX + (idx / Math.max(points.length - 1, 1)) * (width - padX * 2);
    const y =
      height -
      padY -
      ((pt.priceUsd - minPrice) / range) * (height - padY * 2);
    return { x, y };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`)
    .join(" ");

  const areaPath = `${linePath} L${coords[coords.length - 1].x.toFixed(1)},${height} L${coords[0].x.toFixed(1)},${height} Z`;
  const lastCoord = coords[coords.length - 1];

  const strokeColor = isPositive ? "#059669" : "#DC2626";
  const gradId = `spark-${symbol.replace(/[^a-zA-Z0-9]/g, "")}-${isPositive ? "up" : "dn"}`;

  return (
    <div className="rounded-xl border border-[#111827]/8 bg-[#F7F8F4]/70 p-3.5 space-y-2">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="font-semibold text-[#111827]">
          24h Price Trend · {symbol}
        </span>
        <span
          className={`font-semibold ${
            isPositive ? "text-emerald-700" : "text-red-600"
          }`}
        >
          {isPositive ? "+" : ""}
          {pctChange.toFixed(2)}% (24h OHLCV)
        </span>
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="h-16 w-full overflow-visible"
        role="img"
        aria-label={`24 hour price sparkline for ${symbol}`}
      >
        <defs>
          <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
            <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
          </linearGradient>
        </defs>
        <path d={areaPath} fill={`url(#${gradId})`} />
        <path
          d={linePath}
          fill="none"
          stroke={strokeColor}
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx={lastCoord.x}
          cy={lastCoord.y}
          r="3.2"
          fill={strokeColor}
          stroke="#FFFFFF"
          strokeWidth="1.5"
        />
      </svg>

      <div className="flex items-center justify-between text-[10px] text-[#87919D]">
        <span>24h Low: {formatUsd(minPrice)}</span>
        <span>24h High: {formatUsd(maxPrice)}</span>
      </div>
    </div>
  );
}
