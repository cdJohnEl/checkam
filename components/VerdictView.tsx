"use client";
import { useState } from "react";
import { scamTypeLabel, t } from "@/lib/i18n";
import type { AnalysisResult, Lang } from "@/lib/types";
import { ShareButton } from "./ShareButton";
import { VerdictBadge } from "./VerdictBadge";

const STEP_TINT = { scam: "bg-scam-tint", suspicious: "bg-sus-tint", ok: "bg-ok-tint" } as const;
const STEP_NUM = { scam: "bg-scam text-white", suspicious: "bg-sus text-sus-ink", ok: "bg-ok text-white" } as const;

export function VerdictView({
  result,
  lang,
  checkId,
  onReset,
}: {
  result: AnalysisResult;
  lang: Lang;
  checkId: string | null;
  onReset: () => void;
}) {
  const c = t(lang);

  if (result.kind === "unreadable") {
    return (
      <div className="px-5 pt-6 sm:px-0">
        <div className="rounded-[var(--radius-field)] border border-line bg-paper p-6">
          <h1 className="display text-[2rem] font-extrabold">{c.unreadableTitle}</h1>
          <p className="mt-3 text-[1.1rem]">{result.message}</p>
        </div>
        <ResetButton onClick={onReset} label={c.checkAnother} className="mt-5 w-full" />
      </div>
    );
  }

  const r = result;
  const realSigns = r.signs.filter((s) => s.quote !== "—");
  const shareText = [
    `${c.shareIntro} ${c.verdictLabel[r.verdict].toUpperCase()}`,
    r.summary,
    ...realSigns.slice(0, 2).map((s) => `⚠ "${s.quote}": ${s.why}`),
    "",
    `${c.shareOutro} ${typeof window !== "undefined" ? window.location.origin : "checkam"}`,
  ].join("\n");

  return (
    <div>
      <VerdictBadge
        verdict={r.verdict}
        confidence={r.confidence}
        label={c.verdictLabel[r.verdict]}
        confidenceLabel={c.confidenceLabel[r.confidence]}
        kicker={r.verdict !== "ok" ? scamTypeLabel[lang][r.scamType] : undefined}
      >
        <p className="mt-4 max-w-[34ch] text-[1.25rem] leading-snug font-medium">{r.summary}</p>
        {r.fallback && <p className="mt-3 text-[0.95rem] opacity-90">{c.fallbackNote}</p>}
      </VerdictBadge>

      <div className="px-5 sm:px-0">
        {realSigns.length > 0 && (
          <section className="mt-8" aria-labelledby="signs-h">
            <h2 id="signs-h" className="display text-[1.6rem] font-extrabold">
              {r.verdict === "ok" ? c.noSignsOk : c.signsTitle}
            </h2>
            <ul className="mt-4 space-y-5">
              {realSigns.map((s, i) => (
                <li key={i}>
                  {/* Quotes are plain text: links from the message are never clickable. */}
                  <blockquote className="bubble text-[1.02rem] break-words">
                    <span className="sr-only">Quote: </span>
                    {s.quote}
                  </blockquote>
                  <p className="mt-2 pl-1 text-[1.02rem] text-text">{s.why}</p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="mt-9" aria-labelledby="steps-h">
          <h2 id="steps-h" className="display text-[1.6rem] font-extrabold">
            {c.stepsTitle}
          </h2>
          <ol className={`mt-4 space-y-3 rounded-[var(--radius-field)] p-4 ${STEP_TINT[r.verdict]}`}>
            {r.steps.map((s, i) => (
              <li key={i} className="flex gap-3.5 text-[1.05rem] leading-snug">
                <span
                  className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[0.9rem] font-bold ${STEP_NUM[r.verdict]}`}
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <span className="pt-0.5">{s}</span>
              </li>
            ))}
          </ol>
        </section>

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <ShareButton text={shareText} label={c.shareButton} copiedLabel={c.shareCopied} className="w-full" />
          <ResetButton onClick={onReset} label={c.checkAnother} className="w-full" />
        </div>

        {checkId && <Feedback checkId={checkId} lang={lang} />}

        <p className="mt-8 border-t border-line pt-5 text-[0.95rem] text-soft">{c.disclaimer}</p>
      </div>
    </div>
  );
}

function ResetButton({ onClick, label, className = "" }: { onClick: () => void; label: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex min-h-13 items-center justify-center rounded-[var(--radius-btn)] border-2 border-ink bg-paper px-5 text-[1.05rem] font-bold text-ink transition-colors duration-150 hover:bg-wall active:translate-y-px ${className}`}
    >
      {label}
    </button>
  );
}

function Feedback({ checkId, lang }: { checkId: string; lang: Lang }) {
  const c = t(lang);
  const [sent, setSent] = useState(false);

  async function send(value: "up" | "down") {
    setSent(true);
    fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ checkId, value }),
    }).catch(() => {});
  }

  if (sent) return <p className="mt-6 text-[0.98rem] text-soft" role="status">{c.feedbackThanks}</p>;
  return (
    <div className="mt-6 flex items-center gap-3">
      <span className="text-[0.98rem] font-semibold">{c.feedbackQuestion}</span>
      {(["up", "down"] as const).map((v) => (
        <button
          key={v}
          type="button"
          onClick={() => send(v)}
          className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-full border border-line bg-paper px-4 font-semibold text-text transition-colors duration-150 hover:border-ink"
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={v === "down" ? "rotate-180" : ""}>
            <path d="M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h3Zm0 0 4-7a2.5 2.5 0 0 1 2.5 2.7L13 10h5.6a2 2 0 0 1 2 2.4l-1.4 7A2 2 0 0 1 17.2 21H7" />
          </svg>
          {v === "up" ? c.feedbackYes : c.feedbackNo}
        </button>
      ))}
    </div>
  );
}
