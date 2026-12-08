import { PublicKey } from "@solana/web3.js";
import {
  CANONICAL_MAINNET_USDC_MINT,
  isMainnetOptInEnabled,
} from "../config/networks";
import {
  JupiterErrorPayload,
  JupiterExecuteResponse,
  JupiterExecuteResponseSchema,
  JupiterOrderResponse,
  JupiterOrderResponseSchema,
} from "./types";

const JUPITER_SWAP_V2_BASE = "https://api.jup.ag/swap/v2";

function buildJupiterHeaders(includeJson = false): Record<string, string> {
  const headers: Record<string, string> = {
    accept: "application/json",
  };
  if (includeJson) {
    headers["content-type"] = "application/json";
  }
  const apiKey = process.env.JUPITER_API_KEY?.trim();
  if (apiKey) {
    headers["x-api-key"] = apiKey;
  }
  return headers;
}

export function validateJupiterOrderParams(params: {
  inputMint: string;
  outputMint?: string;
  amount: string;
  taker?: string;
  slippageBps?: number;
}): { ok: true; data: { inputMint: string; outputMint: string; amount: string; taker?: string; slippageBps: number } } | { ok: false; error: JupiterErrorPayload } {
  const expectedUsdcMint =
    process.env.NEXT_PUBLIC_MAINNET_USDC_MINT?.trim() ||
    CANONICAL_MAINNET_USDC_MINT;
  const outputMint = params.outputMint?.trim() || expectedUsdcMint;

  try {
    new PublicKey(params.inputMint);
    new PublicKey(outputMint);
    if (params.taker) {
      new PublicKey(params.taker);
    }
  } catch {
    return {
      ok: false,
      error: {
        code: "INVALID_PARAMS",
        message: "Invalid Solana public key supplied for swap parameters.",
      },
    };
  }

  if (outputMint !== expectedUsdcMint) {
    return {
      ok: false,
      error: {
        code: "INVALID_PARAMS",
        message: "TAB swaps must output canonical Mainnet USDC.",
      },
    };
  }

  if (params.inputMint === outputMint) {
    return {
      ok: false,
      error: {
        code: "INVALID_PARAMS",
        message: "Direct USDC contributions do not require a Jupiter swap.",
      },
    };
  }

  if (!/^\d+$/.test(params.amount) || BigInt(params.amount) <= BigInt(0)) {
    return {
      ok: false,
      error: {
        code: "INVALID_PARAMS",
        message: "Swap amount must be a positive integer in base units.",
      },
    };
  }

  const slippageBps = Math.max(
    1,
    Math.min(500, Math.floor(params.slippageBps ?? 50))
  );

  return {
    ok: true,
    data: {
      inputMint: params.inputMint,
      outputMint,
      amount: params.amount,
      taker: params.taker,
      slippageBps,
    },
  };
}

export async function requestJupiterOrder(params: {
  inputMint: string;
  outputMint?: string;
  amount: string;
  taker?: string;
  slippageBps?: number;
}): Promise<
  | { ok: true; data: JupiterOrderResponse }
  | { ok: false; status: number; error: JupiterErrorPayload }
