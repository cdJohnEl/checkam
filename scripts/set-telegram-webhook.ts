/**
 * Points your Telegram bot at the deployed webhook and sets the command menu.
 *   npm run telegram:setup -- https://your-app.vercel.app
 */
const base = (process.argv[2] || process.env.NEXT_PUBLIC_SITE_URL || "").replace(/\/$/, "");
const token = process.env.TELEGRAM_BOT_TOKEN;
const secret = process.env.TELEGRAM_WEBHOOK_SECRET;

async function call(method: string, body: unknown) {
  const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  console.log(method, data.ok ? "ok" : data.description);
}

async function main() {
  if (!base.startsWith("https://") || !token || !secret) {
    console.error("Need: https URL argument (or NEXT_PUBLIC_SITE_URL), TELEGRAM_BOT_TOKEN and TELEGRAM_WEBHOOK_SECRET.");
    process.exit(1);
  }
  await call("setWebhook", {
    url: `${base}/api/telegram`,
    secret_token: secret,
    allowed_updates: ["message", "callback_query"],
    drop_pending_updates: true,
  });
  await call("setMyCommands", {
    commands: [
      { command: "start", description: "What CheckAm does" },
      { command: "help", description: "How to check a message" },
      { command: "lang", description: "English or Pidgin" },
    ],
  });
  await call("setMyDescription", {
    description: "Forward any message or screenshot. CheckAm tells you if it's a scam, in English or Pidgin.",
  });
}

main();
