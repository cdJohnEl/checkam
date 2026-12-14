import { createHash, randomUUID } from "node:crypto";
import type { Firestore } from "firebase-admin/firestore";
import type { Channel, Confidence, InputKind, Lang, ScamType, VerdictKind } from "./types";

/**
 * Storage for verdict records, daily stats, rate limits and Telegram language prefs.
 * Uses Firestore when FIREBASE_* env vars are set, otherwise an in-memory store (local dev only).
 *
 * Privacy: we never store message text, images, phone/account numbers or raw Telegram IDs.
 */

export type CheckRecord = {
  verdict: VerdictKind;
  confidence: Confidence;
  scamType: ScamType;
  channel: Channel;
  language: Lang;
  inputKind: InputKind;
  contentHash: string | null;
};

export type DayStats = {
  date: string; // YYYY-MM-DD (Lagos)
  total: number;
  verdict: Partial<Record<VerdictKind, number>>;
  scamType: Partial<Record<ScamType, number>>;
  channel: Partial<Record<Channel, number>>;
};

export function hash(value: string): string {
  const salt = process.env.HASH_SALT || "checkam-dev-salt";
  return createHash("sha256").update(salt).update("|").update(value).digest("hex");
}

/** SHA-256 of the normalised text, used to count repeats without keeping the text. */
export function contentHash(text: string | undefined): string | null {
  if (!text) return null;
  const norm = text.toLowerCase().replace(/\s+/g, " ").replace(/[^\p{L}\p{N} ]/gu, "").trim();
  return norm ? hash(`content:${norm}`) : null;
}

/** Date string in Lagos time (UTC+1, no DST). */
export function lagosDate(d = new Date()): string {
  return new Date(d.getTime() + 60 * 60 * 1000).toISOString().slice(0, 10);
}

// ---------------------------------------------------------------------------
// Firestore setup
// ---------------------------------------------------------------------------

let dbPromise: Promise<Firestore | null> | null = null;

function getDb(): Promise<Firestore | null> {
  if (dbPromise) return dbPromise;
  dbPromise = (async () => {
    const projectId = process.env.FIREBASE_PROJECT_ID;
    const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
    const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");
    if (!projectId || !clientEmail || !privateKey) {
      if (process.env.NODE_ENV === "production") {
        console.warn("[store] FIREBASE_* not set: using in-memory store. Stats will not persist.");
      }
      return null;
    }
    const { initializeApp, getApps, cert } = await import("firebase-admin/app");
    const { getFirestore } = await import("firebase-admin/firestore");
    const app = getApps()[0] ?? initializeApp({ credential: cert({ projectId, clientEmail, privateKey }) });
    return getFirestore(app);
  })();
  return dbPromise;
}

// ---------------------------------------------------------------------------
// In-memory fallback (dev)
// ---------------------------------------------------------------------------

type Mem = {
  checks: Map<string, CheckRecord & { createdAt: number; feedback: string }>;
  stats: Map<string, DayStats>;
  limits: Map<string, { count: number; expires: number }>;
  prefs: Map<string, Lang>;
};
const g = globalThis as unknown as { __checkamMem?: Mem };
const mem: Mem = (g.__checkamMem ??= {
  checks: new Map(),
  stats: new Map(),
  limits: new Map(),
  prefs: new Map(),
});

// ---------------------------------------------------------------------------
// Checks + stats
// ---------------------------------------------------------------------------

export async function recordCheck(rec: CheckRecord): Promise<string | null> {
  try {
    const db = await getDb();
    const date = lagosDate();
    if (!db) {
      const id = randomUUID();
      mem.checks.set(id, { ...rec, createdAt: Date.now(), feedback: "" });
      const s = mem.stats.get(date) ?? { date, total: 0, verdict: {}, scamType: {}, channel: {} };
      s.total++;
      s.verdict[rec.verdict] = (s.verdict[rec.verdict] ?? 0) + 1;
      s.scamType[rec.scamType] = (s.scamType[rec.scamType] ?? 0) + 1;
      s.channel[rec.channel] = (s.channel[rec.channel] ?? 0) + 1;
      mem.stats.set(date, s);
      return id;
    }
    const { FieldValue } = await import("firebase-admin/firestore");
    const ref = db.collection("checks").doc();
    const batch = db.batch();
    batch.set(ref, { ...rec, createdAt: FieldValue.serverTimestamp(), feedback: "" });
    batch.set(
      db.collection("stats").doc(date),
      {
        date,
        total: FieldValue.increment(1),
        verdict: { [rec.verdict]: FieldValue.increment(1) },
        scamType: { [rec.scamType]: FieldValue.increment(1) },
        channel: { [rec.channel]: FieldValue.increment(1) },
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true },
    );
    await batch.commit();
    return ref.id;
  } catch (err) {
    console.error("[store] recordCheck failed:", (err as Error).message);
    return null;
  }
}

export async function setFeedback(checkId: string, value: "up" | "down"): Promise<boolean> {
  try {
    const db = await getDb();
    if (!db) {
      const c = mem.checks.get(checkId);
      if (!c || c.feedback) return false;
      c.feedback = value;
      return true;
    }
    const ref = db.collection("checks").doc(checkId);
    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      if (!snap.exists || snap.get("feedback")) return false;
      tx.update(ref, { feedback: value });
      return true;
    });
  } catch (err) {
    console.error("[store] setFeedback failed:", (err as Error).message);
    return false;
  }
}