> {
  if (!isMainnetOptInEnabled()) {
    return {
      ok: false,
      status: 403,
      error: {
        code: "MAINNET_DISABLED",
        message:
          "Jupiter Swap API V2 is strictly Mainnet-only and is disabled while Mainnet mode is off.",
      },
    };
  }

  const validated = validateJupiterOrderParams(params);
  if (!validated.ok) {
    return { ok: false, status: 400, error: validated.error };
  }

  const qs = new URLSearchParams({
    inputMint: validated.data.inputMint,
    outputMint: validated.data.outputMint,
    amount: validated.data.amount,
    slippageBps: String(validated.data.slippageBps),
  });
  if (validated.data.taker) {
    qs.set("taker", validated.data.taker);
  }

  try {
    const res = await fetch(`${JUPITER_SWAP_V2_BASE}/order?${qs.toString()}`, {
      method: "GET",
      headers: buildJupiterHeaders(false),
      cache: "no-store",
    });

    const json = await res.json().catch(() => null);

    if (!res.ok) {
      const msg =
        (json && (json.errorMessage || json.error || json.message)) ||
        `Jupiter order request failed with HTTP ${res.status}.`;
      return {
        ok: false,
        status: res.status >= 500 ? 502 : res.status,
        error: {
          code: res.status === 400 || res.status === 404 ? "NO_ROUTE" : "UPSTREAM_ERROR",
          message: String(msg),
        },
      };
    }

    const parsed = JupiterOrderResponseSchema.safeParse(json);
    if (!parsed.success) {
      return {
        ok: false,
        status: 502,
        error: {
          code: "UPSTREAM_ERROR",
          message: "Unexpected response schema returned from Jupiter /swap/v2/order.",
        },
      };
    }

    if (
      validated.data.taker &&
      (parsed.data.transaction === "" || parsed.data.errorMessage)
    ) {
      return {
        ok: false,
        status: 422,
        error: {
          code: "TX_BUILD_FAILED",
          message:
            parsed.data.errorMessage ||
            "Jupiter found a route but could not assemble a transaction for this wallet (check token balance and SOL for rent/fees).",
        },
      };
    }

    return { ok: true, data: parsed.data };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: {
        code: "UPSTREAM_ERROR",
        message:
          err instanceof Error
            ? `Failed to contact Jupiter Swap API V2: ${err.message}`
            : "Failed to contact Jupiter Swap API V2.",
      },
    };
  }
}

export async function executeJupiterOrder(params: {
  signedTransaction: string;
  requestId: string;
  lastValidBlockHeight: string;
}): Promise<
  | { ok: true; data: JupiterExecuteResponse }
  | { ok: false; status: number; error: JupiterErrorPayload }
> {
  if (!isMainnetOptInEnabled()) {
    return {
      ok: false,
      status: 403,
      error: {
        code: "MAINNET_DISABLED",
        message:
          "Jupiter Swap execution is strictly Mainnet-only and is currently disabled.",
      },
    };
  }

  if (
    !params.signedTransaction?.trim() ||
    !params.requestId?.trim() ||
    !params.lastValidBlockHeight?.trim()
  ) {
    return {
      ok: false,
      status: 400,
      error: {
        code: "INVALID_PARAMS",
        message:
          "signedTransaction, requestId, and lastValidBlockHeight are required.",
      },
    };
  }

  try {
    const res = await fetch(`${JUPITER_SWAP_V2_BASE}/execute`, {
      method: "POST",
      headers: buildJupiterHeaders(true),
      body: JSON.stringify({
        signedTransaction: params.signedTransaction,
        requestId: params.requestId,
        lastValidBlockHeight: String(params.lastValidBlockHeight),
      }),
      cache: "no-store",
    });

    const json = await res.json().catch(() => null);

    if (!res.ok) {
      return {
        ok: false,
        status: res.status >= 500 ? 502 : res.status,
        error: {
          code: "EXECUTE_FAILED",
          message:
            (json && (json.error || json.message)) ||
            `Jupiter execution failed with HTTP ${res.status}.`,
        },
      };
    }

    const parsed = JupiterExecuteResponseSchema.safeParse(json);
    if (!parsed.success) {
      return {
        ok: false,
        status: 502,
        error: {
          code: "UPSTREAM_ERROR",
          message: "Unexpected response from Jupiter /swap/v2/execute.",
        },
      };
    }

    if (parsed.data.error || !parsed.data.signature) {
      return {
        ok: false,
        status: 422,
        error: {
          code: "EXECUTE_FAILED",
          message:
            parsed.data.error ||
            "Jupiter did not return a confirmed transaction signature.",
        },
      };
    }

    return { ok: true, data: parsed.data };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      error: {
        code: "UPSTREAM_ERROR",
        message:
          err instanceof Error
            ? `Failed to execute Jupiter swap: ${err.message}`
            : "Failed to execute Jupiter swap.",
      },
    };
  }
}
