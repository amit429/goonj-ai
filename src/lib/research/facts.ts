/**
 * The Instagram sections as short, checkable statements. Each is built from
 * the computed numbers alone; they are the key points for the Instagram part
 * and the only facts the model may use when it words a short answer.
 */
import { formatCompact } from "@/lib/format";
import type { Section, SectionKind } from "./types";

export type Fact = { id: string; kind: SectionKind; text: string };
const x = (n: number) => `${n.toFixed(1).replace(/\.0$/, "")}×`;

export function igFacts(sections: Section[]): Fact[] {
  const out: Omit<Fact, "id">[] = [];
  for (const s of sections) {
    switch (s.kind) {
      case "creators": {
        const top = s.creators[0];
        if (top) out.push({ kind: "creators", text: `@${top.username} leads the ${s.used.creators} creators found, with a median of ${formatCompact(top.medianViews)} views over their last ${top.reelsRead} reels.` });
        break;
      }
      case "top_reels": {
        const top = s.reels[0];
        if (top) out.push({ kind: "top_reels", text: `The strongest reel is @${top.creator}'s, at ${x(top.breakout)} that creator's usual (${formatCompact(top.views)} views), out of ${s.used.reels} reels read.` });
        break;
      }
      case "hooks": {
        const top = s.patterns[0];
        if (top) out.push({ kind: "hooks", text: `${top.label} hooks lead, with a ${x(top.medianBreakout)} median breakout score across ${top.reels} reels, and appear in ${top.share}% of the top reels.` });
        break;
      }
      case "formats": {
        const len = s.lengths[0];
        const aud = s.audio[0];
        if (len) out.push({ kind: "formats", text: `Reels of ${len.label} do best (${x(len.medianBreakout)} median breakout, ${len.share}% of reels read).${aud ? ` ${aud.label} reels score ${x(aud.medianBreakout)}.` : ""}` });
        break;
      }
      case "hashtags": {
        if (s.tags.length) out.push({ kind: "hashtags", text: `The top reels most often use ${s.tags.slice(0, 3).map((t) => t.tag).join(", ")}.` });
        break;
      }
      case "audio": {
        const top = s.sounds[0];
        if (top) out.push({ kind: "audio", text: `“${top.name}” is reused in ${top.reels} of the reels read, by ${top.creators} creators.` });
        break;
      }
      case "mine":
        for (const line of s.lines.slice(0, 3)) out.push({ kind: "mine", text: line });
        break;
    }
  }
  return out.map((f, i) => ({ ...f, id: `I${i + 1}` }));
}

/** Follow-ups to offer when the model gave none, based on what was and wasn't asked. */
export function defaultAskNext(show: SectionKind[], hasWeb: boolean, hasMine: boolean): string[] {
  const q: string[] = [];
  if (!show.includes("hooks")) q.push("What hooks are working in this niche?");
  if (!show.includes("formats")) q.push("Which formats and lengths work best?");
  if (!show.includes("hashtags")) q.push("Which hashtags do the top reels use?");
  if (!hasMine) q.push("Compare this with my own reels");
  if (!hasWeb) q.push("What do brands pay creators at this size?");
  return q.slice(0, 3);
}
