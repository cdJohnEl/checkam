import { randomUUID } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { MAX_IMAGE_DATAURL, MAX_TEXT_CHARS } from "@/lib/analyze";
import { runCheck } from "@/lib/check-service";
import { rateLimit } from "@/lib/store";
import type { CheckResponse, Lang } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

const DEVICE_COOKIE = "ca_did";
const IMAGE_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return json({ ok: false, code: "bad_input", error: "Invalid JSON" }, 400);
  }
  const { text, image, language } = (body ?? {}) as Record<string, unknown>;
  const lang: Lang = language === "pcm" ? "pcm" : "en";

  if (text !== undefined && typeof text !== "string") return bad("text must be a string");
  if (image !== undefined && image !== null && typeof image !== "string") return bad("image must be a data URL");
  const cleanText = typeof text === "string" ? text.slice(0, MAX_TEXT_CHARS * 2) : undefined;
  const cleanImage = typeof image === "string" && image ? image : undefined;
  if (!cleanText?.trim() && !cleanImage) return bad("Send text or an image");
  if (cleanImage && (cleanImage.length > MAX_IMAGE_DATAURL || !IMAGE_RE.test(cleanImage))) {
    return bad("Image must be a JPG, PNG or WebP under 3 MB");
  }

  // Anonymous device ID in an httpOnly cookie; IP as a backup key.
  let deviceId = req.cookies.get(DEVICE_COOKIE)?.value;
  const isNewDevice = !deviceId || !/^[a-f0-9-]{36}$/.test(deviceId);
  if (isNewDevice) deviceId = randomUUID();
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";

  const [byDevice, byIp] = await Promise.all([
    rateLimit(`web:${deviceId}`),
    // A looser IP limit stops cookie-clearing abuse without blocking shared networks.
    isNewDevice ? rateLimit(`webip:${ip}`) : Promise.resolve({ ok: true as const }),
  ]);
  if (!byDevice.ok || !byIp.ok) {
    const res = json({ ok: false, code: "rate_limited", error: "Too many checks" }, 429);
    res.headers.set("Retry-After", String(("retryAfter" in byDevice && byDevice.retryAfter) || 60));
    return withCookie(res, deviceId!, isNewDevice);
  }

  try {
    const { result, checkId } = await runCheck({ text: cleanText, image: cleanImage, language: lang }, "web");
    return withCookie(json({ ok: true, result, checkId }, 200), deviceId!, isNewDevice);
  } catch (err) {
    console.error("[api/check]", err);
    return json({ ok: false, code: "server_error", error: "Something went wrong" }, 500);
  }
}

function json(payload: CheckResponse, status: number) {
  return NextResponse.json(payload, { status, headers: { "Cache-Control": "no-store" } });
}
function bad(error: string) {
  return json({ ok: false, code: "bad_input", error }, 400);
}
function withCookie(res: NextResponse, id: string, set: boolean) {
  if (set) {
    res.cookies.set(DEVICE_COOKIE, id, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }
  return res;
}
