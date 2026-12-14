import { NextResponse, type NextRequest } from "next/server";

/**
 * Fallback for the Android share target when the service worker isn't active yet.
 * We can't hold an image here without storing it, so we pass text through the URL only.
 */
export async function POST(req: NextRequest) {
  let text = "";
  try {
    const form = await req.formData();
    text = ["title", "text", "url"]
      .map((k) => form.get(k))
      .filter((v): v is string => typeof v === "string" && !!v.trim())
      .join("\n")
      .slice(0, 1500);
  } catch {
    /* ignore */
  }
  const url = new URL("/", req.url);
  url.searchParams.set("shared", "1");
  if (text) url.searchParams.set("text", text);
  return NextResponse.redirect(url, 303);
}

export function GET(req: NextRequest) {
  return NextResponse.redirect(new URL("/", req.url));
}
