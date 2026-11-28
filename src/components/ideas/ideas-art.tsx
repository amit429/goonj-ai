/** One small illustration per Ideas tab, same palette as the Ask tabs. */

const INK = "#0b0b0f";
const svg = "h-32 w-auto";

export function BoardArt() {
  return (
    <svg viewBox="0 0 200 140" className={svg} role="img" aria-label="Four columns of idea cards, one card being moved">
      {[0, 1, 2, 3].map((i) => (
        <rect key={i} x={10 + i * 47} y="14" width="40" height="112" rx="9" fill="#f3f4f6" />
      ))}
      <rect x="15" y="22" width="30" height="24" rx="6" fill="#fff" stroke="#e5e7eb" /><rect x="20" y="29" width="18" height="4" rx="2" fill="#6e56cf" /><rect x="20" y="37" width="12" height="3" rx="1.5" fill="#e5e7eb" />
      <rect x="15" y="52" width="30" height="24" rx="6" fill="#fff" stroke="#e5e7eb" /><rect x="20" y="59" width="20" height="4" rx="2" fill="#f2994a" /><rect x="20" y="67" width="14" height="3" rx="1.5" fill="#e5e7eb" />
      <rect x="62" y="22" width="30" height="24" rx="6" fill="#fff" stroke="#e5e7eb" /><rect x="67" y="29" width="16" height="4" rx="2" fill="#0891b2" /><rect x="67" y="37" width="12" height="3" rx="1.5" fill="#e5e7eb" />
      <g transform="rotate(7 120 62)"><rect x="104" y="46" width="34" height="27" rx="7" fill="#cff26a" stroke={INK} strokeWidth="2" /><rect x="110" y="54" width="20" height="4" rx="2" fill={INK} /><rect x="110" y="62" width="14" height="3" rx="1.5" fill={INK} opacity=".4" /></g>
      <path d="M96 40c6-10 14-10 20-4" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 6" /><path d="m113 29 5 6-8 1" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="156" y="22" width="30" height="24" rx="6" fill="#eefbc8" stroke="#cff26a" /><path d="m164 34 5 5 9-10" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PlansArt() {
  return (
    <svg viewBox="0 0 200 140" className={svg} role="img" aria-label="A calendar with a path of steps and a flag">
      <rect x="22" y="18" width="116" height="104" rx="14" fill="#fff" stroke="#e5e7eb" /><rect x="22" y="18" width="116" height="26" rx="14" fill="#ece8fb" />
      {[0, 1, 2, 3, 4].map((c) => [0, 1, 2].map((r) => <circle key={`${c}${r}`} cx={42 + c * 20} cy={62 + r * 18} r="4.5" fill={(c + r) % 4 === 0 ? "#6e56cf" : "#e5e7eb"} />))}
      <path d="M42 80h20l20 18h24" fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="1 7" />
      <path d="M150 124V50" stroke={INK} strokeWidth="4" strokeLinecap="round" /><path d="M152 52h30l-8 12 8 12h-30z" fill="#cff26a" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
    </svg>
  );
}

export function TodosArt() {
  return (
    <svg viewBox="0 0 200 140" className={svg} role="img" aria-label="A checklist with ticked items">
      <rect x="40" y="14" width="120" height="112" rx="14" fill="#fff" stroke="#e5e7eb" />
      {[0, 1, 2].map((i) => (
        <g key={i}>
          <rect x="56" y={32 + i * 30} width="20" height="20" rx="6" fill={i < 2 ? "#cff26a" : "#fff"} stroke={i < 2 ? INK : "#d1d5db"} strokeWidth="2" />
          {i < 2 && <path d={`m61 ${42 + i * 30} 4 4 8-9`} fill="none" stroke={INK} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />}
          <rect x="86" y={36 + i * 30} width={i === 0 ? 56 : i === 1 ? 44 : 50} height="5" rx="2.5" fill={i < 2 ? "#d1d5db" : INK} /><rect x="86" y={45 + i * 30} width="30" height="4" rx="2" fill="#e5e7eb" />
        </g>
      ))}
      <circle cx="166" cy="26" r="14" fill="#fdeedd" stroke="#f2994a" strokeWidth="3" /><path d="M166 19v8l5 3" fill="none" stroke="#f2994a" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function HooksArt() {
  return (
    <svg viewBox="0 0 200 140" className={svg} role="img" aria-label="A fishing hook catching a speech bubble">
      <path d="M100 6v62c0 18-26 18-26 0" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" /><circle cx="100" cy="10" r="4" fill={INK} />
      <path d="M68 62l6 8 7-9" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="112" y="52" width="76" height="44" rx="14" fill="#cff26a" stroke={INK} strokeWidth="3" /><path d="M128 96l-6 14 18-14z" fill="#cff26a" stroke={INK} strokeWidth="3" strokeLinejoin="round" />
      <rect x="124" y="64" width="52" height="5" rx="2.5" fill={INK} /><rect x="124" y="75" width="36" height="5" rx="2.5" fill={INK} opacity=".45" />
      <rect x="14" y="88" width="46" height="30" rx="10" fill="#ece8fb" stroke="#6e56cf" /><rect x="22" y="98" width="30" height="4" rx="2" fill="#6e56cf" /><rect x="22" y="106" width="18" height="4" rx="2" fill="#6e56cf" opacity=".5" />
    </svg>
  );
}

export function ScriptsArt() {
  return (
    <svg viewBox="0 0 200 140" className={svg} role="img" aria-label="A script page with a timeline and a microphone">
      <rect x="24" y="12" width="104" height="116" rx="12" fill="#fff" stroke="#e5e7eb" />
      <rect x="36" y="24" width="52" height="6" rx="3" fill="#6e56cf" />
      {[0, 1, 2, 3].map((i) => (
        <g key={i}><rect x="36" y={42 + i * 20} width="22" height="12" rx="6" fill={i === 0 ? "#cff26a" : "#f3f4f6"} /><rect x="64" y={44 + i * 20} width={[56, 48, 52, 38][i]} height="4" rx="2" fill="#d1d5db" /><rect x="64" y={51 + i * 20} width={[34, 40, 26, 30][i]} height="3" rx="1.5" fill="#e5e7eb" /></g>
      ))}
      <rect x="140" y="40" width="40" height="64" rx="20" fill={INK} /><rect x="152" y="52" width="16" height="28" rx="8" fill="#cff26a" />
      <path d="M146 88c0 12 8 18 14 18s14-6 14-18" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" /><path d="M160 106v10" stroke={INK} strokeWidth="4" strokeLinecap="round" />
      <path d="M188 58c5 6 5 18 0 24M133 60c-5 5-5 15 0 20" fill="none" stroke="#f2994a" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
