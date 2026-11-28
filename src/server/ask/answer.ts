import "server-only";
import type { AnswerSources, Block, PostItem } from "@/lib/ask/blocks";
import { NOT_YET_COPY, type AskPlan, type Preset } from "@/lib/ask/plan";
import { formatCompact } from "@/lib/format";
import { bestFormat, bestPostingTime, competitorTopPosts, explainLastReel, titleOf } from "@/lib/insights/presets";
import {
  describeFilters,
  METRIC_LABELS,
  metricValue,
  periodLabel,
  runQuery,
  understoodChips,
  type GroupStats,
  type Metric,
  type PostQuery,
  type QueryPost,
  type QueryResult,
} from "@/lib/insights/query";
import type { AskContext } from "./context";
import { createPendingAction, decidePendingAction, openPendingAction, type AnswerMeta } from "./store";
import { writeHeadline, type Headline } from "./writer";
import { answerBrainstorm } from "./brainstorm";
import { answerDump } from "./dump";

export type Emit = (event: "status" | "block" | "sources", data: unknown) => void;

export type Answer = { blocks: Block[]; meta: AnswerMeta; summary?: string; sources?: AnswerSources };

const EXAMPLES = [
  "October ke reels jo raat 8 baje ke baad post hue, baaki se compare karo",
  "Meri last reel kyun nahi chali?",
  "Carousels vs reels, last 60 days",
];

// ─── Formatting helpers ─────────────────────────────────────────────────────

const ratioText = (r: number | null) => (r == null ? "—" : `${r.toFixed(1)}×`);
const pct = (r: number | null) => (r == null ? "—" : `${(r * 100).toFixed(1)}%`);

function metricDisplay(metric: Metric, v: number | null): string {
  if (v == null) return "—";
  if (metric === "engagementRate") return pct(v);
  if (metric === "medianRatio") return ratioText(v);
  if (metric === "commentRate") return v.toFixed(1);
  if (metric === "count") return String(v);
  return formatCompact(Math.round(v));
}

const postItem = (p: QueryPost): PostItem => ({
  id: p.id,
  title: titleOf(p),
  views: p.views,
  ratio: p.ratio,
  thumbnailUrl: p.thumbnailUrl,
  permalink: p.permalink,
});

