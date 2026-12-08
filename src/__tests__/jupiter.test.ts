import { afterEach, describe, expect, it, vi } from "vitest";
import { Keypair } from "@solana/web3.js";
import {
  executeJupiterOrder,
  requestJupiterOrder,
  validateJupiterOrderParams,
} from "@/lib/jupiter/service";
import { CANONICAL_MAINNET_USDC_MINT } from "@/lib/config/networks";
import { WRAPPED_SOL_MINT } from "@/lib/config/tokens";

describe("Jupiter Swap API V2 service & safety guards", () => {
  const origEnable = process.env.NEXT_PUBLIC_ENABLE_MAINNET;
  const origProgram = process.env.NEXT_PUBLIC_MAINNET_PROGRAM_ID;

  afterEach(() => {
    vi.restoreAllMocks();
    if (origEnable === undefined) delete process.env.NEXT_PUBLIC_ENABLE_MAINNET;
    else process.env.NEXT_PUBLIC_ENABLE_MAINNET = origEnable;
    if (origProgram === undefined)
      delete process.env.NEXT_PUBLIC_MAINNET_PROGRAM_ID;
    else process.env.NEXT_PUBLIC_MAINNET_PROGRAM_ID = origProgram;
  });

  it("strictly blocks Jupiter orders and execution when Mainnet mode is disabled", async () => {
    process.env.NEXT_PUBLIC_ENABLE_MAINNET = "false";
    const orderRes = await requestJupiterOrder({
      inputMint: WRAPPED_SOL_MINT,
      amount: "100000000",
    });
    expect(orderRes.ok).toBe(false);
    if (!orderRes.ok) {
      expect(orderRes.status).toBe(403);
      expect(orderRes.error.code).toBe("MAINNET_DISABLED");
    }

    const execRes = await executeJupiterOrder({
      signedTransaction: "abc",
      requestId: "req-1",
      lastValidBlockHeight: "12345",
    });
    expect(execRes.ok).toBe(false);
    if (!execRes.ok) {
      expect(execRes.status).toBe(403);
      expect(execRes.error.code).toBe("MAINNET_DISABLED");
    }
  });

  it("validates swap parameters and rejects non-USDC outputs or direct USDC swaps", () => {
    const directUsdc = validateJupiterOrderParams({
      inputMint: CANONICAL_MAINNET_USDC_MINT,
      outputMint: CANONICAL_MAINNET_USDC_MINT,
      amount: "1000000",
    });
    expect(directUsdc.ok).toBe(false);

    const wrongOut = validateJupiterOrderParams({
      inputMint: WRAPPED_SOL_MINT,
      outputMint: WRAPPED_SOL_MINT,
      amount: "1000000",
    });
    expect(wrongOut.ok).toBe(false);

    const badAmount = validateJupiterOrderParams({
      inputMint: WRAPPED_SOL_MINT,
      amount: "0",
    });
    expect(badAmount.ok).toBe(false);

    const valid = validateJupiterOrderParams({
      inputMint: WRAPPED_SOL_MINT,
      amount: "500000000",
      slippageBps: 50,
    });
    expect(valid.ok).toBe(true);
  });

  it("surfaces Jupiter quote errors cleanly when Mainnet opt-in is enabled", async () => {
    process.env.NEXT_PUBLIC_ENABLE_MAINNET = "true";
    process.env.NEXT_PUBLIC_MAINNET_PROGRAM_ID =
      Keypair.generate().publicKey.toBase58();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 400,
        json: async () => ({ errorMessage: "No route found for token pair" }),
      })
    );

    const res = await requestJupiterOrder({
      inputMint: WRAPPED_SOL_MINT,
      amount: "100000000",
    });

    expect(res.ok).toBe(false);
    if (!res.ok) {
      expect(res.error.code).toBe("NO_ROUTE");
      expect(res.error.message).toContain("No route found");
    }
  });
});
