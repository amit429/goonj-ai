const INK = "#0b0b0f";

/** Voice turning into a tidy board of deals. */
export function DealsArt() {
  return (
    <svg viewBox="0 0 240 140" className="h-36 w-auto" role="img" aria-label="A microphone filing brand deals into a board">
      <rect x="8" y="36" width="52" height="68" rx="26" fill={INK} /><rect x="22" y="50" width="24" height="34" rx="12" fill="#cff26a" /><path d="M16 78c0 14 8 22 18 22s18-8 18-22" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" /><path d="M34 100v10" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <path d="M70 70h22" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeDasharray="1 7" /><path d="m88 62 9 8-9 8" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      {[0, 1, 2, 3].map((i) => <rect key={i} x={104 + i * 33} y="14" width="28" height="112" rx="8" fill="#f3f4f6" />)}
      <rect x="108" y="22" width="20" height="22" rx="5" fill="#fff" stroke="#e5e7eb" /><rect x="111" y="28" width="14" height="4" rx="2" fill="#3b9a52" /><rect x="111" y="35" width="9" height="3" rx="1.5" fill="#e5e7eb" />
      <rect x="108" y="50" width="20" height="22" rx="5" fill="#fff" stroke="#e5e7eb" /><rect x="111" y="56" width="14" height="4" rx="2" fill="#d1457c" /><rect x="111" y="63" width="9" height="3" rx="1.5" fill="#e5e7eb" />
      <rect x="141" y="22" width="20" height="22" rx="5" fill="#fff" stroke="#e5e7eb" /><rect x="144" y="28" width="14" height="4" rx="2" fill="#2563d8" /><rect x="144" y="35" width="9" height="3" rx="1.5" fill="#e5e7eb" />
      <rect x="174" y="22" width="20" height="22" rx="5" fill="#cff26a" stroke={INK} /><text x="184" y="37" textAnchor="middle" fontSize="11" fontWeight="700" fill={INK}>₹</text>
      <rect x="207" y="22" width="20" height="22" rx="5" fill="#eefbc8" stroke="#cff26a" /><path d="m212 33 4 4 8-9" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
