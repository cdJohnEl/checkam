import { forcedSteps } from "./i18n";
import { systemPrompt, userPrompt } from "./prompt";
import {
  ModelOutputSchema,
  type AnalysisResult,
  type CheckInput,
  type Lang,
  type Sign,
  type Verdict,
} from "./types";

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";
const DEFAULT_MODEL = "meta-llama/llama-4-scout-17b-16e-instruct";
const TIMEOUT_MS = 12_000;

export const MAX_TEXT_CHARS = 4000;
/** Data URL length limit (~3 MB of image bytes after base64). */
export const MAX_IMAGE_DATAURL = 4_200_000;

/**
 * The one analysis engine for the web app, the Telegram bot and the eval script.
 * Never throws: on any AI failure it returns the safe "suspicious" fallback.
 */
export async function analyze(input: CheckInput): Promise<AnalysisResult> {
  const lang = input.language;
  const text = normaliseText(input.text);
  const image = input.image;

  if (!text && !image) {
    return { kind: "unreadable", message: forcedSteps.unreadable[lang], language: lang };
  }

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const raw = await callGroq(text, image, lang);
      const parsed = ModelOutputSchema.safeParse(extractJson(raw));
      if (!parsed.success) continue; // retry once
      const out = parsed.data;
      if ("unreadable" in out) {
        // A pasted text is never "unreadable": fall through to a verdict on retry.
        if (text && text.length > 15 && attempt === 0) continue;
        return { kind: "unreadable", message: out.message || forcedSteps.unreadable[lang], language: lang };
      }
      return applyGuards(
        {
          kind: "verdict",
          verdict: out.verdict,
          confidence: out.confidence,
          scamType: out.scamType,
          signs: out.signs,
          steps: out.steps,
          summary: out.summary,
          language: lang,
        },
        text,
      );
    } catch (err) {
      console.error("[analyze] attempt", attempt + 1, "failed:", (err as Error).message);
    }
  }
  return fallbackVerdict(lang, text);
}

async function callGroq(text: string | undefined, image: string | undefined, lang: Lang): Promise<string> {
  const key = process.env.GROQ_API_KEY;
  if (!key) throw new Error("GROQ_API_KEY is not set");
  const model = image
    ? process.env.GROQ_MODEL || DEFAULT_MODEL
    : process.env.GROQ_TEXT_MODEL || process.env.GROQ_MODEL || DEFAULT_MODEL;

  const userContent = image
    ? [
      { type: "text", text: userPrompt(text, true, lang) },
      { type: "image_url", image_url: { url: image } },
    ]
    : userPrompt(text, false, lang);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(GROQ_URL, {
      method: "POST",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        max_completion_tokens: 900,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: systemPrompt(lang) },
          { role: "user", content: userContent },
        ],
      }),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      throw new Error(`Groq ${res.status}: ${body.slice(0, 300)}`);
    }
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const content = data.choices?.[0]?.message?.content;
    if (!content) throw new Error("Empty completion");
    return content;
  } finally {
    clearTimeout(timer);
  }
}

