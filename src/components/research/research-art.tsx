const INK = "#0b0b0f";

/** A question turning into a sourced brief and Instagram numbers. */
export function ResearchArt() {
  return (
    <svg viewBox="0 0 240 140" className="h-36 w-auto" role="img" aria-label="A question becoming a sourced brief with charts">
      <rect x="8" y="46" width="70" height="40" rx="20" fill={INK} /><circle cx="28" cy="66" r="9" fill="#cff26a" /><path d="M24 66h8M28 62v8" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <rect x="44" y="60" width="26" height="5" rx="2.5" fill="#fff" opacity=".8" /><rect x="44" y="69" width="18" height="5" rx="2.5" fill="#fff" opacity=".45" />
      <path d="M84 66h20" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeDasharray="1 7" /><path d="m100 58 9 8-9 8" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="116" y="10" width="84" height="76" rx="12" fill="#fff" stroke="#e5e7eb" />
      <rect x="124" y="20" width="68" height="26" rx="7" fill="#eefbc8" stroke="#cff26a" /><rect x="130" y="27" width="48" height="4" rx="2" fill={INK} /><rect x="130" y="35" width="32" height="4" rx="2" fill={INK} opacity=".45" /><text x="184" y="31" fontSize="9" fontWeight="700" fill="#6e56cf">¹˒³</text>
      {[0, 1, 2].map((i) => <g key={i}><circle cx="131" cy={59 + i * 9} r="2" fill="#6e56cf" /><rect x="138" y={57 + i * 9} width={[46, 38, 42][i]} height="4" rx="2" fill="#d1d5db" /></g>)}
      <rect x="206" y="10" width="26" height="76" rx="9" fill="#ece8fb" /><rect x="212" y="58" width="5" height="22" rx="2" fill="#6e56cf" /><rect x="221" y="46" width="5" height="34" rx="2" fill="#6e56cf" /><rect x="212" y="30" width="5" height="12" rx="2" fill="#cff26a" /><rect x="221" y="20" width="5" height="12" rx="2" fill="#f2994a" />
      <rect x="8" y="100" width="224" height="28" rx="14" fill="#f3f4f6" /><rect x="22" y="110" width="50" height="8" rx="4" fill="#d9d4f4" /><rect x="78" y="110" width="40" height="8" rx="4" fill="#fdeedd" /><rect x="124" y="110" width="56" height="8" rx="4" fill="#dcf2f8" />
    </svg>
  );
}