function relative(date: Date | null): string | null {
  if (!date) return null;
  const mins = Math.round((Date.now() - date.getTime()) / 60_000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

function sourcesFor(ctx: AskContext, posts: string | null, missing: string[] = []): AnswerSources {
  return {
    source: `Your account · ${ctx.source === "sample" ? "sample data" : "public data via HikerAPI"}`,
    posts,
    synced: relative(ctx.syncedAt),
    missing,
  };
}

const unitOf = (q: PostQuery) => (q.filters?.type?.length === 1 ? { reel: "reels", carousel: "carousels", photo: "photos" }[q.filters.type[0]] : "posts");

// ─── Analytics: a PostQuery ─────────────────────────────────────────────────

function templateHeadline(r: QueryResult): Headline {
  const metric = r.primaryMetric;
  const label = METRIC_LABELS[metric].toLowerCase();
  const unit = unitOf(r.query);
  if (r.matched.length === 0 && r.groups.every((g) => g.count === 0)) {
    return { text: `No ${unit} match that in ${periodLabel(r.period)}.` };
  }
  if (r.query.compareTo && r.groups[0]?.count === 0) {
    const what = describeFilters(r.query.filters, { short: true }).toLowerCase() || "those conditions";
    return { text: `None of your ${unit} in ${periodLabel(r.period)} match ${what}, so there's nothing to compare.` };
  }
  if (r.comparison && r.query.compareTo === "rest") {
    const what = describeFilters(r.query.filters, { short: true }).toLowerCase() || "these";
    const ratio = r.comparison.ratio;
    const phrase = ratio == null ? "no comparable numbers" : `${ratio.toFixed(1)}× the ${label}`;
    return {
      text: `${unit[0].toUpperCase()}${unit.slice(1)} ${what} got ${phrase} of your other ${unit} (${metricDisplay(metric, r.comparison.a)} vs ${metricDisplay(metric, r.comparison.b)}).`,
      highlight: ratio == null ? undefined : phrase,
    };
  }
  if (r.comparison && r.query.compareTo === "previousPeriod") {
    const ratio = r.comparison.ratio;
    const change = ratio == null ? null : Math.round((ratio - 1) * 100);
    const phrase = change == null ? "no earlier data to compare" : `${change >= 0 ? "up" : "down"} ${Math.abs(change)}%`;
    return { text: `Your ${label} is ${phrase} on the previous period (${metricDisplay(metric, r.comparison.a)} vs ${metricDisplay(metric, r.comparison.b)}).`, highlight: change == null ? undefined : phrase };
  }
  if (r.query.groupBy && r.groups.length > 1) {
    const ranked = r.groups.filter((g) => g.count >= 3);
    const best = ranked[0] ?? r.groups[0];
    const worst = ranked.length > 1 ? ranked[ranked.length - 1] : null;
    const phrase = `${metricDisplay(metric, metricValue(best, metric))} ${label}`;
    return {
      text: `${best.label} leads with ${phrase}${worst && worst !== best ? `; ${worst.label} is lowest at ${metricDisplay(metric, metricValue(worst, metric))}` : ""}.`,
      highlight: phrase,
    };
  }
  const g = r.groups[0];
  if (r.query.limit) {
    const phrase = `${metricDisplay("medianViews", g.medianViews)} median views`;
    return { text: `Your top ${g.count} ${unit}${describeFilters(r.query.filters, { short: true }) ? ` (${describeFilters(r.query.filters, { short: true }).toLowerCase()})` : ""} have ${phrase}, ${ratioText(g.medianRatio)} your usual.`, highlight: phrase };
  }
  const phrase = `${metricDisplay(metric, metricValue(g, metric))} ${label}`;
  return { text: `${g.count} ${unit} matched in ${periodLabel(r.period)}, with ${phrase}.`, highlight: phrase };
}

function factsOf(r: QueryResult): string[] {
  const facts = [`Period: ${periodLabel(r.period)}`, `Filters: ${describeFilters(r.query.filters) || "none"}`];
  for (const g of r.groups) {
    facts.push(
      `${g.label}: ${g.count} posts, median views ${metricDisplay("medianViews", g.medianViews)}, ${ratioText(g.medianRatio)} usual, engagement ${pct(g.engagementRate)}${g.saves != null ? `, saves ${g.saves}` : ""}`,
    );
  }
  if (r.comparison?.ratio != null) facts.push(`Ratio between the first two groups on ${METRIC_LABELS[r.comparison.metric]}: ${r.comparison.ratio.toFixed(1)}×`);
  return facts;
}

function tableFor(r: QueryResult): Block | null {
  const metric = r.primaryMetric;
  if (r.query.limit && !r.query.groupBy && !r.query.compareTo) {
    const date = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "Asia/Kolkata" });
    return {
      type: "table",
      columns: ["Post", "Posted", "Views", "Vs usual", "Likes"],
      rows: r.matched.map((p) => [titleOf(p), date.format(p.takenAt), formatCompact(p.views), ratioText(p.ratio), formatCompact(p.likes)]),
    };
  }
  const groups = r.groups.filter((g) => g.count > 0 || r.query.compareTo);
  if (groups.length === 0) return null;
  const extra: Metric[] = (["medianViews", "engagementRate"] as Metric[]).filter((m) => m !== metric);
  const columns = ["Group", r.query.filters?.type?.length === 1 ? "Reels" : "Posts", METRIC_LABELS[metric], ...extra.map((m) => (m === "engagementRate" ? "Eng." : METRIC_LABELS[m]))];
  const best = groups.reduce((bi, g, i, all) => ((metricValue(g, metric) ?? -1) > (metricValue(all[bi], metric) ?? -1) ? i : bi), 0);
  return {
    type: "table",
    columns: metric === "count" ? columns.filter((_, i) => i !== 2) : columns,
    rows: groups.map((g: GroupStats) => {
      const row = [g.label, g.count, metricDisplay(metric, metricValue(g, metric)), ...extra.map((m) => metricDisplay(m, metricValue(g, m)))];
      return metric === "count" ? row.filter((_, i) => i !== 2) : row;
    }),
    highlightRow: groups.length > 1 ? best : undefined,
  };
}

function chartFor(r: QueryResult): Block | null {
  const metric = r.primaryMetric === "count" ? "medianViews" : r.primaryMetric;
  const groups = r.groups.filter((g) => metricValue(g, metric) != null);
  if (groups.length < 2 || groups.length > 8 || (r.query.limit && !r.query.groupBy)) return null;
  const max = Math.max(...groups.map((g) => metricValue(g, metric) ?? 0));
  return {
    type: "chart",
    bars: groups.map((g) => {
      const v = metricValue(g, metric) ?? 0;
      return { label: g.label, value: v, display: metricDisplay(metric, v), highlight: v === max };
    }),
  };
}

