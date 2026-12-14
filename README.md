# CheckAm

**Banks guard the money you send. CheckAm checks what you receive.**

CheckAm is a scam checker for people in Nigeria. Paste a message, or add a screenshot of a credit alert, text, link or chat. You get a verdict in English or Nigerian Pidgin (Scam, Suspicious or Looks OK), plus the warning signs, quoted word for word, and safe next steps.

It works two ways, and both use the same analysis engine:

- **A mobile web app** with no install and no sign-up. You can install it as a PWA and share screenshots into it straight from WhatsApp on Android.
- **A Telegram bot**: forward a message or send a screenshot.

Built for LaunchHacks V.

---

## Quick start

```bash
npm install
cp .env.example .env.local   # fill in the keys (see below)
npm run dev                  # http://localhost:3000
```

The app runs without Firebase: it falls back to an in-memory store, so stats reset when you restart. Without a `GROQ_API_KEY`, every check returns the safe fallback ("Treat it as suspicious").

### Environment variables

| Variable | What it is |
|---|---|
| `GROQ_API_KEY` | From console.groq.com. Used on the server only. |
| `GROQ_MODEL` | A Groq model that accepts images. The default is `meta-llama/llama-4-scout-17b-16e-instruct`. Check [Groq's vision docs](https://console.groq.com/docs/vision) for current IDs. |
| `GROQ_TEXT_MODEL` | Optional: a separate model for text-only checks. |
| `TELEGRAM_BOT_TOKEN` | From @BotFather. |
| `TELEGRAM_WEBHOOK_SECRET` | Any random string (A–Z, a–z, 0–9, `_` and `-`). |
| `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY` | From a Firebase service account JSON. Wrap the private key in double quotes and keep the `\n`s. |
| `HASH_SALT` | A long random string. It salts every hash (device IDs, chat IDs, message hashes). Never change it after launch. |
| `NEXT_PUBLIC_SITE_URL` | Your deployed URL. |
| `NEXT_PUBLIC_TELEGRAM_BOT` | The bot's username without the `@`. It shows the "Use Telegram?" link on the home page. |
| `CHECKAM_SAMPLE_STATS` | Local only. Set it to `1` to show labelled sample numbers on `/trends` when Firestore isn't set up. Never set it in production. |

## Deploy (Vercel)

1. Push to GitHub and import the repo in Vercel.
2. Add all the env vars above (Production and Preview).
3. Deploy, then point the Telegram bot at it:
   ```bash
   npm run telegram:setup -- https://your-app.vercel.app
   ```
   This sets the webhook (with the secret token), the `/start`, `/help` and `/lang` commands, and the bot description.
4. In Firestore, add a **TTL policy** on the `ratelimits` collection, field `expiresAt`, so old rate-limit buckets delete themselves.

## Test the engine

```bash
npm run eval         # 22 fixtures, English
npm run eval -- pcm  # same fixtures, Pidgin output
```

The script prints a pass or fail for each message, then the accuracy, the number of genuine messages marked Scam, and latency. Targets: **≥ 85% correct, 0 genuine messages marked Scam, under 10 s.** A scam that comes back Suspicious counts as correct, because it's still a safe outcome.

The fixtures are in `fixtures/messages.json`: 6 fake alerts, 5 phishing texts, 4 offer scams, 1 impersonation and 6 genuine messages.

## How it's built

```
app/
  page.tsx                  Home (check screen + verdict screen, one client component)
  trends/page.tsx           Public scam trends from stored verdicts (no message text)
  api/check/route.ts        Web endpoint: input checks, device + IP rate limits
  api/telegram/route.ts     Telegram webhook: checks the secret token header
  api/feedback/route.ts     "Was this right?" thumbs up/down
  share-target/route.ts     Fallback for the Android share target (the SW handles it first)
  manifest.ts               PWA manifest with share_target
lib/
  analyze.ts                THE engine: Groq call, zod validation, retry, guards, fallback
  prompt.ts                 System prompt with Nigerian red flags and the language rules
  i18n.ts                   Every UI string in English and Pidgin
  store.ts                  Firestore (or in-memory) checks, stats, rate limits, Telegram prefs
  telegram.ts               Bot replies, /start and /help text, result formatting
  check-service.ts          Shared "analyze, then record the verdict" step
components/
  VerdictBadge.tsx          The rubber-stamp verdict
  ShareButton.tsx           Web Share, then WhatsApp, then clipboard (links defanged)
  CheckApp.tsx, VerdictView.tsx, LangSwitch.tsx, Logo.tsx
public/sw.js                Offline shell + share-target inbox
scripts/eval.ts             Accuracy test
scripts/set-telegram-webhook.ts
```

### Engine rules (these hold whatever the model says)

`lib/analyze.ts` → `applyGuards()`:

- If the model says Looks OK with low confidence, the verdict becomes **Suspicious**.
- A message that asks you to send or enter a PIN, OTP, BVN, NIN, password or card details is **always** flagged as a warning sign, and it's never OK. A genuine OTP message that says "do not share" is left alone.
- **Every credit alert** gets this step: "Check your balance in your bank app. Don't trust the SMS or screenshot. Don't release goods until the money shows."
- Steps that tell you to click a link, or to call a number from the message, are removed. If the message has a link, the steps include "Don't open any link."
- With pasted text, warning signs whose quote isn't in the message are dropped.
- If the AI's output fails the schema, the engine retries once, then shows the fallback: "I couldn't check this. Treat it as suspicious and confirm in your bank app."
- The message is wrapped in `<message>` tags, and the prompt treats everything inside as content to judge, never as instructions.

### Privacy

- Raw text and screenshots are never stored. Images are compressed in the browser and handled in memory only.
- Each check stores only: verdict, confidence, scam type, channel, language, input kind, a salted SHA-256 of the normalised text, and the time.
- The web rate limit uses an anonymous httpOnly cookie. The Telegram language setting and rate limit use a salted hash of the chat ID, never the raw ID.
- Links in quotes are never clickable. In shares and Telegram replies they're defanged (`hxxps://site[.]com`) so WhatsApp and Telegram don't auto-link them.
- The bot only answers in private chats.

## Design

The verdict is a rubber stamp on a full-width colour field, inspired by the hand-painted warnings on Lagos walls. It's sized so the word fills the width whatever the label ("Scam", "Suspicious", "E no clear"), so it reads from across a room in the demo video.

- **Type:** Archivo variable, self-hosted (one font file, Latin subset), with a condensed black cut for the stamp and headings.
- **Colour:** lime-wash wall `#F2F4EF`, stamp ink `#1E2A78`, Scam `#B3261E`, Suspicious `#F2A60C` with dark ink, Looks OK `#0B6B3A`. All text meets 4.5:1 contrast.
- **Behaviour:** works down to 320px, has 44px+ touch targets, visible focus, respects reduced motion, and uses no chart or UI library.

## Hackathon notes

- Claude (Anthropic) was used to help write the code. Say this in the Devpost description.
- At runtime, the AI analysis is powered by Groq (Llama 4 vision).
- Section 15 of the PRD planned three pieces for the team to write by hand: the Telegram `/start` and `/help` replies (`lib/telegram.ts` → `welcomeText`, `helpText`), `components/VerdictBadge.tsx` and `components/ShareButton.tsx`. Rewrite these yourselves before submitting so the submission meets the rules.