function extractJson(raw: string): unknown {
  const trimmed = raw.replace(/<think>[\s\S]*?<\/think>/gi, "").trim().replace(/^```(?:json)?\s*/i, "").replace(/```$/, "");
  try {
    return JSON.parse(trimmed);
  } catch {
    const start = trimmed.indexOf("{");
    const end = trimmed.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
}

export function normaliseText(text: string | undefined): string | undefined {
  if (!text) return undefined;
  const clean = text
    .replace(/\u0000/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_TEXT_CHARS);
  return clean || undefined;
}

// ---------------------------------------------------------------------------
// Guards: hard product rules that hold no matter what the model says.
// ---------------------------------------------------------------------------

const SENSITIVE_RE = /\b(pin|otp|bvn|nin|password|passcode|cvv|card\s*(number|details|no\.?)|token\s*code|one[-\s]?time\s*(password|code))\b/i;
const CREDIT_RE = /(\bcredit(ed)?\b|\bCR\b|\bamt\b|avail(able)?\s*bal|transfer\s*from|\bdeposit(ed)?\b|payment\s*(received|successful)|credit\s*alert|(sent|paid)\s*(you|the money)|transfer\s*(receipt|successful))/i;
const LINK_STEP_RE = /\b(click|tap|open|visit|follow)\b[^.]{0,40}\b(link|url|website|site)\b/i;
const CALL_STEP_RE = /\bcall\b[^.]{0,30}\b(number|line)\b[^.]{0,30}\b(in|on|from)\b[^.]{0,20}\bmessage\b/i;
const OWN_ACTION_RE = /\b(send|share|give|enter|provide|update|verify|confirm|reply)\b/i;

export function applyGuards(v: Verdict, text?: string): Verdict {
  const lang = v.language;
  let signs: Sign[] = [...v.signs];
  let steps = v.steps.filter((s) => !LINK_STEP_RE.test(s) || /\b(don'?t|do not|no|never|avoid)\b/i.test(s));
  steps = steps.filter((s) => !CALL_STEP_RE.test(s));

  // 1. If unsure, never "ok".
  let verdict = v.verdict;
  let confidence = v.confidence;
  if (verdict === "ok" && confidence === "low") verdict = "suspicious";

  // 2. Requests for secret details are always a warning sign (and never "ok").
  const sensitiveMatch = text ? findSensitiveRequest(text) : undefined;
  if (sensitiveMatch) {
    const alreadyFlagged = signs.some((s) => SENSITIVE_RE.test(s.quote));
    if (!alreadyFlagged) signs.unshift({ quote: sensitiveMatch, why: forcedSteps.sensitiveSign[lang] });
    if (verdict === "ok") {
      verdict = "suspicious";
      confidence = "medium";
    }
    if (!steps.some((s) => /\b(pin|otp|bvn)\b/i.test(s))) steps.unshift(forcedSteps.neverShare[lang]);
  }

  // 3. Credit alerts always get the "check your bank app" step.
  const isCredit = v.scamType === "fake_alert" || (text ? CREDIT_RE.test(text) : false);
  if (isCredit && !steps.some((s) => /bank app/i.test(s))) {
    steps.unshift(forcedSteps.creditAlert[lang]);
  }

  // 4. Links in a scam or suspicious message: always tell them not to open it.
  const hasLink = text ? /(https?:\/\/|www\.|\b[a-z0-9-]+\.(com|ng|net|org|online|xyz|info|link|site|top|live)\b|bit\.ly)/i.test(text) : false;
  if (hasLink && verdict !== "ok" && !steps.some((s) => /link/i.test(s))) {
    steps.push(forcedSteps.noLinks[lang]);
  }

  // 5. Keep quotes honest: when we have the text, drop signs whose quote isn't in it (keep at least 2).
  if (text) {
    const hay = squash(text);
    const verified = signs.filter((s) => hay.includes(squash(s.quote)));
    if (verified.length >= 2) signs = verified;
  }

  // 6. Never return an empty plan.
  if (steps.length === 0) steps = [forcedSteps.fallbackStep[lang]];
  if (verdict !== "ok" && v.scamType === "none") v = { ...v, scamType: "other" };

  return {
    ...v,
    verdict,
    confidence,
    scamType: verdict === "ok" ? "none" : v.scamType,
    signs: dedupeBy(signs, (s) => squash(s.quote)).slice(0, 4),
    steps: dedupeBy(steps, squash).slice(0, 4),
  };
}

function findSensitiveRequest(text: string): string | undefined {
  // Only flag when the message asks the reader to give/send/enter the detail,
  // not a genuine OTP message that says "do not share".
  const sentences = text.split(/(?<=[.!?\n])\s+/);
  for (const s of sentences) {
    if (!SENSITIVE_RE.test(s)) continue;
    if (/\b(do not|don'?t|never|no)\b[^.]{0,30}\b(share|disclose|give)\b/i.test(s)) continue;
    if (OWN_ACTION_RE.test(s)) return s.trim().slice(0, 120);
  }
  return undefined;
}

export function fallbackVerdict(lang: Lang, text?: string): Verdict {
  const steps: string[] = [forcedSteps.fallbackStep[lang]];
  if (text && CREDIT_RE.test(text)) steps.unshift(forcedSteps.creditAlert[lang]);
  steps.push(forcedSteps.noLinks[lang]);
  return {
    kind: "verdict",
    verdict: "suspicious",
    confidence: "low",
    scamType: "other",
    signs: [{ quote: "—", why: forcedSteps.fallbackSignWhy[lang] }],
    steps: steps.slice(0, 4),
    summary: forcedSteps.fallbackSummary[lang],
    language: lang,
    fallback: true,
  };
}

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9₦]/g, "");
function dedupeBy<T>(arr: T[], key: (x: T) => string): T[] {
  const seen = new Set<string>();
  return arr.filter((x) => {
    const k = key(x);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
