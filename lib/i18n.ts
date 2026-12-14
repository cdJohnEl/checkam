import type { Confidence, Lang, ScamType, VerdictKind } from "./types";

/**
 * Every fixed string in the product, in English and Nigerian Pidgin.
 * Pidgin is written to sound like a person, not a translation. Read it out loud when you edit.
 */
export const copy = {
  en: {
    tagline: "Check any message before you act on it.",
    heroTitle: "Got a message you're not sure about?",
    heroBody: "Paste it or add a screenshot. We'll tell you if it looks like a scam.",
    inputLabel: "Paste the message",
    inputPlaceholder: "e.g. Acct: 0123***890  Amt: NGN50,000.00 CR  Desc: TRANSFER FROM…",
    addScreenshot: "Add screenshot",
    changeScreenshot: "Change screenshot",
    removeScreenshot: "Remove screenshot",
    screenshotAdded: "Screenshot added",
    checkButton: "Check am",
    checking: "Checking…",
    checkingSlow: "Still checking. Slow network?",
    privacyNote: "We don't keep your message or screenshot.",
    needInput: "Paste a message or add a screenshot first.",
    imageTooBig: "That picture is over 5 MB. Try a smaller screenshot.",
    imageWrongType: "Use a JPG or PNG screenshot.",
    imageReadFail: "We couldn't open that picture. Try another one, or paste the text.",
    rateLimited: "You've done a lot of checks. Wait a minute and try again.",
    networkError: "We couldn't reach CheckAm. Check your data connection and try again.",
    languageLabel: "Language",
    verdictLabel: { scam: "Scam", suspicious: "Suspicious", ok: "Looks OK" } as Record<VerdictKind, string>,
    confidenceLabel: {
      high: "High confidence",
      medium: "Medium confidence",
      low: "Low confidence",
    } as Record<Confidence, string>,
    signsTitle: "Warning signs",
    noSignsOk: "What we checked",
    stepsTitle: "What to do now",
    shareButton: "Warn family",
    shareCopied: "Copied. Paste it in WhatsApp.",
    checkAnother: "Check another message",
    feedbackQuestion: "Was this right?",
    feedbackYes: "Yes",
    feedbackNo: "No",
    feedbackThanks: "Thanks. This helps us get better.",
    disclaimer:
      "CheckAm can make mistakes. When in doubt, call your bank on the number printed on your card.",
    fallbackNote: "Our checker had a problem, so we're playing it safe.",
    unreadableTitle: "We can't read this",
    trendsLink: "Scam trends this week",
    aboutLink: "How it works",
    sharedFromApp: "Shared into CheckAm. Tap Check am.",
    telegramCta: "Use Telegram? Forward messages to our bot.",
    shareIntro: "I checked this message on CheckAm:",
    shareOutro: "Check yours at",
  },
  pcm: {
    tagline: "Check any message before you do anything.",
    heroTitle: "Message dey worry you?",
    heroBody: "Paste am or add screenshot. We go tell you if e be scam.",
    inputLabel: "Paste the message",
    inputPlaceholder: "e.g. Acct: 0123***890  Amt: NGN50,000.00 CR  Desc: TRANSFER FROM…",
    addScreenshot: "Add screenshot",
    changeScreenshot: "Change screenshot",
    removeScreenshot: "Comot screenshot",
    screenshotAdded: "Screenshot don enter",
    checkButton: "Check am",
    checking: "We dey check…",
    checkingSlow: "We still dey check. Network slow?",
    privacyNote: "We no dey keep your message or screenshot.",
    needInput: "Paste message or add screenshot first.",
    imageTooBig: "That picture pass 5 MB. Try smaller screenshot.",
    imageWrongType: "Na JPG or PNG screenshot we fit check.",
    imageReadFail: "We no fit open that picture. Try another one, or paste the text.",
    rateLimited: "You don check plenty. Wait small, then try again.",
    networkError: "We no fit reach CheckAm. Check your data, then try again.",
    languageLabel: "Language",
    verdictLabel: { scam: "Scam", suspicious: "E no clear", ok: "E look OK" } as Record<VerdictKind, string>,
    confidenceLabel: {
      high: "We sure well well",
      medium: "We sure small",
      low: "We no too sure",
    } as Record<Confidence, string>,
    signsTitle: "Wetin make us suspect",
    noSignsOk: "Wetin we check",
    stepsTitle: "Wetin you go do now",
    shareButton: "Warn your people",
    shareCopied: "E don copy. Paste am for WhatsApp.",
    checkAnother: "Check another message",
    feedbackQuestion: "We talk am correct?",
    feedbackYes: "Yes",
    feedbackNo: "No",
    feedbackThanks: "Thank you. E go help us improve.",
    disclaimer:
      "CheckAm fit make mistake. If you no sure, call your bank with the number wey dey your card.",
    fallbackNote: "Our checker get wahala, so we dey play am safe.",
    unreadableTitle: "We no fit read this one",
    trendsLink: "Scam wey dey go round this week",
    aboutLink: "How e dey work",
    sharedFromApp: "E don enter CheckAm. Press Check am.",
    telegramCta: "You dey use Telegram? Forward message give our bot.",
    shareIntro: "I check this message for CheckAm:",
    shareOutro: "Check your own for",
  },
} as const;

