export function shortenAddress(address: string, chars = 4): string {
  if (!address || address.length <= chars * 2 + 3) return address;
  return `${address.slice(0, chars)}...${address.slice(-chars)}`;
}

export function formatUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  if (value === 0) return "$0.00";
  if (value < 0.0001) return `$${value.toExponential(2)}`;
  if (value < 0.01) return `$${value.toFixed(6)}`;
  if (value < 1) return `$${value.toFixed(4)}`;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatCompactUsd(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return "—";
  }
  if (value < 1_000) return formatUsd(value);
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatTimestamp(unixSeconds: number): string {
  if (!Number.isFinite(unixSeconds) || unixSeconds <= 0) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(unixSeconds * 1000));
}

export function formatCountdown(
  deadlineUnix: number,
  nowUnix: number = Math.floor(Date.now() / 1000)
): { expired: boolean; label: string; detailed: string } {
  const diff = deadlineUnix - nowUnix;
  if (diff <= 0) {
    return {
      expired: true,
      label: "Expired",
      detailed: `Ended ${formatTimestamp(deadlineUnix)}`,
    };
  }

  const days = Math.floor(diff / 86400);
  const hours = Math.floor((diff % 86400) / 3600);
  const minutes = Math.floor((diff % 3600) / 60);
  const seconds = diff % 60;

  if (days > 0) {
    return {
      expired: false,
      label: `${days}d ${hours}h left`,
      detailed: `${days}d ${hours}h ${minutes}m remaining`,
    };
  }
  if (hours > 0) {
    return {
      expired: false,
      label: `${hours}h ${minutes}m left`,
      detailed: `${hours}h ${minutes}m ${seconds}s remaining`,
    };
  }
  if (minutes > 0) {
    return {
      expired: false,
      label: `${minutes}m ${seconds}s left`,
      detailed: `${minutes}m ${seconds}s remaining`,
    };
  }
  return {
    expired: false,
    label: `${seconds}s left`,
    detailed: `${seconds}s remaining`,
  };
}

export function generateTabId(): string {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== "undefined" && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i++) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
  return `tab-${hex}`;
}
