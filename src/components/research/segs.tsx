import type { Seg } from "@/lib/research/types";

/** Splits the first text piece containing `figure` so it can be set in bold. */
export function withHighlight(segs: Seg[], figure: string | null): (Seg | { t: "mark"; v: string })[] {
  if (!figure) return segs;
  const out: (Seg | { t: "mark"; v: string })[] = [];
  let done = false;
  for (const s of segs) {
    const at = !done && s.t === "text" ? s.v.indexOf(figure) : -1;
    if (s.t === "text" && at >= 0) {
      done = true;
      if (at > 0) out.push({ t: "text", v: s.v.slice(0, at) });
      out.push({ t: "mark", v: figure });
      if (at + figure.length < s.v.length) out.push({ t: "text", v: s.v.slice(at + figure.length) });
    } else out.push(s);
  }
  return out;
}

/** Text with citations as small superscript numbers linking to the sources, and Instagram facts marked "IG". */
export function Segs({ segs }: { segs: (Seg | { t: "mark"; v: string })[] }) {
  return (
    <>
      {segs.map((s, i) =>
        s.t === "text" ? (
          <span key={i}>{s.v}</span>
        ) : s.t === "mark" ? (
          <strong key={i} className="font-bold">{s.v}</strong>
        ) : s.t === "cite" ? (
          <sup key={i} className="ml-0.5 text-[0.7em] font-semibold text-violet">
            {s.n.map((n, j) => <span key={n}>{j > 0 && ","}<a href={`#source-${n}`} aria-label={`Source ${n}`} className="hover:underline">{n}</a></span>)}
          </sup>
        ) : (
          <sup key={i} className="ml-0.5"><a href={`#section-${s.section}`} aria-label="Instagram data below" className="rounded bg-violet-soft px-1 text-[0.65em] font-bold text-violet hover:underline">IG</a></sup>
        ),
      )}
    </>
  );
}
