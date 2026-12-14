"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { t } from "@/lib/i18n";
import { compressImage, type ImageError } from "@/lib/image-client";
import type { AnalysisResult, CheckResponse, Lang } from "@/lib/types";
import { LangSwitch } from "./LangSwitch";
import { Wordmark } from "./Logo";
import { VerdictView } from "./VerdictView";

const EXAMPLES: { label: Record<Lang, string>; text: string }[] = [
  {
    label: { en: "Credit alert from a buyer", pcm: "Alert wey buyer send" },
    text: "Acct: 01******89\nAmt: NGN85,000.00 CR\nDesc: TRF FRM CHIDI OKAFOR/UBA\nDate: 14-DEC-2026 10:42\nNOTE: Funds will reflect in your account within 24hrs due to network.",
  },
  {
    label: { en: "BVN blocked text", pcm: "BVN don block message" },
    text: "Dear Customer, your BVN has been suspended due to incomplete NIN linkage. Your account will be BLOCKED within 24 hours. Kindly update now: http://gtb-bvn-update.online/verify and enter your ATM PIN and OTP to reactivate.",
  },
  {
    label: { en: "Normal bank alert", pcm: "Normal bank alert" },
    text: "Acct:******4521\nDT:14/12/2026 09:15\nCREDIT\nAmt:NGN12,500.00\nDesc:NIP/MOBILE TRANSFER/AMAKA E\nAvail Bal:NGN47,830.22",
  },
];

type Phase = "edit" | "loading" | "result";

