/** One small illustration per Ask tab, so switching tabs is visible at a glance. */

const INK = "#0b0b0f";

export function QuestionsArt() {
  return (
    <svg viewBox="0 0 200 140" className="h-32 w-auto" role="img" aria-label="A bar chart with a magnifier">
      <rect x="22" y="20" width="132" height="100" rx="14" fill="#fff" stroke="#e5e7eb" />
      <rect x="40" y="78" width="16" height="30" rx="4" fill="#ece8fb" />
      <rect x="64" y="58" width="16" height="50" rx="4" fill="#6e56cf" />
      <rect x="88" y="68" width="16" height="40" rx="4" fill="#ece8fb" />
      <rect x="112" y="48" width="16" height="60" rx="4" fill="#ece8fb" />
      <rect x="40" y="34" width="48" height="6" rx="3" fill="#e5e7eb" />
      <circle cx="148" cy="86" r="26" fill="#ece8fb" stroke="#6e56cf" strokeWidth="5" />
      <path d="m167 106 18 18" stroke="#6e56cf" strokeWidth="8" strokeLinecap="round" />
      <text x="148" y="95" textAnchor="middle" fontSize="26" fontWeight="700" fill="#6e56cf">?</text>
    </svg>
  );
}

export function DumpArt() {
  return (
    <svg viewBox="0 0 200 140" className="h-32 w-auto" role="img" aria-label="Scattered notes flowing into sorted boxes">
      <g transform="rotate(-8 40 40)"><rect x="14" y="14" width="46" height="34" rx="6" fill="#fdeedd" stroke="#f2994a" /><rect x="21" y="23" width="30" height="4" rx="2" fill="#f2994a" /><rect x="21" y="32" width="20" height="4" rx="2" fill="#f2994a" opacity=".5" /></g>
      <g transform="rotate(6 70 80)"><rect x="40" y="62" width="50" height="34" rx="6" fill="#dcf2f8" stroke="#0891b2" /><rect x="47" y="71" width="32" height="4" rx="2" fill="#0891b2" /><rect x="47" y="80" width="22" height="4" rx="2" fill="#0891b2" opacity=".5" /></g>
      <g transform="rotate(-4 30 105)"><rect x="8" y="96" width="42" height="30" rx="6" fill="#ece8fb" stroke="#6e56cf" /><rect x="15" y="105" width="26" height="4" rx="2" fill="#6e56cf" /></g>
      <path d="M96 70h26" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeDasharray="1 7" />
      <path d="m118 62 10 8-10 8" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="136" y="16" width="52" height="30" rx="8" fill="#cff26a" /><rect x="144" y="26" width="26" height="4" rx="2" fill={INK} /><rect x="144" y="34" width="16" height="4" rx="2" fill={INK} opacity=".4" />
      <rect x="136" y="54" width="52" height="30" rx="8" fill="#fff" stroke="#e5e7eb" /><circle cx="148" cy="69" r="5" fill={INK} /><rect x="158" y="66" width="22" height="4" rx="2" fill="#e5e7eb" />
      <rect x="136" y="92" width="52" height="30" rx="8" fill="#fff" stroke="#e5e7eb" /><circle cx="148" cy="107" r="5" fill={INK} /><rect x="158" y="104" width="22" height="4" rx="2" fill="#e5e7eb" />
    </svg>
  );
}

export function BrainstormArt() {
  return (
    <svg viewBox="0 0 200 140" className="h-32 w-auto" role="img" aria-label="Two speech bubbles and a light bulb">
      <rect x="14" y="22" width="90" height="42" rx="14" fill="#fff" stroke="#e5e7eb" />
      <path d="M34 64l-4 14 16-14z" fill="#fff" stroke="#e5e7eb" />
      <rect x="28" y="34" width="60" height="5" rx="2.5" fill="#e5e7eb" /><rect x="28" y="45" width="40" height="5" rx="2.5" fill="#e5e7eb" />
      <rect x="84" y="78" width="96" height="44" rx="14" fill={INK} />
      <path d="M160 122l6 12-18-12z" fill={INK} />
      <rect x="98" y="90" width="64" height="5" rx="2.5" fill="#cff26a" /><rect x="98" y="101" width="44" height="5" rx="2.5" fill="#fff" opacity=".5" />
      <circle cx="160" cy="34" r="20" fill="#fdeedd" stroke="#f2994a" strokeWidth="4" />
      <path d="M153 56h14M155 62h10" stroke="#f2994a" strokeWidth="4" strokeLinecap="round" />
      <path d="M160 6v-4M182 14l3-3M138 14l-3-3M190 34h4M126 34h-4" stroke="#f2994a" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
