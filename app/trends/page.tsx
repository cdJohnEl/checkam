import Link from "next/link";
import { cookies } from "next/headers";
import type { Metadata } from "next";
import { Wordmark } from "@/components/Logo";
import { scamTypeLabel, t } from "@/lib/i18n";
import { getRecentStats } from "@/lib/store";
import { SCAM_TYPES, type Lang, type ScamType, type VerdictKind } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Scam trends this week · CheckAm" };

const VERDICT_BAR: Record<VerdictKind, string> = { scam: "bg-scam", suspicious: "bg-sus", ok: "bg-ok" };

export default async function TrendsPage() {
  const jar = await cookies();
  const lang: Lang = jar.get("ca_lang")?.value === "pcm" ? "pcm" : "en";
  const c = t(lang);
  const days = await getRecentStats(7);

  const total = days.reduce((n, d) => n + (d.total || 0), 0);
  const byType = SCAM_TYPES.filter((s) => s !== "none")
    .map((s) => ({ key: s, n: days.reduce((n, d) => n + (d.scamType?.[s] || 0), 0) }))
    .sort((a, b) => b.n - a.n);
  const byVerdict = (["scam", "suspicious", "ok"] as VerdictKind[]).map((v) => ({
    key: v,
    n: days.reduce((n, d) => n + (d.verdict?.[v] || 0), 0),
  }));
  const maxType = Math.max(1, ...byType.map((x) => x.n));
  const maxVerdict = Math.max(1, ...byVerdict.map((x) => x.n));
  const maxDay = Math.max(1, ...days.map((d) => d.total || 0));
  const flagged = byVerdict[0].n + byVerdict[1].n;

  const L = lang === "pcm"
    ? {
        title: "Scam wey dey go round this week",
        intro: "Na from the verdicts we take count am. We no dey keep anybody message.",
        checks: "checks for the last 7 days",
        flagged: "na scam or e no clear",
        types: "Which kind scam",
        verdicts: "Wetin we talk",
        daily: "Checks every day",
        empty: "No check yet this week. Go check one message.",
        biz: "For banks, telcos and marketplaces",
        bizBody:
          "This same data, for plenty people, go show which scam dey rise, where, and how dem dey talk am, before e reach your customers. We go sell am as report and API.",
        back: "Check a message",
      }
    : {
        title: "Scam trends this week",
        intro: "Counted from verdicts only. We never keep anyone's message.",
        checks: "checks in the last 7 days",
        flagged: "came back Scam or Suspicious",
        types: "By scam type",
        verdicts: "By verdict",
        daily: "Checks per day",
        empty: "No checks yet this week. Check a message to see it here.",
        biz: "For banks, telcos and marketplaces",
        bizBody:
          "At scale, the same data shows which scams are rising, and how they're worded, before they reach your customers. We'll offer it as reports and an API.",
        back: "Check a message",
      };

  const fmtDay = (iso: string) =>
    new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-NG", { weekday: "short", timeZone: "UTC" });

  return (
    <div className="mx-auto w-full max-w-[40rem] px-5 pb-12 sm:px-0">
      <header className="flex items-center justify-between pt-[max(1rem,env(safe-area-inset-top))] pb-4 sm:pt-8">
        <Link href="/" aria-label="CheckAm home" className="rounded-lg">
          <Wordmark />
        </Link>
        <Link href="/" className="inline-flex min-h-11 items-center rounded-full border-2 border-ink px-4 font-bold text-ink hover:bg-paper">
          {L.back}
        </Link>
      </header>

      <main>
        <h1 className="display mt-6 text-[2.5rem] font-extrabold">{L.title}</h1>
        <p className="mt-2 text-[1.05rem] text-soft">{L.intro}</p>
        {(days as { sample?: boolean }).sample && (
          <p className="mt-4 rounded-lg bg-sus-tint px-3 py-2 text-[0.98rem] font-semibold text-sus-ink">
            Sample data for local testing. Connect Firestore to see real counts.
          </p>
        )}

        <div className="mt-7 flex flex-wrap items-end gap-x-8 gap-y-3">
          <p>
            <span className="display block text-[4rem] font-black tabular-nums">{total.toLocaleString("en-NG")}</span>
            <span className="text-[1rem] text-soft">{L.checks}</span>
          </p>
          {total > 0 && (
            <p>
              <span className="display block text-[4rem] font-black tabular-nums text-scam">
                {Math.round((flagged / total) * 100)}%
              </span>
              <span className="text-[1rem] text-soft">{L.flagged}</span>
            </p>
          )}
        </div>

        {total === 0 ? (
          <p className="mt-8 rounded-[var(--radius-field)] bg-paper p-5 text-[1.05rem]">
            {L.empty}{" "}
            <Link href="/" className="font-bold text-ink underline underline-offset-4">
              {c.checkButton}
            </Link>
          </p>
        ) : (
          <>
            <Section title={L.types}>
              <ul className="space-y-3">
                {byType.map(({ key, n }) => (
                  <BarRow key={key} label={scamTypeLabel[lang][key as ScamType]} n={n} max={maxType} total={total} color="bg-ink" />
                ))}
              </ul>
            </Section>

            <Section title={L.verdicts}>
              <ul className="space-y-3">
                {byVerdict.map(({ key, n }) => (
                  <BarRow key={key} label={c.verdictLabel[key]} n={n} max={maxVerdict} total={total} color={VERDICT_BAR[key]} />
                ))}
              </ul>
            </Section>

            <Section title={L.daily}>
              <div className="flex h-52 gap-2" role="list">
                {days.map((d) => {
                  const h = ((d.total || 0) / maxDay) * 100;
                  return (
                    <div key={d.date} role="listitem" className="group flex h-full flex-1 flex-col items-center gap-1.5" title={`${d.date}: ${d.total || 0}`}>
                      <div className="relative mt-7 w-full flex-1">
                        <div
                          className="absolute inset-x-0 bottom-0 mx-auto w-full max-w-12 rounded-t-[4px] bg-ink transition-opacity group-hover:opacity-80"
                          style={{ height: `${h}%`, minHeight: d.total ? 4 : 1 }}
                        >
                          <span className="absolute -top-6 left-1/2 -translate-x-1/2 text-[0.9rem] font-semibold tabular-nums text-text">{d.total || 0}</span>
                        </div>
                      </div>
                      <span className="text-[0.85rem] text-soft">{fmtDay(d.date)}</span>
                    </div>
                  );
                })}
              </div>
            </Section>
          </>
        )}

        <section className="mt-12 rounded-[var(--radius-field)] bg-ink p-6 text-white">
          <h2 className="display text-[1.6rem] font-extrabold">{L.biz}</h2>
          <p className="mt-2 max-w-[52ch] text-[1.05rem] text-white/90">{L.bizBody}</p>
        </section>
      </main>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="display mb-4 text-[1.5rem] font-extrabold">{title}</h2>
      {children}
    </section>
  );
}

function BarRow({ label, n, max, total, color }: { label: string; n: number; max: number; total: number; color: string }) {
  const pct = total ? Math.round((n / total) * 100) : 0;
  return (
    <li title={`${label}: ${n} (${pct}%)`}>
      <div className="flex items-baseline justify-between gap-3 text-[1rem]">
        <span className="min-w-0 font-semibold">{label}</span>
        <span className="shrink-0 whitespace-nowrap tabular-nums text-soft">
          {n.toLocaleString("en-NG")} <span className="text-[0.9rem]">({pct}%)</span>
        </span>
      </div>
      <div className="mt-1.5 h-3 w-full rounded-[4px] bg-line/60">
        <div className={`h-full rounded-[4px] ${color}`} style={{ width: `${(n / max) * 100}%`, minWidth: n ? 6 : 0 }} />
      </div>
    </li>
  );
}
