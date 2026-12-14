import type { Confidence, VerdictKind } from "@/lib/types";

/**
 * The verdict, as a rubber stamp on a full-width colour field.
 * Built to read from across a room: the word fills the width of the field,
 * whatever its length ("Scam", "Suspicious", "E no clear").
 */

const FIELD: Record<VerdictKind, string> = {
  scam: "bg-scam text-white",
  suspicious: "bg-sus text-sus-ink",
  ok: "bg-ok text-white",
};

const CONFIDENCE_DOTS: Record<Confidence, number> = { high: 3, medium: 2, low: 1 };

type Props = {
  verdict: VerdictKind;
  confidence: Confidence;
  label: string;
  confidenceLabel: string;
  kicker?: string;
  children?: React.ReactNode;
};

export function VerdictBadge({ verdict, confidence, label, confidenceLabel, kicker, children }: Props) {
  // The longest line of the label decides the stamp size.
  const chars = Math.max(4, ...label.split(" ").map((w) => w.length), label.length * 0.62);
  const dots = CONFIDENCE_DOTS[confidence];

  return (
    <section
      aria-live="polite"
      aria-label={`${label}. ${confidenceLabel}.`}
      className={`stamp-field relative overflow-hidden px-5 pt-9 pb-7 sm:rounded-[var(--radius-field)] sm:px-8 ${FIELD[verdict]}`}
    >
      {kicker && <p className="mb-4 text-[0.95rem] font-semibold opacity-90">{kicker}</p>}

      <h1 className="stamp stamp-in" style={{ ["--chars" as string]: chars.toFixed(1) }}>
        {label}
      </h1>

      <p className="mt-6 flex items-center gap-2.5 text-[1.05rem] font-semibold">
        <span className="flex gap-1" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={`h-2.5 w-2.5 rounded-full border-2 border-current ${i < dots ? "bg-current" : ""}`}
            />
          ))}
        </span>
        {confidenceLabel}
      </p>

      {children}
    </section>
  );
}
