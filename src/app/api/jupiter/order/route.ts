import { NextRequest, NextResponse } from "next/server";
import { requestJupiterOrder } from "@/lib/jupiter/service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const inputMint = sp.get("inputMint") || "";
  const outputMint = sp.get("outputMint") || undefined;
  const amount = sp.get("amount") || "";
  const taker = sp.get("taker") || undefined;
  const slippageParam = sp.get("slippageBps");
  const slippageBps = slippageParam ? Number(slippageParam) : undefined;

  const result = await requestJupiterOrder({
    inputMint,
    outputMint,
    amount,
    taker,
    slippageBps,
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status }
    );
  }

  return NextResponse.json({ ok: true, data: result.data });
}
