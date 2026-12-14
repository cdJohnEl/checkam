import { NextResponse, type NextRequest } from "next/server";
import { setFeedback } from "@/lib/store";

export const runtime = "nodejs";

export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as { checkId?: unknown; value?: unknown } | null;
  const checkId = typeof body?.checkId === "string" ? body.checkId : "";
  const value = body?.value === "up" || body?.value === "down" ? body.value : null;
  if (!/^[A-Za-z0-9-]{10,40}$/.test(checkId) || !value) {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  const ok = await setFeedback(checkId, value);
  return NextResponse.json({ ok });
}
