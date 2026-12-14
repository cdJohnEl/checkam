"use client";
import { useState } from "react";
import { defang } from "@/lib/defang";

type Props = {
  /** Text to share. Links inside it are defanged so WhatsApp won't make them clickable. */
  text: string;
  label: string;
  copiedLabel: string;
  className?: string;
};

/**
 * Shares the result so people can warn family on WhatsApp.
 * Order: native share sheet -> WhatsApp link -> copy to clipboard.
 */
export function ShareButton({ text, label, copiedLabel, className = "" }: Props) {
  const [copied, setCopied] = useState(false);
  const safe = defang(text);

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ text: safe });
        return;
      } catch (err) {
        if ((err as DOMException)?.name === "AbortError") return; // they closed the sheet
      }
    }
    const isMobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
    if (isMobile) {
      window.location.href = `https://wa.me/?text=${encodeURIComponent(safe)}`;
      return;
    }
    try {
      await navigator.clipboard.writeText(safe);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      window.open(`https://wa.me/?text=${encodeURIComponent(safe)}`, "_blank", "noopener");
    }
  }

  return (
    <button
      type="button"
      onClick={share}
      className={`inline-flex min-h-13 items-center justify-center gap-2.5 rounded-[var(--radius-btn)] bg-ink px-5 text-[1.05rem] font-bold text-white transition-colors duration-150 hover:bg-ink-deep active:translate-y-px ${className}`}
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7" />
        <path d="M12 3v12" />
        <path d="m7 8 5-5 5 5" />
      </svg>
      <span aria-live="polite">{copied ? copiedLabel : label}</span>
    </button>
  );
}