export type Copy = (typeof copy)["en"];
export const t = (lang: Lang): Copy => copy[lang] as unknown as Copy;

export const scamTypeLabel: Record<Lang, Record<ScamType, string>> = {
  en: {
    fake_alert: "Fake credit alert",
    phishing: "Phishing (BVN, NIN, account blocked)",
    offer_scam: "Fake job, loan or investment",
    impersonation: "Someone pretending",
    other: "Other scam",
    none: "Not a scam",
  },
  pcm: {
    fake_alert: "Fake credit alert",
    phishing: "Dem wan collect your details",
    offer_scam: "Fake job, loan or investment",
    impersonation: "Person wey dey pretend",
    other: "Other scam",
    none: "No be scam",
  },
};

/** Safe steps that the engine forces into results. */
export const forcedSteps = {
  creditAlert: {
    en: "Check your balance in your bank app. Don't trust the SMS or screenshot. Don't release goods until the money shows.",
    pcm: "Check your balance for your bank app. No trust the SMS or screenshot. No release goods until the money show.",
  },
  neverShare: {
    en: "Never share your PIN, OTP, BVN, password or card details with anyone. Your bank will never ask.",
    pcm: "No ever give anybody your PIN, OTP, BVN, password or card details. Your bank no go ever ask you.",
  },
  noLinks: {
    en: "Don't open any link in the message. Use your bank's official app or the number on your card.",
    pcm: "No open any link wey dey the message. Use your bank official app or the number wey dey your card.",
  },
  sensitiveSign: {
    en: "It asks for secret details. No real bank, employer or agency asks for these by message.",
    pcm: "E dey ask for your secret details. No real bank, work or government office go ask for am by message.",
  },
  fallbackSummary: {
    en: "I couldn't check this. Treat it as suspicious and confirm in your bank app.",
    pcm: "I no fit check this one. Treat am like say e no clear, and confirm for your bank app.",
  },
  fallbackStep: {
    en: "Confirm directly with the person or company, using a number you already trust.",
    pcm: "Confirm with the person or company direct, with number wey you don trust before.",
  },
  fallbackSignWhy: {
    en: "We couldn't finish the check, so we can't say this is safe.",
    pcm: "We no fit finish the check, so we no fit talk say e safe.",
  },
  unreadable: {
    en: "I can't read this. Try a clearer screenshot, or copy and paste the message text.",
    pcm: "I no fit read this one. Try clearer screenshot, or copy the message paste am.",
  },
} as const;
