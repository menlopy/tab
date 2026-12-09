import { NextRequest, NextResponse } from "next/server";
import { searchSolanaTokens } from "@/lib/coingecko/service";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const query = request.nextUrl.searchParams.get("q") || "";
  const result = await searchSolanaTokens(query);

  if (!result.ok) {
    const headers: Record<string, string> = {};
    if (result.error.retryAfterSeconds) {
      headers["Retry-After"] = String(result.error.retryAfterSeconds);
    }
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status, headers }
    );
  }

  return NextResponse.json(
    {
      ok: true,
      data: result.data,
      cached: result.cached,
      attribution: {
        label: "Market data provided by CoinGecko",
        url: "https://www.coingecko.com/en/api",
      },
    },
    { status: 200 }
  );
}
