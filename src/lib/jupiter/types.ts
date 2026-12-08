import { z } from "zod";

export const JupiterRoutePlanItemSchema = z.object({
  swapInfo: z
    .object({
      ammKey: z.string().optional(),
      label: z.string().optional(),
      inputMint: z.string().optional(),
      outputMint: z.string().optional(),
      inAmount: z.string().optional(),
      outAmount: z.string().optional(),
      feeAmount: z.string().optional(),
      feeMint: z.string().optional(),
    })
    .optional(),
  percent: z.number().optional(),
});

export const JupiterOrderResponseSchema = z.object({
  router: z.string().optional(),
  inAmount: z.string(),
  outAmount: z.string(),
  otherAmountThreshold: z.string().optional(),
  slippageBps: z.number().optional(),
  priceImpactPct: z.union([z.string(), z.number()]).optional(),
  feeBps: z.number().optional(),
  feeMint: z.string().optional(),
  requestId: z.string(),
  lastValidBlockHeight: z.union([z.string(), z.number()]).optional(),
  transaction: z.string().nullable().optional(),
  routePlan: z.array(JupiterRoutePlanItemSchema).optional(),
  errorCode: z.union([z.string(), z.number()]).optional(),
  errorMessage: z.string().optional(),
});

export type JupiterOrderResponse = z.infer<typeof JupiterOrderResponseSchema>;

export const JupiterExecuteResponseSchema = z.object({
  signature: z.string().optional(),
  status: z.string().optional(),
  error: z.string().optional(),
  code: z.union([z.string(), z.number()]).optional(),
});

export type JupiterExecuteResponse = z.infer<
  typeof JupiterExecuteResponseSchema
>;

export interface JupiterErrorPayload {
  code:
    | "MAINNET_DISABLED"
    | "INVALID_PARAMS"
    | "NO_ROUTE"
    | "TX_BUILD_FAILED"
    | "EXECUTE_FAILED"
    | "UPSTREAM_ERROR";
  message: string;
}