export function CheckApp({ initialLang, botUsername }: { initialLang: Lang; botUsername?: string }) {
  const [lang, setLang] = useState<Lang>(initialLang);
  const [text, setText] = useState("");
  const [image, setImage] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>("edit");
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [result, setResult] = useState<{ result: AnalysisResult; checkId: string | null; lang: Lang } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const c = t(lang);

  const changeLang = (l: Lang) => {
    setLang(l);
    document.cookie = `ca_lang=${l}; path=/; max-age=31536000; samesite=lax`;
    document.documentElement.lang = l === "pcm" ? "pcm" : "en";
  };

  // Content shared into the app from WhatsApp (Android share target).
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (!params.has("shared")) return;
    const sharedText = params.get("text");
    if (sharedText) setText(sharedText);
    (async () => {
      try {
        const cache = await caches.open("checkam-share");
        const [tRes, iRes] = await Promise.all([cache.match("/__shared/text"), cache.match("/__shared/image")]);
        if (tRes) setText((await tRes.text()).slice(0, 4000));
        if (iRes) {
          const blob = await iRes.blob();
          const file = new File([blob], "shared", { type: blob.type || "image/jpeg" });
          const out = await compressImage(file);
          if ("dataUrl" in out) setImage(out.dataUrl);
        }
        await Promise.all([cache.delete("/__shared/text"), cache.delete("/__shared/image")]);
        if (tRes || iRes || sharedText) setNotice(t(lang).sharedFromApp);
      } catch {
        /* caches API not available */
      }
      window.history.replaceState(null, "", "/");
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Back button from the verdict returns to the form.
  useEffect(() => {
    const onPop = () => {
      if (!window.location.hash.includes("result")) setPhase((p) => (p === "result" ? "edit" : p));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setError(null);
    const out = await compressImage(file);
    if ("error" in out) {
      const map: Record<ImageError, string> = { too_big: c.imageTooBig, wrong_type: c.imageWrongType, read_fail: c.imageReadFail };
      setError(map[out.error]);
      return;
    }
    setImage(out.dataUrl);
  }

  const submit = useCallback(async () => {
    if (!text.trim() && !image) {
      setError(c.needInput);
      textRef.current?.focus();
      return;
    }
    setError(null);
    setNotice(null);
    setPhase("loading");
    setSlow(false);
    const slowTimer = setTimeout(() => setSlow(true), 6000);
    try {
      const res = await fetch("/api/check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.trim() || undefined, image: image ?? undefined, language: lang }),
      });
      const data = (await res.json().catch(() => null)) as CheckResponse | null;
      if (!data || !data.ok) {
        setError(data?.code === "rate_limited" ? c.rateLimited : data?.code === "bad_input" ? c.imageReadFail : c.networkError);
        setPhase("edit");
        return;
      }
      setResult({ result: data.result, checkId: data.checkId, lang });
      setPhase("result");
      window.history.pushState(null, "", "#result");
      window.scrollTo({ top: 0 });
    } catch {
      setError(c.networkError);
      setPhase("edit");
    } finally {
      clearTimeout(slowTimer);
    }
  }, [text, image, lang, c]);

  function reset() {
    setText("");
    setImage(null);
    setResult(null);
    setPhase("edit");
    if (window.location.hash) window.history.replaceState(null, "", "/");
    window.scrollTo({ top: 0 });
    setTimeout(() => textRef.current?.focus(), 50);
  }

  const loading = phase === "loading";

  return (
    <div className="mx-auto w-full max-w-[36rem] pb-[max(2.5rem,env(safe-area-inset-bottom))]">
      <header className="flex items-center justify-between gap-3 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-4 sm:px-0 sm:pt-8">
        <button type="button" onClick={reset} aria-label="CheckAm home" className="rounded-lg">
          <Wordmark />
        </button>
        <LangSwitch lang={lang} onChange={changeLang} label={c.languageLabel} />
      </header>

      {phase === "result" && result ? (
        <main>
          <VerdictView result={result.result} lang={result.lang} checkId={result.checkId} onReset={reset} />
        </main>
      ) : (
        <main className="px-5 sm:px-0">
          <h1 className="display mt-6 text-[2.6rem] font-extrabold text-text sm:text-[3.1rem]">{c.heroTitle}</h1>
          <p className="mt-3 max-w-[38ch] text-[1.15rem] text-soft">{c.heroBody}</p>

          <form
            className="mt-7"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
            aria-busy={loading}
          >
            <label htmlFor="msg" className="mb-2 block text-[1.02rem] font-bold">
              {c.inputLabel}
            </label>
            <textarea
              id="msg"
              ref={textRef}
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={loading}
              rows={6}
              maxLength={4000}
              placeholder={c.inputPlaceholder}
              aria-describedby={error ? "form-error" : undefined}
              aria-invalid={!!error && !text && !image}
              className="block w-full resize-y rounded-[var(--radius-field)] border-2 border-line bg-paper p-4 text-[1.05rem] leading-relaxed placeholder:text-[#8a8f96] focus:border-ink focus:outline-none disabled:opacity-60"
            />

            <div className="mt-3">
              {image ? (
                <div className="flex items-center gap-3 rounded-[var(--radius-field)] border-2 border-line bg-paper p-2.5">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={image} alt={c.screenshotAdded} className="h-16 w-12 shrink-0 rounded-md object-cover object-top" />
                  <span className="flex-1 text-[1rem] font-semibold">{c.screenshotAdded}</span>
                  <button
                    type="button"
                    onClick={() => setImage(null)}
                    disabled={loading}
                    aria-label={c.removeScreenshot}
                    className="flex h-11 w-11 items-center justify-center rounded-full text-soft hover:bg-wall hover:text-text"
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  disabled={loading}
                  className="inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-[var(--radius-field)] border-2 border-dashed border-[#b5bbb0] bg-transparent px-4 text-[1.02rem] font-semibold text-text transition-colors duration-150 hover:border-ink hover:bg-paper"
                >
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <rect x="3" y="3" width="18" height="18" rx="3" />
                    <circle cx="9" cy="9" r="2" />
                    <path d="m21 15-4.5-4.5L6 21" />
                  </svg>
                  {c.addScreenshot}
                </button>
              )}
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={onFile} className="sr-only" tabIndex={-1} aria-hidden="true" />
            </div>

            {notice && !error && (
              <p className="mt-3 rounded-lg bg-ok-tint px-3 py-2 text-[0.98rem] font-semibold text-ok" role="status">
                {notice}
              </p>
            )}
            {error && (
              <p id="form-error" className="mt-3 rounded-lg bg-scam-tint px-3 py-2 text-[0.98rem] font-semibold text-scam" role="alert">
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="relative mt-5 flex min-h-15 w-full items-center justify-center overflow-hidden rounded-[var(--radius-btn)] bg-ink px-6 text-[1.3rem] font-extrabold text-white transition-colors duration-150 hover:bg-ink-deep active:translate-y-px disabled:cursor-wait"
            >
              <span className="display">{loading ? (slow ? c.checkingSlow : c.checking) : c.checkButton}</span>
              {loading && (
                <span className="absolute inset-x-0 bottom-0 h-1 overflow-hidden bg-white/20" aria-hidden="true">
                  <span className="progress-bar block h-full w-2/5 bg-danfo" />
                </span>
              )}
            </button>
            <p className="mt-3 flex items-center justify-center gap-2 text-[0.95rem] text-soft">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
              {c.privacyNote}
            </p>
          </form>

          <section className="mt-10" aria-labelledby="ex-h">
            <h2 id="ex-h" className="text-[1.02rem] font-bold">
              {lang === "pcm" ? "Try one example" : "Try an example"}
            </h2>
            <div className="mt-3 flex flex-wrap gap-2">
              {EXAMPLES.map((ex) => (
                <button
                  key={ex.text}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setText(ex.text);
                    setImage(null);
                    setError(null);
                    textRef.current?.focus();
                  }}
                  className="min-h-11 rounded-full border border-line bg-paper px-4 text-[0.98rem] font-medium transition-colors duration-150 hover:border-ink"
                >
                  {ex.label[lang]}
                </button>
              ))}
            </div>
          </section>

          <nav className="mt-10 grid gap-3 border-t border-line pt-6" aria-label="More">
            {botUsername && (
              <a
                href={`https://t.me/${botUsername}`}
                className="flex min-h-12 items-center justify-between gap-3 rounded-[var(--radius-field)] bg-paper px-4 py-3 text-[1rem] font-semibold transition-colors duration-150 hover:bg-white/60"
              >
                <span>{c.telegramCta}</span>
                <Chevron />
              </a>
            )}
            <Link
              href="/trends"
              className="flex min-h-12 items-center justify-between gap-3 rounded-[var(--radius-field)] bg-paper px-4 py-3 text-[1rem] font-semibold transition-colors duration-150 hover:bg-white/60"
            >
              <span>{c.trendsLink}</span>
              <Chevron />
            </Link>
          </nav>

          <p className="mt-8 text-[0.95rem] text-soft">{c.disclaimer}</p>
        </main>
      )}
    </div>
  );
}

function Chevron() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0 text-soft">
      <path d="m9 6 6 6-6 6" />
    </svg>
  );
}
