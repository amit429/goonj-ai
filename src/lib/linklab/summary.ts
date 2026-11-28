/**
 * The short answer at the top of a report. Facts are computed in code and
 * handed to the model with ids; the model only words them. Whatever it writes
 * is checked: a number that isn't one of the facts sends us back to the
 * rule-built sentence, so no figure on screen is ever the model's invention.
 */
import { formatCompact } from "@/lib/format";
import { HOOK_LABELS } from "@/lib/insights/features";
import { pct } from "./comments";
import type { PointId } from "./points";
import { reelMetrics } from "./metrics";
import type { CommentsRead, CompareRead, MediaSnap, OwnerSnap, SummaryRead, UsualSnap, VideoRead } from "./types";

export type Facts = {
  media: MediaSnap | null;
  owner: OwnerSnap | null;
  usual: UsualSnap | null;
  comments: CommentsRead | null;
  video: VideoRead | null;
  compare: CompareRead | null;
  points: PointId[];
};

const sec = (n: number) => `${n.toFixed(1).replace(/\.0$/, "")} seconds`;
const x = (n: number) => `${n.toFixed(1).replace(/\.0$/, "")}×`;

/** Short, numbered facts for the points asked about. These are the only numbers the answer may use. */
export function factLines(f: Facts, now = new Date()): { id: string; text: string; highlight: string }[] {
  const out: { id: string; text: string; highlight: string }[] = [];
  const who = f.owner ? `@${f.owner.username}` : "the creator";
  const m = f.media ? reelMetrics(f.media, f.usual, f.owner?.followers ?? null, now) : null;
  const want = (p: PointId) => f.points.includes(p);

  if (f.media && m && m.views != null && (want("views_vs_usual") || f.points.length === 0)) {
    out.push({ id: "views", text: `The reel has ${formatCompact(m.views)} views${m.ratio != null ? `, ${x(m.ratio)} ${who}'s usual of ${formatCompact(m.usual)}` : ""}.`, highlight: m.ratio != null ? x(m.ratio) : formatCompact(m.views) });
  }
  if (want("hook_timing") && f.video) {
    out.push({ id: "hook", text: `The hook lands at ${sec(f.video.hookAtS)}: "${f.video.hookLine.slice(0, 90)}"${f.video.hookKind !== "spoken" ? ` (${f.video.hookKind})` : ""}.`, highlight: sec(f.video.hookAtS) });
  }
  if (want("comment_mood") && f.comments && f.comments.read > 0) {
    const c = f.comments;
    const top = c.themes[0];
    out.push({ id: "mood", text: `Of ${c.read} comments read, ${pct(c.mood.positive, c.read)}% are positive, ${pct(c.mood.question, c.read)}% ask for something, ${pct(c.mood.negative, c.read)}% doubt it.${top ? ` The biggest theme is "${top.label}" (${top.count}).` : ""}`, highlight: `${pct(c.mood.positive, c.read)}%` });
  }
  if (want("compare_mine") && f.compare) {
    const c = f.compare;
    const parts = [
      c.theirs.hookAtS != null && c.basis.hookAtS != null ? `hook at ${sec(c.theirs.hookAtS)} against your ${sec(c.basis.hookAtS)}` : null,
      c.theirs.length != null && c.basis.medianLength != null ? `${Math.round(c.theirs.length)}s long against your ${Math.round(c.basis.medianLength)}s` : null,
      c.theirs.commentsPer1k != null && c.basis.commentsPer1k != null ? `${c.theirs.commentsPer1k} comments per 1K views against your ${c.basis.commentsPer1k}` : null,
    ].filter(Boolean);
    if (parts.length) out.push({ id: "compare", text: `Against ${c.basis.label}: ${parts.join("; ")}.`, highlight: parts[0]!.split(" against")[0] });
  }
  if (want("audio_trend") && f.media) out.push({ id: "audio", text: f.media.audio === "licensed" ? `It uses licensed audio${f.media.audioName ? ` ("${f.media.audioName}")` : ""}.` : f.media.audio === "original" ? "It uses the creator's original audio." : "No audio information was available.", highlight: "audio" });
  if (want("caption_hashtags") && f.media) out.push({ id: "caption", text: `The caption opens with "${f.media.hookText.slice(0, 80)}" and has ${f.media.hashtags.length} hashtag${f.media.hashtags.length === 1 ? "" : "s"}; it reads as a ${HOOK_LABELS[f.media.hookType].toLowerCase()} hook.`, highlight: `${f.media.hashtags.length}` });
  if (want("posting_time") && f.media) out.push({ id: "time", text: `It went up on ${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][f.media.weekday - 1]} at ${f.media.postedHour}:00 IST${f.usual?.postingWindow ? `; their reels usually do best on ${f.usual.postingWindow}` : ""}.`, highlight: `${f.media.postedHour}:00` });

  // A profile report has no single reel: say who they are and what works for them.
  if (!f.media && f.owner && f.usual) {
    const best = f.usual.hookMix[0];
    out.push({ id: "profile", text: `${who} has ${formatCompact(f.owner.followers)} followers and a usual of ${formatCompact(f.usual.median)} views per reel (${f.usual.reelsRead} reels read).${best ? ` Their best hook type is ${HOOK_LABELS[best.type].toLowerCase()} at ${formatCompact(best.medianViews)} median views.` : ""}`, highlight: formatCompact(f.usual.median) });
  }
  return out;
}

/** The sentence built from the facts alone: what is shown when there is no key, or the model slipped. */
export function ruleSummary(f: Facts, now = new Date()): SummaryRead {
  const facts = factLines(f, now);
  const text = facts.length ? facts.map((l) => l.text).join(" ") : "Not enough was readable to say much yet.";
  const highlight = facts[0] && text.includes(facts[0].highlight) ? facts[0].highlight : null;
  return { text, highlight, by: "rules", points: f.points };
}

const numbersIn = (s: string) => (s.match(/\d[\d,]*\.?\d*/g) ?? []).map((n) => n.replace(/,/g, "").replace(/\.$/, ""));

/** True when every number in the text is one of the facts' numbers. */
export function numbersAreGrounded(text: string, facts: string): boolean {
  const allowed = new Set(numbersIn(facts));
  return numbersIn(text).every((n) => allowed.has(n));
}
