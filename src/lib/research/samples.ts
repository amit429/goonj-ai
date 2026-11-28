import type { WebResult } from "./types";

/**
 * Bundled sample briefs, shown when there is no Gemini key. They are labelled
 * as samples everywhere and carry placeholders, not figures: a sample must
 * never read like real research.
 */
type Sample = { match: RegExp; text: string; sources: string[] };

const SAMPLES: Sample[] = [
  {
    match: /rate|kitna dete|kitna lete|brands? pay|pricing|charge|rate card/i,
    sources: ["Creator rate guide (sample)", "Agency campaign report (sample)", "Marketing publication (sample)", "Creator platform guide (sample)"],
    text: `SHORT ANSWER:
Published rate guides put a single reel at this size in the ₹[low]–₹[high] range[1,3], with travel and finance brands at the upper end[2]. Usage rights and exclusivity usually add to the base fee[4].

KEY POINTS:
- Engagement rate moves the price more than follower count at this size[1].
- Hotel and hostel brands often pay partly in stays; ask for a cash floor[2].
- Bundles (1 reel + 2 stories) are the most common ask in travel briefs[3].

TABLE:
| Deliverable | Typical range | Source |
| --- | --- | --- |
| 1 reel | ₹[A]–₹[B][1,3] | |
| 1 reel + 2 stories | ₹[C]–₹[D][3] | |
| 30-day usage rights | +[X]% of fee[4] | |

ASK NEXT:
- How should I price usage rights?
- Which travel brands are hiring creators this month?
- Draft a rate card from this brief`,
  },
  {
    match: /algorithm|badla|badal|change|update|reels?.*(rule|new)/i,
    sources: ["Instagram announcement (sample)", "Creator news roundup (sample)", "Industry blog (sample)"],
    text: `SHORT ANSWER:
Instagram has been changing how Reels are ranked and shown; the details change often, so check the original announcement before acting on any single tip[1,2].

KEY POINTS:
- Original content is described as favoured over reposts[1].
- Longer Reels and the sharing options keep being adjusted[2].
- Creators are advised to watch their own retention numbers rather than chase one tip[3].

ASK NEXT:
- Which of these changes affect my reels?
- How do my reels compare on length?`,
  },
  {
    match: /hostel|brands? (working|jo|who)|collab|sponsor/i,
    sources: ["Hostel brand creator programme (sample)", "Travel trade news (sample)", "Creator platform listing (sample)"],
    text: `SHORT ANSWER:
Several hostel and stay brands run creator or barter programmes, and most ask for a reel plus stories in exchange for stays or a small fee[1,2].

KEY POINTS:
- Barter (free stay) is the common starting point; cash fees are usually negotiated[1].
- Brands tend to ask for tagged locations and a link in the caption[3].
- Apply with a short pitch and two relevant past reels[2].

ASK NEXT:
- Draft a pitch message for a hostel brand
- What should I charge on top of a free stay?`,
  },
  {
    match: /asci|disclos|guideline|paid partnership|#ad|advertis/i,
    sources: ["ASCI influencer guidelines (sample)", "Platform paid-partnership help page (sample)"],
    text: `SHORT ANSWER:
Indian advertising rules ask creators to disclose paid partnerships clearly and upfront, using the platform's paid-partnership label or an obvious tag such as #ad[1,2].

KEY POINTS:
- The disclosure must be easy to see, not buried among hashtags[1].
- The platform's own paid-partnership label is the simplest way to comply[2].

ASK NEXT:
- What counts as a paid partnership?
- Draft a disclosure line for my captions`,
  },
];

export function sampleWeb(question: string): WebResult | null {
  const hit = SAMPLES.find((s) => s.match.test(question));
  if (!hit) return null;
  return {
    text: hit.text,
    sources: hit.sources.map((title, i) => ({ n: i + 1, title, host: "sample", url: "" })),
    queries: [],
    by: "sample",
    searchedAt: new Date().toISOString(),
  };
}
