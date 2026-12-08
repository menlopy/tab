import { NextRequest, NextResponse } from "next/server";
import { executeJupiterOrder } from "@/lib/jupiter/service";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  let body: {
    signedTransaction?: string;
    requestId?: string;
    lastValidBlockHeight?: string | number;
  };

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      {
        ok: false,
        error: {
          code: "INVALID_PARAMS",
          message: "Invalid JSON request body.",
        },
      },
      { status: 400 }
    );
  }

  const result = await executeJupiterOrder({
    signedTransaction: body.signedTransaction || "",
    requestId: body.requestId || "",
    lastValidBlockHeight:
      body.lastValidBlockHeight !== undefined
        ? String(body.lastValidBlockHeight)
        : "",
  });

  if (!result.ok) {
    return NextResponse.json(
      { ok: false, error: result.error },
      { status: result.status }
    );
  }

  return NextResponse.json({ ok: true, data: result.data });
}
