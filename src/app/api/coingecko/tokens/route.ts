import { NextRequest, NextResponse } from "next/server";
import { getMultipleSolanaTokensMarketData } from "@/lib/coingecko/service";
import { MAINNET_SUPPORTED_TOKENS } from "@/lib/config/tokens";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const mintsParam = request.nextUrl.searchParams.get("mints");
  const mints = mintsParam
    ? mintsParam
        .split(",")
        .map((m) => m.trim())
        .filter(Boolean)
    : MAINNET_SUPPORTED_TOKENS.map((t) => t.coingeckoMint);

  const result = await getMultipleSolanaTokensMarketData(mints);

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status }
    );
  }

  return NextResponse.json({
    ok: true,
    data: result.data,
    fetchedAt: result.fetchedAt,
  });
}
