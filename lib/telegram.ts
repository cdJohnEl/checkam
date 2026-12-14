import { scamTypeLabel, t } from "./i18n";
import type { AnalysisResult, Lang } from "./types";
import { defang } from "./defang";
export { defang };

const API = "https://api.telegram.org";

export type TgUpdate = {
  update_id: number;
  message?: TgMessage;
  callback_query?: { id: string; data?: string; message?: TgMessage; from: { id: number } };
};
export type TgMessage = {
  message_id: number;
  chat: { id: number; type: string };
  text?: string;
  caption?: string;
  photo?: { file_id: string; file_size?: number; width: number; height: number }[];
  document?: { file_id: string; mime_type?: string; file_size?: number };
  forward_origin?: unknown;
};

export async function tg<T = unknown>(method: string, payload: Record<string, unknown>): Promise<T | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) throw new Error("TELEGRAM_BOT_TOKEN is not set");
  const res = await fetch(`${API}/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  const data = (await res.json().catch(() => null)) as { ok: boolean; result?: T; description?: string } | null;
  if (!data?.ok) {
    console.error(`[telegram] ${method} failed:`, data?.description);
    return null;
  }
  return data.result ?? null;
}

export const sendMessage = (chatId: number, text: string, extra: Record<string, unknown> = {}) =>
  tg("sendMessage", {
    chat_id: chatId,
    text,
    parse_mode: "HTML",
    link_preview_options: { is_disabled: true },
    ...extra,
  });

/** Downloads a Telegram file and returns it as a data URL (in memory only). */
export async function downloadAsDataUrl(fileId: string, mime = "image/jpeg"): Promise<string | null> {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const file = await tg<{ file_path?: string; file_size?: number }>("getFile", { file_id: fileId });
  if (!file?.file_path) return null;
  if (file.file_size && file.file_size > 3_000_000) return null;
  const res = await fetch(`${API}/file/bot${token}/${file.file_path}`);
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  const type = mime === "image/png" ? "image/png" : mime === "image/webp" ? "image/webp" : "image/jpeg";
  return `data:${type};base64,${buf.toString("base64")}`;
}

export const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const BADGE: Record<string, string> = { scam: "🔴", suspicious: "🟠", ok: "🟢" };

export function formatResult(r: AnalysisResult): string {
  const c = t(r.language);
  if (r.kind === "unreadable") return `<b>${esc(c.unreadableTitle)}</b>\n\n${esc(r.message)}`;

  const lines: string[] = [];
  lines.push(`${BADGE[r.verdict]} <b>${esc(c.verdictLabel[r.verdict].toUpperCase())}</b>  ·  ${esc(c.confidenceLabel[r.confidence])}`);
  if (r.verdict !== "ok") lines.push(`<i>${esc(scamTypeLabel[r.language][r.scamType])}</i>`);
  lines.push("", esc(r.summary));
  if (r.fallback) lines.push("", `<i>${esc(c.fallbackNote)}</i>`);

  const signs = r.signs.filter((s) => s.quote !== "—");
  if (signs.length) {
    lines.push("", `<b>${esc(r.verdict === "ok" ? c.noSignsOk : c.signsTitle)}</b>`);
    for (const s of signs) lines.push(`• “${esc(defang(s.quote))}”\n   ${esc(s.why)}`);
  }
  lines.push("", `<b>${esc(c.stepsTitle)}</b>`);
  r.steps.forEach((s, i) => lines.push(`${i + 1}. ${esc(defang(s))}`));
  lines.push("", `<i>${esc(c.disclaimer)}</i>`);
  return lines.join("\n");
}

export const langKeyboard = (current: Lang) => ({
  inline_keyboard: [
    [
      { text: `${current === "en" ? "✓ " : ""}English`, callback_data: "lang:en" },
      { text: `${current === "pcm" ? "✓ " : ""}Pidgin`, callback_data: "lang:pcm" },
    ],
  ],
});

// ---------------------------------------------------------------------------
// /start and /help replies (hand-written).
// ---------------------------------------------------------------------------

export function welcomeText(lang: Lang): string {
  if (lang === "pcm") {
    return [
      "<b>Welcome to CheckAm 👋</b>",
      "",
      "Message dey worry you? Forward am give me, or send screenshot. I go tell you if e be scam, wetin make am suspect, and wetin you go do.",
      "",
      "I fit check:",
      "• Credit alert wey buyer show you",
      "• Message wey talk say your BVN or account don block",
      "• Job, loan or investment wey too sweet",
      "• Person wey dey claim say e be bank or your family",
      "",
      "Use /lang to change language.",
      "",
      "<i>I no dey keep your message. I no go ever ask for your PIN, OTP or BVN.</i>",
    ].join("\n");
  }
  return [
    "<b>Welcome to CheckAm 👋</b>",
    "",
    "Not sure about a message? Forward it to me, or send a screenshot. I'll tell you if it looks like a scam, show you the warning signs, and tell you what to do next.",
    "",
    "I can check:",
    "• A credit alert or transfer screenshot from a buyer",
    "• Texts saying your BVN or account is blocked",
    "• Job, loan or investment offers",
    "• Someone claiming to be your bank or a relative",
    "",
    "Use /lang to switch to Pidgin.",
    "",
    "<i>I don't keep your messages. I will never ask for your PIN, OTP or BVN.</i>",
  ].join("\n");
}

export function helpText(lang: Lang): string {
  if (lang === "pcm") {
    return [
      "<b>How to use CheckAm</b>",
      "",
      "1. Forward the message give me, or copy am paste here.",
      "2. Or send screenshot (as photo).",
      "3. Wait small. I go reply with Scam, E no clear, or E be like say e dey OK.",
      "",
      "/lang — change language (English or Pidgin)",
      "/help — show this message",
      "",
      "Remember: for any credit alert, na your bank app balance be the real proof. No release goods until money show.",
      "",
      "<i>CheckAm fit make mistake. If you no sure, call your bank with the number wey dey your card.</i>",
    ].join("\n");
  }
  return [
    "<b>How to use CheckAm</b>",
    "",
    "1. Forward the message to me, or copy and paste it here.",
    "2. Or send a screenshot (as a photo).",
    "3. Give me a few seconds. I'll reply with Scam, Suspicious or Looks OK.",
    "",
    "/lang — switch language (English or Pidgin)",
    "/help — show this message",
    "",
    "Remember: for any credit alert, your bank app balance is the only real proof. Don't release goods until the money shows.",
    "",
    "<i>CheckAm can make mistakes. When in doubt, call your bank on the number printed on your card.</i>",
  ].join("\n");
}

export function langChangedText(lang: Lang): string {
  return lang === "pcm" ? "Oya, I go dey talk Pidgin from now. Send the message make I check am." : "Done. I'll reply in English from now. Send a message to check.";
}

export function chooseLangText(lang: Lang): string {
  return lang === "pcm" ? "Which language you want?" : "Which language do you want?";
}

export function rateLimitedText(lang: Lang): string {
  return t(lang).rateLimited;
}

export function unsupportedText(lang: Lang): string {
  return lang === "pcm"
    ? "Send me text or screenshot (photo). I no fit check voice note, video or sticker."
    : "Send me text or a screenshot (photo). I can't check voice notes, videos or stickers.";
}