function postsBehind(r: QueryResult, ctxPosts: QueryPost[]): Block | null {
  const ids = new Set(r.groups.flatMap((g) => g.postIds));
  const list = (r.query.limit ? r.matched : ctxPosts.filter((p) => ids.has(p.id))).sort((a, b) => (b.views ?? -1) - (a.views ?? -1));
  if (list.length === 0) return null;
  return {
    type: "posts",
    title: `The ${list.length} ${unitOf(r.query)} behind this`,
    items: list.slice(0, 8).map(postItem),
  };
}

function followupsFor(q: PostQuery): string[] {
  const items: string[] = [];
  if (q.compareTo === "rest" && !q.filters?.language) items.push("Sirf Hindi wale reels");
  if (q.filters?.type?.[0] === "reel") items.push("Same for carousels");
  if (q.groupBy !== "hookType") items.push("Kaunsa hook type sabse accha chala?");
  // Tracking is always on offer; the other suggestions fill the remaining two slots.
  return [...items.slice(0, 2), "Ye har hafte track karo"];
}

async function answerQuery(text: string, query: PostQuery, ctx: AskContext, emit: Emit): Promise<Answer> {
  const own = query.account === "me" || query.account === ctx.username;
  const competitor = own ? null : ctx.competitors.find((c) => c.username === query.account.replace(/^@/, ""));
  if (!own && !competitor) {
    return {
      blocks: [
        { type: "understood", intent: "Analytics", chips: understoodChips(query, new Date()) },
        { type: "notice", tone: "info", title: `@${query.account} isn't one of your tracked accounts`, text: "Add them as a competitor first; then you can ask about their posts." },
      ],
      meta: { intent: "query" },
    };
  }

  emit("status", { label: own ? "Checking your posts" : `Checking @${competitor!.username}'s posts` });
  const posts = own ? ctx.posts : competitor!.posts;
  const result = runQuery(posts, query, new Date());
  const understood: Block = { type: "understood", intent: "Analytics", chips: understoodChips(result.query, new Date()) };
  emit("block", understood);

  const fallback = templateHeadline(result);
  const nothingMatched = result.groups[0]?.count === 0 || result.groups.every((g) => g.count === 0);
  const headline = nothingMatched ? fallback : await writeHeadline(text, factsOf(result), fallback);

  const blocks: Block[] = [understood, { type: "headline", text: headline.text, highlight: headline.highlight }];
  if (nothingMatched) {
    blocks.push({ type: "followups", items: ["Last 90 days instead", ...followupsFor(result.query).slice(0, 2)] });
    return {
      blocks,
      meta: { intent: "query", query: result.query, headline: headline.text },
      summary: "No matches",
      sources: sourcesFor(ctx, `${result.scopeCount} posts checked, ${periodLabel(result.period)}`),
    };
  }
  const table = tableFor(result);
  const chart = chartFor(result);
  const behind = postsBehind(result, posts);
  if (table) blocks.push(table);
  if (chart) blocks.push(chart);
  if (behind) blocks.push(behind);
  for (const warning of result.warnings) blocks.push({ type: "note", text: warning });
  blocks.push({ type: "followups", items: followupsFor(result.query) });

  const total = result.groups.reduce((s, g) => s + g.count, 0);
  const missing = query.metrics.some((m) => m === "saves") ? [] : ["Reach and watch time aren't public"];
  return {
    blocks,
    meta: { intent: "query", query: result.query, headline: headline.text },
    summary: headline.highlight ?? `${total} ${unitOf(result.query)}`,
    sources: sourcesFor(ctx, `${total} ${unitOf(result.query)}, ${periodLabel(result.period)}`, missing),
  };
}

// ─── Presets ────────────────────────────────────────────────────────────────

