import { formatCompact } from "@/lib/format";
import type { Section } from "@/lib/research/types";
import { Meter } from "@/components/linklab/charts";
import { Avatar } from "@/components/shell/user-menu";

const x = (n: number) => `${n.toFixed(1).replace(/\.0$/, "")}×`;

function Frame({ section, children }: { section: Section; children: React.ReactNode }) {
  return (
    <section id={`section-${section.kind}`} className="surface scroll-mt-24 p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-semibold text-ink">{section.title}</h2>
        <span className="rounded-full bg-violet-soft px-2 py-0.5 text-xs font-semibold text-violet">Instagram data</span>
      </div>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{section.basis}</p>
      <div className="mt-4">{children}</div>
      <p className="mt-4 border-t border-border pt-2 text-xs text-muted-foreground">Used {section.used.creators} creators and {section.used.reels} reels.</p>
    </section>
  );
}

const reelLink = (url: string, label: string) => <a href={url} target="_blank" rel="noreferrer" className="font-medium text-violet hover:underline">{label}</a>;

export function SectionView({ section }: { section: Section }) {
  switch (section.kind) {
    case "creators":
      return (
        <Frame section={section}>
          <ol className="space-y-3">
            {section.creators.map((c, i) => (
              <li key={c.username} className="flex items-center gap-3">
                <span className="w-5 shrink-0 text-right text-sm font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
                <Avatar name={c.fullName ?? c.username} className="size-9 text-xs" />
                <div className="min-w-0 flex-1">
                  <a href={`https://www.instagram.com/${c.username}/`} target="_blank" rel="noreferrer" className="block truncate font-semibold text-ink hover:underline">@{c.username}</a>
                  <p className="truncate text-sm text-muted-foreground">{formatCompact(c.followers)} followers · {c.engagement != null ? `${(c.engagement * 100).toFixed(1)}% engagement · ` : ""}{c.breakouts} breakout{c.breakouts === 1 ? "" : "s"} in {c.reelsRead} reels</p>
                </div>
                <div className="text-right"><p className="font-bold tabular-nums text-ink">{formatCompact(c.medianViews)}</p><p className="text-xs text-muted-foreground">median views</p></div>
              </li>
            ))}
          </ol>
        </Frame>
      );
    case "top_reels":
      return (
        <Frame section={section}>
          <ol className="space-y-3">
            {section.reels.map((r, i) => (
              <li key={r.shortcode} className="flex items-start gap-3">
                <span className="w-5 shrink-0 text-right text-sm font-semibold tabular-nums text-muted-foreground">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-2 font-medium leading-snug text-ink">“{r.title || "Reel"}”</p>
                  <p className="text-sm text-muted-foreground">@{r.creator} · {formatCompact(r.views)} views{r.durationS ? ` · ${Math.round(r.durationS)}s` : ""} · {reelLink(r.permalink, "open")}</p>
                </div>
                <span className="shrink-0 rounded-lg bg-lime-soft px-2.5 py-1 text-sm font-bold tabular-nums text-[#3f5a00]">{x(r.breakout)}</span>
              </li>
            ))}
          </ol>
        </Frame>
      );
    case "hooks":
      return (
        <Frame section={section}>
          {section.patterns.length === 0 ? <p className="text-sm text-muted-foreground">Not enough reels with the same kind of hook to compare.</p> : (
            <ul className="space-y-4">
              {section.patterns.map((p) => (
                <li key={p.type}>
                  <div className="flex items-center gap-3"><span className="w-28 shrink-0 font-semibold text-ink">{p.label}</span><Meter value={p.medianBreakout} max={section.patterns[0].medianBreakout} /><span className="w-40 text-right text-sm tabular-nums text-muted-foreground">{x(p.medianBreakout)} · {p.reels} reels · {p.share}% of top</span></div>
                  <ul className="mt-1.5 space-y-0.5 pl-1">{p.examples.map((e) => <li key={e.permalink} className="truncate text-sm text-muted-foreground">“{e.title}” · @{e.creator} · {x(e.breakout)} · {reelLink(e.permalink, "open")}</li>)}</ul>
                </li>
              ))}
            </ul>
          )}
        </Frame>
      );
    case "formats":
      return (
        <Frame section={section}>
          <div className="space-y-6">
            {[{ t: "By length", rows: section.lengths }, { t: "By audio", rows: section.audio }].map((g) => (
              <div key={g.t}>
                <p className="mb-2 text-sm font-semibold text-ink">{g.t}</p>
                {g.rows.length === 0 ? <p className="text-sm text-muted-foreground">Not available.</p> : <ul className="space-y-2">{g.rows.map((r) => <li key={r.label} className="flex items-center gap-3 text-sm"><span className="w-44 shrink-0 text-ink">{r.label}</span><Meter value={r.medianBreakout} max={g.rows[0].medianBreakout} /><span className="w-36 shrink-0 whitespace-nowrap text-right tabular-nums text-muted-foreground">{x(r.medianBreakout)} · {r.share}% of reels</span></li>)}</ul>}
              </div>
            ))}
          </div>
        </Frame>
      );
    case "hashtags":
      return <Frame section={section}>{section.tags.length ? <div className="flex flex-wrap gap-2">{section.tags.map((t) => <span key={t.tag} className="rounded-full bg-sky-soft px-3 py-1 text-sm text-sky">{t.tag} <span className="text-xs opacity-70">· {t.reels}</span></span>)}</div> : <p className="text-sm text-muted-foreground">No hashtag was shared by enough of the top reels.</p>}</Frame>;
    case "audio":
      return <Frame section={section}>{section.sounds.length ? <ul className="space-y-1.5 text-sm">{section.sounds.map((s) => <li key={s.name} className="flex justify-between gap-3"><span className="truncate text-ink">“{s.name}”</span><span className="shrink-0 text-muted-foreground">{s.reels} reels · {s.creators} creators</span></li>)}</ul> : <p className="text-sm text-muted-foreground">No sound was reused across enough of the reels read.</p>}</Frame>;
    case "mine":
      return (
        <Frame section={section}>
          {section.rows.length === 0 ? <p className="text-sm text-muted-foreground">Not enough of your own reels to compare yet.</p> : (
            <>
              <table className="w-full text-left text-sm"><thead className="text-xs text-muted-foreground"><tr><th className="py-1.5 font-medium">&nbsp;</th><th className="font-medium">You</th><th className="font-medium">This niche</th></tr></thead>
                <tbody>{section.rows.map((r) => <tr key={r.label} className="border-t border-border"><td className="py-2 text-muted-foreground">{r.label}</td><td className="font-semibold text-ink">{r.yours}</td><td className="text-ink">{r.niche}</td></tr>)}</tbody></table>
              <ul className="mt-3 space-y-1.5 text-sm text-ink">{section.lines.map((l) => <li key={l} className="flex gap-2"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-violet" />{l}</li>)}</ul>
            </>
          )}
        </Frame>
      );
  }
}
