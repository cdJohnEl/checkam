import { z } from "zod";

export const LANGS = ["en", "pcm"] as const;
export type Lang = (typeof LANGS)[number];

export const VERDICTS = ["scam", "suspicious", "ok"] as const;
export type VerdictKind = (typeof VERDICTS)[number];

export const CONFIDENCES = ["high", "medium", "low"] as const;
export type Confidence = (typeof CONFIDENCES)[number];

export const SCAM_TYPES = [
  "fake_alert",
  "phishing",
  "offer_scam",
  "impersonation",
  "other",
  "none",
] as const;
export type ScamType = (typeof SCAM_TYPES)[number];

export const SignSchema = z.object({
  quote: z.string().trim().min(1).max(300),
  why: z.string().trim().min(1).max(400),
});

/** What the model must return when it can judge the message. */
export const ModelVerdictSchema = z.object({
  verdict: z.enum(VERDICTS),
  confidence: z.enum(CONFIDENCES),
  scamType: z.enum(SCAM_TYPES),
  signs: z.array(SignSchema).min(1).max(6),
  steps: z.array(z.string().trim().min(1).max(300)).min(1).max(6),
  summary: z.string().trim().min(1).max(400),
});

/** What the model returns when the input can't be read. */
export const ModelUnreadableSchema = z.object({
  unreadable: z.literal(true),
  message: z.string().trim().min(1).max(400),
});

export const ModelOutputSchema = z.union([ModelVerdictSchema, ModelUnreadableSchema]);

export type Sign = z.infer<typeof SignSchema>;

export type Verdict = {
  kind: "verdict";
  verdict: VerdictKind;
  confidence: Confidence;
  scamType: ScamType;
  signs: Sign[];
  steps: string[];
  summary: string;
  language: Lang;
  /** True when the AI failed and we're showing the safe fallback. */
  fallback?: boolean;
};

export type Unreadable = {
  kind: "unreadable";
  message: string;
  language: Lang;
};

export type AnalysisResult = Verdict | Unreadable;

export type CheckInput = {
  text?: string;
  /** Base64 data URL (data:image/jpeg;base64,...) */
  image?: string;
  language: Lang;
};

export type Channel = "web" | "telegram";
export type InputKind = "text" | "image" | "both";

/** Shape returned by POST /api/check */
export type CheckResponse =
  | { ok: true; result: AnalysisResult; checkId: string | null }
  | { ok: false; error: string; code: "rate_limited" | "bad_input" | "server_error" };
