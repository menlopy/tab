import { NextRequest, NextResponse } from "next/server";
import { getSolanaTokenMarketData } from "@/lib/coingecko/service";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ mint: string }> }
) {
  const { mint } = await context.params;
  const result = await getSolanaTokenMarketData(mint);

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status }
    );
  }

  return NextResponse.json({ ok: true, data: result.data });
}
