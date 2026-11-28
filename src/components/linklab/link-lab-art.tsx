const INK = "#0b0b0f";

/** A link becoming a report: chain, reel card, bars. */
export function LinkLabArt() {
  return (
    <svg viewBox="0 0 240 140" className="h-36 w-auto" role="img" aria-label="A link turning into a reel report with charts">
      <rect x="10" y="48" width="76" height="34" rx="17" fill="#fff" stroke="#e5e7eb" />
      <path d="M32 65h-6a8 8 0 0 1 0-16h8m10 0h8a8 8 0 0 1 0 16h-8" transform="translate(4 8)" fill="none" stroke="#6e56cf" strokeWidth="4" strokeLinecap="round" />
      <rect x="52" y="60" width="26" height="5" rx="2.5" fill="#e5e7eb" /><rect x="52" y="69" width="18" height="5" rx="2.5" fill="#e5e7eb" />
      <path d="M92 65h22" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeDasharray="1 7" /><path d="m110 57 9 8-9 8" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="126" y="14" width="42" height="74" rx="9" fill="url(#g)" />
      <defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f2994a" /><stop offset=".6" stopColor="#6e56cf" /><stop offset="1" stopColor="#0b0b0f" /></linearGradient></defs>
      <rect x="131" y="68" width="26" height="4" rx="2" fill="#fff" /><rect x="131" y="76" width="16" height="4" rx="2" fill="#fff" opacity=".6" />
      <circle cx="147" cy="40" r="9" fill="#fff" opacity=".9" /><path d="m144 36 8 4-8 4z" fill={INK} />
      <rect x="174" y="14" width="56" height="30" rx="9" fill={INK} /><rect x="181" y="23" width="34" height="4" rx="2" fill="#cff26a" /><rect x="181" y="31" width="22" height="4" rx="2" fill="#fff" opacity=".5" />
      <rect x="174" y="52" width="56" height="36" rx="9" fill="#fff" stroke="#e5e7eb" /><rect x="182" y="72" width="8" height="10" rx="2" fill="#ece8fb" /><rect x="194" y="64" width="8" height="18" rx="2" fill="#6e56cf" /><rect x="206" y="68" width="8" height="14" rx="2" fill="#ece8fb" /><rect x="218" y="60" width="6" height="22" rx="2" fill="#cff26a" />
      <rect x="10" y="100" width="220" height="26" rx="13" fill="#f3f4f6" /><circle cx="26" cy="113" r="7" fill="#cff26a" /><rect x="40" y="110" width="90" height="5" rx="2.5" fill="#d1d5db" />
    </svg>
  );
}
