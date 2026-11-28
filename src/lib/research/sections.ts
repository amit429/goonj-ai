/**
 * The Instagram part of a research brief, computed from reels actually read
 * (design doc § niche tools). Every section states what "top" means and how
 * many creators and reels it used. Pure: the model never produces a number here.
 */
import { formatCompact } from "@/lib/format";
import { HOOK_LABELS, lengthBucketOf, median, type HookType } from "@/lib/insights/features";
import type { NicheCreator } from "@/lib/niche/rank";
import { type NicheScan, type ScanReel, type Section, type SectionKind, SECTION_TITLES } from "./types";

const x = (n: number) => `${n.toFixed(1).replace(/\.0$/, "")}×`;
const round1 = (n: number) => Math.round(n * 10) / 10;
const used = (scan: NicheScan) => ({ creators: scan.creators.length, reels: scan.reels.length });

/** The reels that broke out the most: the top quarter by breakout score (at least 5, or all if fewer). */
export const topQuarter = (reels: ScanReel[]) => [...reels].sort((a, b) => b.breakout - a.breakout).slice(0, Math.max(5, Math.ceil(reels.length / 4)));

export type MineStats = { username: string; medianViews: number | null; medianLength: number | null; hookMix: { type: HookType; reels: number; medianRatio: number }[] };

export function creatorsSection(scan: NicheScan, range: { min: number | null; max: number | null }): Section {
  const sized = range.min || range.max ? ` · ${formatCompact(range.min ?? 0)}–${range.max ? formatCompact(range.max) : "any size"} followers` : "";
  return { kind: "creators", title: SECTION_TITLES.creators, creators: scan.creators.slice(0, 10), basis: `Ranked by median views over each creator's last 12 reels${sized}`, used: used(scan) };
}

export function topReelsSection(scan: NicheScan): Section {
  const reels = [...scan.reels].sort((a, b) => b.breakout - a.breakout).slice(0, 8);
  return { kind: "top_reels", title: SECTION_TITLES.top_reels, reels, basis: "Ranked by breakout score: a reel's views ÷ its own creator's median views, so a small creator's hit counts as much as a big one's", used: used(scan) };
}

export function hooksSection(scan: NicheScan): Section {
  const winners = new Set(topQuarter(scan.reels).map((r) => r.shortcode));
  const by = new Map<HookType, ScanReel[]>();
  for (const r of scan.reels) by.set(r.hookType, [...(by.get(r.hookType) ?? []), r]);
  const patterns = [...by.entries()]
    .filter(([, list]) => list.length >= 2)
    .map(([type, list]) => ({
      type,
      label: HOOK_LABELS[type],
      reels: list.length,
      share: Math.round((list.filter((r) => winners.has(r.shortcode)).length / Math.max(winners.size, 1)) * 100),
      medianBreakout: round1(median(list.map((r) => r.breakout)) ?? 0),
      examples: [...list].sort((a, b) => b.breakout - a.breakout).slice(0, 2).map((r) => ({ title: r.title, creator: r.creator, views: r.views, breakout: round1(r.breakout), permalink: r.permalink })),
    }))
    .sort((a, b) => b.medianBreakout - a.medianBreakout);
  return { kind: "hooks", title: SECTION_TITLES.hooks, patterns, basis: `Hooks read from each reel's first caption line, grouped by pattern, ranked by median breakout score. "Share" is the part of the ${winners.size} top-quartile reels that use the pattern`, used: used(scan) };
}

export function formatsSection(scan: NicheScan): Section {
  const total = Math.max(scan.reels.length, 1);
  const group = (key: (r: ScanReel) => string | null) => {
    const by = new Map<string, ScanReel[]>();
    for (const r of scan.reels) { const k = key(r); if (k) by.set(k, [...(by.get(k) ?? []), r]); }
    return [...by.entries()].map(([label, list]) => ({ label, reels: list.length, share: Math.round((list.length / total) * 100), medianBreakout: round1(median(list.map((r) => r.breakout)) ?? 0) })).sort((a, b) => b.medianBreakout - a.medianBreakout);
  };
  return {
    kind: "formats", title: SECTION_TITLES.formats,
    lengths: group((r) => lengthBucketOf(r.durationS)),
    audio: group((r) => (r.audio === "licensed" ? "Licensed / trending audio" : r.audio === "original" ? "Original audio" : null)),
    basis: "Length and audio of each reel, with the share of reels and their median breakout score", used: used(scan),
  };
}

