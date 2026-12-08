import { describe, expect, it } from "vitest";
import {
  calculateProgressBps,
  calculateProgressPercent,
  calculateRemaining,
  computeMinOutput,
  formatTokenAmount,
  formatUsdc,
  parseTokenAmount,
  USDC_DECIMALS,
} from "@/lib/utils/amounts";

describe("BigInt token amount utilities", () => {
  it("parses exact USDC and SOL amounts without floating-point error", () => {
    expect(parseTokenAmount("100", USDC_DECIMALS)).toBe(BigInt(100_000_000));
    expect(parseTokenAmount("0.1", USDC_DECIMALS)).toBe(BigInt(100_000));
    expect(parseTokenAmount("0.2", USDC_DECIMALS)).toBe(BigInt(200_000));
    expect(
      (parseTokenAmount("0.1", USDC_DECIMALS) ?? BigInt(0)) +
        (parseTokenAmount("0.2", USDC_DECIMALS) ?? BigInt(0))
    ).toBe(BigInt(300_000));
    expect(parseTokenAmount("1.234567891", 9)).toBe(BigInt("1234567891"));
    expect(parseTokenAmount("1,250.50", USDC_DECIMALS)).toBe(
      BigInt(1_250_500_000)
    );
  });

  it("rejects invalid, negative, or over-precision inputs", () => {
    expect(parseTokenAmount("", USDC_DECIMALS)).toBeNull();
    expect(parseTokenAmount("-5", USDC_DECIMALS)).toBeNull();
    expect(parseTokenAmount("abc", USDC_DECIMALS)).toBeNull();
    expect(parseTokenAmount("1.1234567", USDC_DECIMALS)).toBeNull();
    expect(parseTokenAmount("1.2.3", USDC_DECIMALS)).toBeNull();
  });

  it("formats base units accurately for display", () => {
    expect(formatUsdc(BigInt(100_000_000))).toBe("$100.00");
    expect(
      formatUsdc(BigInt(1_234_560_000), { showSymbol: true, symbol: "USDC" })
    ).toBe("1,234.56 USDC");
    expect(
      formatTokenAmount(BigInt("1500000000"), 9, { maxFractionDigits: 4 })
    ).toBe("1.5");
  });

  it("computes remaining target, progress bps, and slippage floor safely", () => {
    expect(calculateRemaining(BigInt(100_000_000), BigInt(35_000_000))).toBe(
      BigInt(65_000_000)
    );
    expect(calculateRemaining(BigInt(100_000_000), BigInt(120_000_000))).toBe(
      BigInt(0)
    );
    expect(calculateProgressBps(BigInt(25_000_000), BigInt(100_000_000))).toBe(
      2500
    );
    expect(
      calculateProgressPercent(BigInt(75_000_000), BigInt(100_000_000))
    ).toBe(75);
    expect(computeMinOutput(BigInt(100_000_000), 50)).toBe(BigInt(99_500_000));
  });
});