/** Stats for the last `days` days (Lagos time), oldest first, missing days filled with zeros. */
export async function getRecentStats(days = 7): Promise<DayStats[] & { sample?: boolean }> {
  const dates: string[] = [];
  for (let i = days - 1; i >= 0; i--) dates.push(lagosDate(new Date(Date.now() - i * 86_400_000)));
  const empty = (date: string): DayStats => ({ date, total: 0, verdict: {}, scamType: {}, channel: {} });
  try {
    const db = await getDb();
    if (!db) {
      if (process.env.CHECKAM_SAMPLE_STATS === "1") return Object.assign(dates.map(sampleDay), { sample: true });
      return dates.map((d) => mem.stats.get(d) ?? empty(d));
    }
    const snaps = await db.getAll(...dates.map((d) => db.collection("stats").doc(d)));
    return snaps.map((s, i) => (s.exists ? ({ ...empty(dates[i]), ...(s.data() as Partial<DayStats>) } as DayStats) : empty(dates[i])));
  } catch (err) {
    console.error("[store] getRecentStats failed:", (err as Error).message);
    return dates.map(empty);
  }
}

// ---------------------------------------------------------------------------
// Rate limiting: ~10 per minute and 100 per day per device or Telegram chat.
// ---------------------------------------------------------------------------

export const LIMITS = { perMinute: 10, perDay: 100 };

export async function rateLimit(key: string): Promise<{ ok: boolean; retryAfter?: number }> {
  const k = hash(`rl:${key}`).slice(0, 32);
  const now = Date.now();
  const minuteBucket = Math.floor(now / 60_000);
  const dayBucket = lagosDate();
  const windows = [
    { id: `${k}_m${minuteBucket}`, limit: LIMITS.perMinute, ttl: 60_000, retry: 60 - Math.floor((now % 60_000) / 1000) },
    { id: `${k}_d${dayBucket}`, limit: LIMITS.perDay, ttl: 86_400_000, retry: 3600 },
  ];
  try {
    const db = await getDb();
    if (!db) {
      for (const [id, v] of mem.limits) if (v.expires < now) mem.limits.delete(id);
      for (const w of windows) {
        const cur = mem.limits.get(w.id) ?? { count: 0, expires: now + w.ttl };
        if (cur.count >= w.limit) return { ok: false, retryAfter: w.retry };
      }
      for (const w of windows) {
        const cur = mem.limits.get(w.id) ?? { count: 0, expires: now + w.ttl };
        cur.count++;
        mem.limits.set(w.id, cur);
      }
      return { ok: true };
    }
    const { Timestamp } = await import("firebase-admin/firestore");
    return await db.runTransaction(async (tx) => {
      const refs = windows.map((w) => db.collection("ratelimits").doc(w.id));
      const snaps = await Promise.all(refs.map((r) => tx.get(r)));
      for (let i = 0; i < windows.length; i++) {
        if ((snaps[i].get("count") ?? 0) >= windows[i].limit) return { ok: false, retryAfter: windows[i].retry };
      }
      refs.forEach((r, i) =>
        tx.set(r, {
          count: (snaps[i].get("count") ?? 0) + 1,
          // Set a Firestore TTL policy on this field to auto-delete old buckets.
          expiresAt: Timestamp.fromMillis(now + windows[i].ttl + 60_000),
        }),
      );
      return { ok: true };
    });
  } catch (err) {
    // Fail open: a storage hiccup shouldn't block someone checking a scam.
    console.error("[store] rateLimit failed:", (err as Error).message);
    return { ok: true };
  }
}

// ---------------------------------------------------------------------------
// Telegram language preference, keyed by a salted hash of the chat ID.
// ---------------------------------------------------------------------------

export async function getChatLang(chatId: number): Promise<Lang | null> {
  const id = hash(`tg:${chatId}`).slice(0, 40);
  try {
    const db = await getDb();
    if (!db) return mem.prefs.get(id) ?? null;
    const snap = await db.collection("tgprefs").doc(id).get();
    const v = snap.get("language");
    return v === "en" || v === "pcm" ? v : null;
  } catch {
    return null;
  }
}

export async function setChatLang(chatId: number, lang: Lang): Promise<void> {
  const id = hash(`tg:${chatId}`).slice(0, 40);
  try {
    const db = await getDb();
    if (!db) {
      mem.prefs.set(id, lang);
      return;
    }
    await db.collection("tgprefs").doc(id).set({ language: lang });
  } catch (err) {
    console.error("[store] setChatLang failed:", (err as Error).message);
  }
}

/** Sample numbers for local layout checks only (CHECKAM_SAMPLE_STATS=1 without Firestore). Labelled on the page. */
function sampleDay(date: string, i: number): DayStats {
  const n = [14, 22, 19, 31, 27, 40, 36][i % 7];
  return {
    date,
    total: n,
    verdict: { scam: Math.round(n * 0.48), suspicious: Math.round(n * 0.27), ok: n - Math.round(n * 0.48) - Math.round(n * 0.27) },
    scamType: { fake_alert: Math.round(n * 0.31), phishing: Math.round(n * 0.22), offer_scam: Math.round(n * 0.14), impersonation: Math.round(n * 0.06), other: Math.round(n * 0.02) },
    channel: { web: Math.round(n * 0.7), telegram: n - Math.round(n * 0.7) },
  };
}
