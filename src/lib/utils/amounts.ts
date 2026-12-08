/**
 * Exact BigInt-based token amount utilities.
 * Never use JavaScript floating-point numbers for token accounting or on-chain amounts.
 */

export const USDC_DECIMALS = 6;

const TEN = BigInt(10);

export function pow10BigInt(decimals: number): bigint {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 18) {
    throw new Error(`Invalid token decimals: ${decimals}`);
  }
  return TEN ** BigInt(decimals);
}

/**
 * Parses a decimal string (e.g. "25.50") into exact base units as BigInt.
 * Returns null if the input is invalid, negative, or exceeds allowed decimal precision.
 */
export function parseTokenAmount(
  input: string,
  decimals: number
): bigint | null {
  const trimmed = input.trim().replace(/,/g, "");
  if (!trimmed) return null;
  if (!/^\d+(\.\d+)?$/.test(trimmed)) return null;

  const [wholePart, fracPart = ""] = trimmed.split(".");
  if (fracPart.length > decimals) return null;

  const paddedFrac = fracPart.padEnd(decimals, "0");
  const combined = `${wholePart}${paddedFrac}`;

  try {
    return BigInt(combined);
  } catch {
    return null;
  }
}

/**
 * Formats base-unit BigInt amount into a human-readable decimal string.
 */
export function formatTokenAmount(
  amount: bigint,
  decimals: number,
  options?: {
    minFractionDigits?: number;
    maxFractionDigits?: number;
    useGrouping?: boolean;
  }
): string {
  const negative = amount < BigInt(0);
  const abs = negative ? -amount : amount;
  const divisor = pow10BigInt(decimals);

  const whole = abs / divisor;
  const remainder = abs % divisor;

  const wholeStr = options?.useGrouping
    ? whole.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",")
    : whole.toString();

  const maxFrac = Math.min(options?.maxFractionDigits ?? decimals, decimals);
  const minFrac = Math.min(options?.minFractionDigits ?? 0, maxFrac);

  if (maxFrac === 0) {
    return `${negative ? "-" : ""}${wholeStr}`;
  }

  let fracStr = remainder.toString().padStart(decimals, "0").slice(0, maxFrac);
  // Trim trailing zeros down to minFrac
  while (fracStr.length > minFrac && fracStr.endsWith("0")) {
    fracStr = fracStr.slice(0, -1);
  }

  if (fracStr.length === 0) {
    return `${negative ? "-" : ""}${wholeStr}`;
  }

  return `${negative ? "-" : ""}${wholeStr}.${fracStr}`;
}

export function formatUsdc(
  baseUnits: bigint,
  options?: { showSymbol?: boolean; symbol?: string }
): string {
  const formatted = formatTokenAmount(baseUnits, USDC_DECIMALS, {
    minFractionDigits: 2,
    maxFractionDigits: 2,
    useGrouping: true,
  });
  if (options?.showSymbol) {
    return `${formatted} ${options.symbol ?? "USDC"}`;
  }
  return `$${formatted}`;
}

export function calculateRemaining(
  targetAmount: bigint,
  totalContributed: bigint
): bigint {
  if (totalContributed >= targetAmount) return BigInt(0);
  return targetAmount - totalContributed;
}

/**
 * Returns funding progress in basis points (0..10000) using exact integer division.
 */
export function calculateProgressBps(
  totalContributed: bigint,
  targetAmount: bigint
): number {
  if (targetAmount <= BigInt(0)) return 0;
  if (totalContributed <= BigInt(0)) return 0;
  if (totalContributed >= targetAmount) return 10_000;
  return Number((totalContributed * BigInt(10_000)) / targetAmount);
}

export function calculateProgressPercent(
  totalContributed: bigint,
  targetAmount: bigint
): number {
  return calculateProgressBps(totalContributed, targetAmount) / 100;
}

/**
 * Computes minimum output base units for a given slippage in bps.
 */
export function computeMinOutput(outAmount: bigint, slippageBps: number): bigint {
  if (outAmount <= BigInt(0)) return BigInt(0);
  const clamped = Math.max(0, Math.min(10_000, Math.floor(slippageBps)));
  return (outAmount * BigInt(10_000 - clamped)) / BigInt(10_000);
}