export function hashtagsSection(scan: NicheScan): Section {
  const winners = topQuarter(scan.reels);
  const count = new Map<string, number>();
  for (const r of winners) for (const t of new Set(r.hashtags)) count.set(t, (count.get(t) ?? 0) + 1);
  const tags = [...count.entries()].filter(([, n]) => n >= 2).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([tag, reels]) => ({ tag, reels }));
  return { kind: "hashtags", title: SECTION_TITLES.hashtags, tags, basis: `Hashtags used by at least 2 of the ${winners.length} top-quartile reels`, used: used(scan) };
}

export function audioSection(scan: NicheScan): Section {
  const by = new Map<string, ScanReel[]>();
  for (const r of scan.reels) if (r.audio === "licensed" && r.audioName) by.set(r.audioName, [...(by.get(r.audioName) ?? []), r]);
  const sounds = [...by.entries()].filter(([, l]) => l.length >= 2).map(([name, l]) => ({ name, reels: l.length, creators: new Set(l.map((r) => r.creator)).size })).sort((a, b) => b.reels - a.reels).slice(0, 8);
  return { kind: "audio", title: SECTION_TITLES.audio, sounds, basis: "Licensed sounds used in at least 2 of the reels read. Instagram doesn't publish what is trending, so this is reuse in these reels only", used: used(scan) };
}

/** Their niche against your own page: only statements both sides can back with a number. */
export function mineSection(scan: NicheScan, mine: MineStats): Section {
  const creatorMedian = median(scan.creators.map((c) => c.medianViews));
  const winners = topQuarter(scan.reels);
  const winLen = median(winners.map((r) => r.durationS).filter((v): v is number => v != null));
  const nicheTop = (hooksSection(scan) as Extract<Section, { kind: "hooks" }>).patterns[0];
  const myTop = [...mine.hookMix].sort((a, b) => b.medianRatio - a.medianRatio)[0];
  const rows: { label: string; yours: string; niche: string }[] = [];
  const lines: string[] = [];
  if (mine.medianViews != null && creatorMedian != null) {
    rows.push({ label: "Median views per reel", yours: formatCompact(mine.medianViews), niche: formatCompact(creatorMedian) });
    lines.push(`Your usual is ${formatCompact(mine.medianViews)} views a reel; the middle of the ${scan.creators.length} creators found is ${formatCompact(creatorMedian)}.`);
  }
  if (mine.medianLength != null && winLen != null) {
    rows.push({ label: "Typical length", yours: `${Math.round(mine.medianLength)}s`, niche: `${Math.round(winLen)}s (top reels)` });
    if (Math.abs(mine.medianLength - winLen) >= 6) lines.push(`Top reels here run about ${Math.round(winLen)}s; yours about ${Math.round(mine.medianLength)}s.`);
  }
  if (nicheTop && myTop) {
    rows.push({ label: "Best hook type", yours: `${HOOK_LABELS[myTop.type]} (${x(myTop.medianRatio)} your usual)`, niche: `${nicheTop.label} (${x(nicheTop.medianBreakout)})` });
    lines.push(nicheTop.type === myTop.type ? `${nicheTop.label} hooks lead both for you and in this niche.` : `${nicheTop.label} hooks lead in this niche (${x(nicheTop.medianBreakout)}); your best so far is ${HOOK_LABELS[myTop.type].toLowerCase()}.`);
  }
  return { kind: "mine", title: SECTION_TITLES.mine, rows, lines, basis: `Your reels (@${mine.username}) against ${scan.creators.length} creators and ${scan.reels.length} reels read`, used: used(scan) };
}

const BUILDERS: Record<Exclude<SectionKind, "mine" | "creators">, (scan: NicheScan) => Section> = { top_reels: topReelsSection, hooks: hooksSection, formats: formatsSection, hashtags: hashtagsSection, audio: audioSection };

/** The sections asked for, in the order the creator would read them. */
export function buildSections(scan: NicheScan, show: SectionKind[], range: { min: number | null; max: number | null }): Section[] {
  const order: SectionKind[] = ["creators", "top_reels", "hooks", "formats", "hashtags", "audio"];
  return order.filter((k) => show.includes(k)).map((k) => (k === "creators" ? creatorsSection(scan, range) : BUILDERS[k as keyof typeof BUILDERS](scan)));
}

export type { NicheCreator };