async function answerPreset(text: string, preset: Preset, ctx: AskContext, emit: Emit): Promise<Answer> {
  const now = new Date();
  const recent = ctx.posts.filter((p) => p.takenAt.getTime() >= now.getTime() - 90 * 86400_000);

  if (preset === "explain_last") {
    emit("status", { label: "Comparing your last reel with your top 10" });
    const r = explainLastReel(recent, ctx.usual);
    if (!r) return { blocks: [{ type: "notice", tone: "info", title: "No reels yet", text: "Once you post reels, I can explain how each one did." }], meta: { intent: "preset" } };
    const views = formatCompact(r.target.views);
    const fallback: Headline = r.flopped
      ? { text: `"${titleOf(r.target)}" got ${views} views, about ${ratioText(r.ratio)} your usual${r.reasons.length ? `. ${r.reasons.length === 1 ? "One difference stands out" : "Two differences stand out"}.` : "."}`, highlight: `${ratioText(r.ratio)} your usual` }
      : { text: `"${titleOf(r.target)}" is doing fine: ${views} views, ${ratioText(r.ratio)} your usual.`, highlight: `${ratioText(r.ratio)} your usual` };
    const facts = [
      `Last reel "${titleOf(r.target)}": ${views} views, ${ratioText(r.ratio)} usual (usual ${formatCompact(r.usual)})`,
      ...r.reasons.map((x) => `${x.title}: ${x.detail}`),
    ];
    const headline = await writeHeadline(text, facts, fallback);
    const blocks: Block[] = [
      { type: "understood", intent: "Analytics", chips: ["Your last reel", "vs your top 10", "Last 90 days"] },
      { type: "headline", text: headline.text, highlight: headline.highlight },
    ];
    if (r.reasons.length) blocks.push({ type: "reasons", items: r.reasons.map(({ title, detail }) => ({ title, detail })) });
    else if (!r.enoughData) blocks.push({ type: "note", text: "Not enough reels yet to find patterns (needs at least 8)." });
    else if (r.flopped) blocks.push({ type: "note", text: "Nothing about its timing, hook, length or audio stands out against your top reels — it may simply have been the topic." });
    blocks.push({ type: "posts", title: "Your last reel next to your top 3", items: [r.target, ...r.top].map(postItem) });
    if (r.bestWindow) blocks.push({ type: "note", text: `Next step: your best window is ${r.bestWindow.label} (${ratioText(r.bestWindow.lift)} your usual). A re-cut of the first 3 seconds posted then is worth a try.` });
    blocks.push({ type: "followups", items: ["Kab post karun?", "Kaunsa format chal raha hai?", "Is mahine kaunsa hook type sabse accha chala?"] });
    return {
      blocks,
      meta: { intent: "preset", headline: headline.text },
      summary: r.flopped ? `${ratioText(r.ratio)} usual` : "Doing fine",
      sources: sourcesFor(ctx, `${recent.filter((p) => p.type === "reel").length} reels, last 90 days`, ["Watch time and drop-off aren't public"]),
    };
  }

  if (preset === "best_time") {
    emit("status", { label: "Checking when your reels do best" });
    const { slots, window } = bestPostingTime(recent);
    const fallback: Headline = window
      ? { text: `Your best window is ${window.label}: ${ratioText(window.lift)} your usual views.`, highlight: window.label }
      : { text: "Not enough reels yet to find a best time." };
    const headline = await writeHeadline(text, [fallback.text, ...slots.map((s) => `${s.label}: ${s.reels} reels, ${ratioText(s.ratio)} usual`)], fallback);
    return {
      blocks: [
        { type: "understood", intent: "Analytics", chips: ["Best time to post", "Reels", "Last 90 days"] },
        { type: "headline", text: headline.text, highlight: headline.highlight },
        { type: "table", columns: ["Time (IST)", "Reels", "Vs usual"], rows: slots.map((s) => [s.label, s.reels, ratioText(s.ratio)]), highlightRow: slots.length ? 0 : undefined },
        ...(slots.length >= 2 ? [{ type: "chart" as const, bars: slots.map((s, i) => ({ label: s.label, value: s.ratio, display: ratioText(s.ratio), highlight: i === 0 })) }] : []),
        { type: "note", text: "Time slots need at least 3 reels to count. Posts like this did better; that doesn't prove the time caused it." },
        { type: "followups", items: ["Weekend vs weekday reels", "Meri last reel kyun nahi chali?", "Ye har hafte track karo"] },
      ],
      meta: { intent: "preset", headline: headline.text },
      summary: window?.label,
      sources: sourcesFor(ctx, `${recent.filter((p) => p.type === "reel").length} reels, last 90 days`),
    };
  }

  if (preset === "best_format") {
    emit("status", { label: "Comparing formats and lengths" });
    const { formats, lengths } = bestFormat(recent, ctx.followers);
    const bestLength = [...lengths].filter((l) => l.posts >= 3).sort((a, b) => (b.ratio ?? 0) - (a.ratio ?? 0))[0];
    const fallback: Headline = {
      text: `Reels are ${formats.find((f) => f.label === "Reels")?.posts ?? 0} of your last ${recent.length} posts${bestLength ? `, and ${bestLength.label} reels do best at ${ratioText(bestLength.ratio)} your usual` : ""}.`,
      highlight: bestLength ? `${bestLength.label} reels` : undefined,
    };
    const headline = await writeHeadline(text, [fallback.text, ...lengths.map((l) => `${l.label}: ${l.posts} reels, ${ratioText(l.ratio)} usual`)], fallback);
    return {
      blocks: [
        { type: "understood", intent: "Analytics", chips: ["Formats", "Lengths", "Last 90 days"] },
        { type: "headline", text: headline.text, highlight: headline.highlight },
        { type: "table", columns: ["Format", "Posts", "Median views", "Eng."], rows: formats.map((f) => [f.label, f.posts, formatCompact(f.medianViews), pct(f.engagement)]) },
        { type: "table", columns: ["Reel length", "Reels", "Median views", "Vs usual"], rows: lengths.map((l) => [l.label, l.posts, formatCompact(l.medianViews), ratioText(l.ratio)]), highlightRow: bestLength ? lengths.indexOf(bestLength) : undefined },
        { type: "note", text: "Engagement is per view for reels and per follower for carousels and photos (Instagram doesn't show their views)." },
        { type: "followups", items: ["Carousels vs reels, last 60 days", "Kab post karun?", "Ye har hafte track karo"] },
      ],
      meta: { intent: "preset", headline: headline.text },
      summary: bestLength ? `${bestLength.label} reels win` : undefined,
      sources: sourcesFor(ctx, `${recent.length} posts, last 90 days`),
    };
  }

  // competitors
  emit("status", { label: "Checking your competitors' latest posts" });
  if (ctx.competitors.length === 0) {
    return {
      blocks: [{ type: "notice", tone: "info", title: "No competitors tracked yet", text: "Pick creators to keep an eye on during onboarding or in Settings, then ask again." }],
      meta: { intent: "preset" },
    };
  }
  const picks = competitorTopPosts(ctx.competitors, 7, now);
  const top = picks[0];
  const fallback: Headline = top
    ? { text: `@${top.username}'s "${titleOf(top.post)}" is the biggest breakout this week: ${ratioText(top.ratio)} their usual views.`, highlight: `${ratioText(top.ratio)} their usual views` }
    : { text: `None of your ${ctx.competitors.length} competitors posted a reel in the last 7 days.` };
  const headline = await writeHeadline(text, picks.map((p) => `@${p.username}: "${titleOf(p.post)}" ${formatCompact(p.post.views)} views, ${ratioText(p.ratio)} their usual`), fallback);
  return {
    blocks: [
      { type: "understood", intent: "Competitors", chips: [`${ctx.competitors.length} tracked accounts`, "Last 7 days", "Vs their own usual"] },
      { type: "headline", text: headline.text, highlight: headline.highlight },
      ...(picks.length
        ? [
            { type: "table" as const, columns: ["Account", "Best reel this week", "Views", "Vs their usual"], rows: picks.map((p) => [`@${p.username}`, titleOf(p.post), formatCompact(p.post.views), ratioText(p.ratio)]), highlightRow: 0 },
            { type: "posts" as const, title: "Their best reels this week", items: picks.slice(0, 8).map((p) => postItem(p.post)) },
          ]
        : []),
      { type: "note", text: "Each account is ranked against its own usual, so a small creator's hit counts as much as a big creator's." },
      { type: "followups", items: ["Meri last reel kyun nahi chali?", "Kab post karun?"] },
    ],
    meta: { intent: "preset", headline: headline.text },
    summary: top ? `@${top.username} at ${ratioText(top.ratio)}` : undefined,
    sources: { ...sourcesFor(ctx, `${ctx.competitors.length} accounts, last 7 days`), source: `Tracked accounts · ${ctx.source === "sample" ? "sample data" : "public data via HikerAPI"}` },
  };
}

