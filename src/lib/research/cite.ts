/**
 * Turning a grounded answer into numbered, checkable sources. Pure functions.
 *
 * Google's grounding metadata says which source supports which part of the
 * answer, by BYTE offsets into the UTF-8 text (so "₹" counts as 3). Markers
 * like [1,3] are put in at those offsets; everything else here works from the
 * markers, so a statement with no source can be told apart and left out.
 */
import type { AnswerTable, Seg, WebSource } from "./types";

export type Support = { segment?: { endIndex?: number }; groundingChunkIndices?: number[] };

/** Puts a [n,m] marker after each supported part of the text. `numberOf` maps a source's index to its number. */
export function insertCitations(text: string, supports: Support[], numberOf: (chunkIndex: number) => number | null): string {
  const bytes = Buffer.from(text, "utf8");
  const marks = supports
    .map((s) => ({ at: s.segment?.endIndex ?? -1, ns: [...new Set((s.groundingChunkIndices ?? []).map(numberOf).filter((n): n is number => n != null))].sort((a, b) => a - b) }))
    .filter((m) => m.at >= 0 && m.ns.length > 0)
    .sort((a, b) => b.at - a.at); // from the end, so earlier offsets stay valid
  let out = bytes;
  for (const m of marks) {
    let at = Math.min(m.at, out.length);
    while (at < out.length && (out[at] & 0xc0) === 0x80) at++; // never split a multi-byte character
    out = Buffer.concat([out.subarray(0, at), Buffer.from(`[${m.ns.join(",")}]`), out.subarray(at)]);
  }
  return out.toString("utf8");
}

const MARKER = /\[(\d+(?:\s*,\s*\d+)*)\]/g;

/** Renumbers sources in the order they are first cited, dropping the ones never cited. */
export function renumber(text: string, sources: WebSource[]): { text: string; sources: WebSource[] } {
  const map = new Map<number, number>();
  for (const m of text.matchAll(MARKER)) for (const n of m[1].split(",").map((x) => Number(x.trim()))) if (!map.has(n) && sources.some((s) => s.n === n)) map.set(n, map.size + 1);
  const rewritten = text.replace(MARKER, (_, group: string) => {
    const ns = [...new Set(group.split(",").map((x) => map.get(Number(x.trim()))).filter((n): n is number => n != null))].sort((a, b) => a - b);
    return ns.length ? `[${ns.join(",")}]` : "";
  });
  const kept = [...map.entries()].map(([oldN, newN]) => ({ ...sources.find((s) => s.n === oldN)!, n: newN })).sort((a, b) => a.n - b.n);
  return { text: rewritten, sources: kept };
}

/** Points every marker at the source that replaces it. `into` maps an old source number to the one kept. */
export function remapCitations(text: string, into: Map<number, number>): string {
  return text.replace(MARKER, (_, group: string) => {
    const ns = [...new Set(group.split(",").map((x) => into.get(Number(x.trim())) ?? Number(x.trim())))].sort((a, b) => a - b);
    return `[${ns.join(",")}]`;
  });
}

/** Sources that turned out to be the same page are merged (Google lists a page once per passage), and citations follow. */
export function mergeSameSources(text: string, sources: WebSource[]): { text: string; sources: WebSource[] } {
  const keep = new Map<string, WebSource>();
  const into = new Map<number, number>();
  for (const s of sources) {
    const key = s.url || `n${s.n}`;
    const first = keep.get(key);
    if (first) into.set(s.n, first.n);
    else keep.set(key, s);
  }
  if (into.size === 0) return { text, sources };
  return renumber(remapCitations(text, into), [...keep.values()]);
}

