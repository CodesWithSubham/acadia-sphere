/** Three offset orbits around a dot: the product's mark. Decorative when next to the wordmark. */
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden>
      <circle
        cx="16"
        cy="16"
        r="14"
        stroke="var(--brand)"
        strokeWidth="2.5"
        strokeDasharray="62 26"
        strokeLinecap="round"
        transform="rotate(-30 16 16)"
      />
      <circle
        cx="16"
        cy="16"
        r="9"
        stroke="var(--chart-2)"
        strokeWidth="2.5"
        strokeDasharray="38 19"
        strokeLinecap="round"
        transform="rotate(70 16 16)"
      />
      <circle cx="16" cy="16" r="4" fill="var(--chart-3)" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark />
      <span className="font-display text-[19px] font-semibold tracking-tight text-ink">
        AcadiaSphere
      </span>
    </span>
  );
}
