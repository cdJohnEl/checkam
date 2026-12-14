export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true" focusable="false">
      <rect width="48" height="48" rx="12" fill="#1E2A78" />
      <path d="M29.8 16.2 A11 11 0 1 0 29.8 31.8" fill="none" stroke="#fff" strokeWidth="5" strokeLinecap="round" />
      <path d="M18.5 24.5 L23.5 29.5 L37.5 14.5" fill="none" stroke="#FFC531" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={34} />
      <span className="display text-[1.6rem] font-extrabold text-ink">CheckAm</span>
    </span>
  );
}