/** Splits text with [n] markers into plain text and citations (shown as superscripts). */
export function segmentsOf(text: string): Seg[] {
  const out: Seg[] = [];
  let last = 0;
  for (const m of text.matchAll(MARKER)) {
    if (m.index! > last) out.push({ t: "text", v: text.slice(last, m.index) });
    out.push({ t: "cite", n: m[1].split(",").map((x) => Number(x.trim())) });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push({ t: "text", v: text.slice(last) });
  return out.filter((s) => s.t !== "text" || s.v.length > 0);
}

export const hasCitation = (text: string) => /\[\d+(?:\s*,\s*\d+)*\]/.test(text);
export const stripMarkers = (text: string) => text.replace(MARKER, "").replace(/\s+([.,;:!?])/g, "$1").replace(/\s{2,}/g, " ").trim();
export const citationsIn = (text: string) => [...text.matchAll(MARKER)].flatMap((m) => m[1].split(",").map((x) => Number(x.trim())));

const clean = (s: string) => s.replace(/\*\*/g, "").replace(/(?<![\w*])\*(?!\s)([^*]+)\*/g, "$1").replace(/`/g, "").replace(/\s+/g, " ").trim();

export type ParsedBrief = { short: string; points: string[]; table: { headers: string[]; rows: { cells: string[]; sources: number[] }[] } | null; askNext: string[] };

/**
 * Reads the grounded answer: a labelled format when the model followed it
 * (SHORT ANSWER / KEY POINTS / TABLE / ASK NEXT), otherwise plain markdown
 * (first paragraph, bullets, tables). Only cited statements become key points.
 */
export function parseResearchText(text: string): ParsedBrief {
  const lines = text.replace(/\r/g, "").split("\n");
  const section = (name: RegExp) => {
    const i = lines.findIndex((l) => name.test(l.replace(/[*#:_]/g, "").trim().toLowerCase()));
    if (i < 0) return null;
    const rest = lines.slice(i + 1);
    const end = rest.findIndex((l) => /^(#{1,4}\s|\*{0,2}(short answer|key points|table|ask next|sources)\*{0,2}:?\s*$)/i.test(l.trim()) && l.trim().length > 0);
    return (end < 0 ? rest : rest.slice(0, end)).join("\n");
  };

  const labelled = { short: section(/^short answer$/), points: section(/^key points$/), table: section(/^table$/), next: section(/^ask next$/) };
  const bullets = (block: string) => block.split("\n").map((l) => l.trim()).filter((l) => /^([*\-•]|\d+[.)])\s+/.test(l)).map((l) => l.replace(/^([*\-•]|\d+[.)])\s+/, ""));

  // Table: pipe-separated lines, anywhere (or in the TABLE section)
  const tableLines = (labelled.table ?? text).split("\n").map((l) => l.trim()).filter((l) => l.startsWith("|") && l.endsWith("|"));
  let table: ParsedBrief["table"] = null;
  if (tableLines.length >= 3) {
    const cellsOf = (l: string) => l.slice(1, -1).split("|").map((c) => c.trim());
    const [head, , ...body] = tableLines;
    const headers = cellsOf(head).map(clean);
    const rows = body.map((l) => {
      const cells = cellsOf(l);
      return { cells: cells.map((c) => clean(stripMarkers(c))), sources: [...new Set(cells.flatMap((c) => citationsIn(c)))].sort((a, b) => a - b) };
    }).filter((r) => r.cells.some(Boolean));
    if (headers.length >= 2 && rows.length > 0) table = { headers, rows };
  }

  const prose = lines.filter((l) => l.trim() && !l.trim().startsWith("|") && !/^#{1,4}\s/.test(l.trim()) && !/^([*\-•]|\d+[.)])\s+/.test(l.trim()));
  const shortRaw = labelled.short ? labelled.short.split("\n").map((l) => l.trim()).filter(Boolean).join(" ") : (prose[0] ?? "");
  const pointRaw = labelled.points ? bullets(labelled.points) : bullets(lines.filter((l) => !l.trim().startsWith("|")).join("\n"));

  return {
    short: clean(shortRaw),
    // Nothing is stated without a source: bullets with no citation are left out.
    points: pointRaw.filter(hasCitation).map(clean).slice(0, 7),
    table,
    askNext: labelled.next ? bullets(labelled.next).map((q) => clean(stripMarkers(q))).filter((q) => q.length > 5).slice(0, 4) : [],
  };
}

/** The one figure worth setting in lime: a rupee range or amount, else a percentage. */
export function highlightOf(text: string): string | null {
  const plain = stripMarkers(text);
  return plain.match(/₹\s?[\d,.]+(?:\s?[kKlL]|\s?lakhs?)?(?:\s?[–-]\s?₹?\s?[\d,.]+(?:\s?[kKlL]|\s?lakhs?)?)?/)?.[0] ?? plain.match(/\d+(?:\.\d+)?\s?%/)?.[0] ?? null;
}

/** A readable label for a source, from its address: the last meaningful path part, else the site. */
export function labelFromUrl(url: string, host: string): string {
  try {
    const parts = new URL(url).pathname.split("/").filter(Boolean).filter((p) => !/^\d+$/.test(p));
    const last = parts[parts.length - 1];
    if (last) {
      const words = decodeURIComponent(last).replace(/\.[a-z0-9]{2,5}$/i, "").replace(/[-_+]+/g, " ").trim();
      if (words.length >= 6 && /[a-z]/i.test(words)) return words.charAt(0).toUpperCase() + words.slice(1);
    }
  } catch {
    /* fall through to the site name */
  }
  return host;
}

export const hostOf = (url: string, fallback: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return fallback;
  }
};

export type { AnswerTable };