// ─── Everything else ────────────────────────────────────────────────────────

export async function answerTurn(args: {
  text: string;
  plan: AskPlan;
  ctx: AskContext;
  threadId: string;
  previous: { query: PostQuery; headline?: string } | null;
  emit: Emit;
}): Promise<Answer> {
  const { text, plan, ctx, threadId, previous, emit } = args;

  switch (plan.kind) {
    case "query":
      return answerQuery(text, plan.query, ctx, emit);

    case "preset":
      return answerPreset(text, plan.preset, ctx, emit);

    case "dump":
      emit("status", { label: "Sorting your brain dump" });
      return answerDump(text, ctx);

    case "brainstorm":
      emit("status", { label: "Thinking it through with your page's data" });
      return answerBrainstorm({ text, ctx, threadId });

    case "track": {
      if (!previous) return answerTurn({ ...args, plan: { kind: "clarify", question: "Ask the question once, then say “track this”." } });
      const chips = understoodChips(previous.query, new Date()).filter((c) => c !== "Analytics");
      const title = chips.join(" · ");
      const action = await createPendingAction(ctx.userId, threadId, "create_tracker", { title, query: previous.query }, title);
      return {
        blocks: [
          {
            type: "confirm",
            actionId: action.id,
            title: "Create a weekly tracker?",
            summary: `“${title}” · reruns every Monday · shows on Home`,
            status: "pending",
          },
        ],
        meta: { intent: "track" },
      };
    }

    case "confirm": {
      const action = await openPendingAction(ctx.userId, threadId);
      if (!action) {
        return { blocks: [{ type: "notice", tone: "info", title: "Nothing to confirm", text: "There's no pending change in this thread (confirmations expire after 10 minutes)." }], meta: { intent: "confirm" } };
      }
      const result = await decidePendingAction(ctx.userId, action.id, plan.decision, ctx.posts);
      return { blocks: decisionBlocks(result), meta: { intent: "confirm" } };
    }

    case "not_yet": {
      const copy = NOT_YET_COPY[plan.area];
      // Market and niche questions are answered in Web research now: hand the question over.
      if (plan.area === "web_research" || plan.area === "niche") {
        return {
          blocks: [
            { type: "understood", intent: "Research question", chips: [] },
            { type: "notice", tone: "info", title: "This is a research question", text: "Web research answers it, with sources and real Instagram numbers where they help.", action: { label: "Research this", href: `/research?ask=${encodeURIComponent(text.slice(0, 1500))}` } },
          ],
          meta: { intent: "research" },
        };
      }
      return {
        blocks: [
          { type: "understood", intent: copy.label, chips: [] },
          { type: "notice", tone: "soon", title: `${copy.label} is coming soon`, text: `${copy.line} For now I can answer questions about your own posts.` },
          { type: "followups", items: EXAMPLES },
        ],
        meta: { intent: "not_yet" },
      };
    }

    case "clarify":
      return { blocks: [{ type: "text", text: plan.question }, { type: "followups", items: EXAMPLES }], meta: { intent: "clarify" } };

    case "help":
      return {
        blocks: [
          { type: "text", text: "Ask me anything about your page, with your own conditions — dates, formats, posting times, hooks, audio — and I'll answer with the numbers and the posts behind them." },
          { type: "followups", items: EXAMPLES },
        ],
        meta: { intent: "help" },
      };
  }
}

export function decisionBlocks(result: Awaited<ReturnType<typeof decidePendingAction>>): Block[] {
  if (result.ok && result.decision === "yes" && result.kind === "items") {
    return [
      { type: "notice", tone: result.created ? "success" : "info", title: result.created ? "Saved to your Ideas board" : "Already saved", text: result.title },
      { type: "followups", items: ["Meri last reel kyun nahi chali?", "Kab post karun?"] },
    ];
  }
  if (result.ok && result.decision === "yes") {
    return [
      { type: "notice", tone: "success", title: "Tracker added", text: `“${result.title}” is on Home and reruns every Monday.` },
      { type: "followups", items: ["Meri last reel kyun nahi chali?", "Kab post karun?"] },
    ];
  }
  if (result.ok) return [{ type: "notice", tone: "info", title: "Okay, not tracking it", text: "Nothing was saved." }];
  const reason = {
    expired: "That confirmation expired. Say “track this” again.",
    already_decided: "That one was already decided.",
    not_found: "I couldn't find that confirmation.",
  }[result.reason];
  return [{ type: "notice", tone: "info", title: "Nothing changed", text: reason }];
}
