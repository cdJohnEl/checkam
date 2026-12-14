import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { runCheck } from "@/lib/check-service";
import { getChatLang, rateLimit, setChatLang } from "@/lib/store";
import {
  chooseLangText,
  downloadAsDataUrl,
  formatResult,
  helpText,
  langChangedText,
  langKeyboard,
  rateLimitedText,
  sendMessage,
  tg,
  unsupportedText,
  welcomeText,
  type TgMessage,
  type TgUpdate,
} from "@/lib/telegram";
import type { Lang } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(req: NextRequest) {
  if (!validSecret(req.headers.get("x-telegram-bot-api-secret-token"))) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  const update = (await req.json().catch(() => null)) as TgUpdate | null;
  if (!update) return NextResponse.json({ ok: true });

  try {
    if (update.callback_query) await handleCallback(update.callback_query);
    else if (update.message) await handleMessage(update.message);
  } catch (err) {
    console.error("[telegram] handler error:", err);
  }
  // Always 200 so Telegram doesn't retry the same update.
  return NextResponse.json({ ok: true });
}

function validSecret(got: string | null): boolean {
  const want = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!want || !got) return false;
  const a = Buffer.from(got);
  const b = Buffer.from(want);
  return a.length === b.length && timingSafeEqual(a, b);
}

async function langFor(chatId: number): Promise<Lang> {
  return (await getChatLang(chatId)) ?? "en";
}

async function handleCallback(cb: NonNullable<TgUpdate["callback_query"]>) {
  const chatId = cb.message?.chat.id;
  const lang = cb.data === "lang:pcm" ? "pcm" : cb.data === "lang:en" ? "en" : null;
  if (!chatId || !lang) {
    await tg("answerCallbackQuery", { callback_query_id: cb.id });
    return;
  }
  await setChatLang(chatId, lang);
  await tg("answerCallbackQuery", { callback_query_id: cb.id, text: lang === "pcm" ? "Pidgin" : "English" });
  if (cb.message) {
    await tg("editMessageText", {
      chat_id: chatId,
      message_id: cb.message.message_id,
      text: langChangedText(lang),
      reply_markup: langKeyboard(lang),
    });
  }
}

async function handleMessage(msg: TgMessage) {
  const chatId = msg.chat.id;
  // Only answer in private chats: groups would leak other people's messages to the AI.
  if (msg.chat.type !== "private") return;

  const text = (msg.text ?? msg.caption ?? "").trim();
  const lang = await langFor(chatId);

  // Commands
  if (!msg.forward_origin && text.startsWith("/")) {
    const [cmd, arg] = text.split(/\s+/);
    const name = cmd.split("@")[0].toLowerCase();
    if (name === "/start") return void (await sendMessage(chatId, welcomeText(lang)));
    if (name === "/help") return void (await sendMessage(chatId, helpText(lang)));
    if (name === "/lang") {
      const pick = arg?.toLowerCase();
      if (pick === "pcm" || pick === "pidgin" || pick === "en" || pick === "english") {
        const next: Lang = pick.startsWith("p") ? "pcm" : "en";
        await setChatLang(chatId, next);
        return void (await sendMessage(chatId, langChangedText(next)));
      }
      return void (await sendMessage(chatId, chooseLangText(lang), { reply_markup: langKeyboard(lang) }));
    }
  }

  // Find an image: a photo, or an image sent as a file.
  let image: string | null = null;
  if (msg.photo?.length) {
    const best = [...msg.photo].reverse().find((p) => (p.file_size ?? 0) < 3_000_000) ?? msg.photo[0];
    image = await downloadAsDataUrl(best.file_id, "image/jpeg");
  } else if (msg.document?.mime_type?.startsWith("image/")) {
    image = await downloadAsDataUrl(msg.document.file_id, msg.document.mime_type);
  }

  if (!text && !image) return void (await sendMessage(chatId, unsupportedText(lang)));

  const limit = await rateLimit(`tg:${chatId}`);
  if (!limit.ok) return void (await sendMessage(chatId, rateLimitedText(lang)));

  await tg("sendChatAction", { chat_id: chatId, action: "typing" });
  const { result } = await runCheck({ text: text || undefined, image: image ?? undefined, language: lang }, "telegram");
  await sendMessage(chatId, formatResult(result), {
    reply_parameters: { message_id: msg.message_id, allow_sending_without_reply: true },
  });
}
