import React from "react";
import { ExternalLink } from "lucide-react";

interface CoinGeckoAttributionProps {
  compact?: boolean;
  className?: string;
}

export function CoinGeckoAttribution({
  compact = false,
  className = "",
}: CoinGeckoAttributionProps) {
  return (
    <a
      href="https://www.coingecko.com/en/api"
      target="_blank"
      rel="noopener noreferrer"
      className={`inline-flex items-center gap-1.5 text-xs font-medium text-[#87919D] hover:text-[#111827] transition-colors ${className}`}
    >
      <span
        className="inline-block h-2 w-2 rounded-full bg-[#8DC63F] shrink-0"
        aria-hidden="true"
      />
      <span>
        {compact
          ? "Market data provided by CoinGecko"
          : "Market data provided by CoinGecko"}
      </span>
      <ExternalLink className="h-3 w-3 opacity-70" />
    </a>
  );
}
