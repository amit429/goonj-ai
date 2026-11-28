"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { ArrowRight, Check, Loader2, RotateCw } from "lucide-react";
import { finishReadProfile, runReadStage, type ReadStage } from "@/actions/onboarding";
import { Avatar } from "@/components/shell/user-menu";
import { Button } from "@/components/ui/button";
import { formatCompact, formatRatio } from "@/lib/format";
import type { FirstRead } from "@/lib/onboarding/schemas";
import { cn } from "@/lib/utils";
import { PostTile } from "./post-tile";

type Status = "pending" | "running" | "done" | "error";
const STAGES: ReadStage[] = ["posts", "themes", "rhythm", "similar"];
const BAR_COLOURS = ["bg-violet", "bg-orange", "bg-sky", "bg-[#8b7cf6]", "bg-[#c0267a]"];

type Props = {
  account: { username: string; fullName: string | null; followers: number; mediaCount: number; source: "sample" | "hiker" };
  initialRead: FirstRead | null;
};

const isComplete = (read: FirstRead | null) => Boolean(read && read.themes && read.similar !== undefined);

export function ReadProfileStep({ account, initialRead }: Props) {
  const [read, setRead] = useState<FirstRead | null>(initialRead);
  const [status, setStatus] = useState<Record<ReadStage, Status>>(() => {
    const done = isComplete(initialRead);
    return { posts: done ? "done" : "pending", themes: done ? "done" : "pending", rhythm: done ? "done" : "pending", similar: done ? "done" : "pending" };
  });
  const [error, setError] = useState<string | null>(null);
  const [continuing, startContinue] = useTransition();
  const started = useRef(false);

  const run = useCallback(async () => {
    setError(null);
    for (const stage of STAGES) {
      setStatus((s) => ({ ...s, [stage]: "running" }));
      const result = await runReadStage(stage);
      if (!result.ok) {
        setStatus((s) => ({ ...s, [stage]: "error" }));
        setError(result.error);
        return;
      }
      setRead(result.firstRead);
      setStatus((s) => ({ ...s, [stage]: "done" }));
    }
  }, []);

  useEffect(() => {
    if (started.current || isComplete(initialRead)) return;
    started.current = true;
    void run();
  }, [initialRead, run]);

  const doneCount = Object.values(status).filter((s) => s === "done").length;
  const percent = Math.round(((doneCount + 1) / (STAGES.length + 1)) * 100);
  const allDone = doneCount === STAGES.length;
  const postsLine = read ? `${read.postsRead}/${read.postsRead}` : "";

  const rows: { label: string; status: Status; detail: string }[] = [
    { label: "Profile, bio and links", status: "done", detail: "done" },
    { label: `Last ${read?.postsRead ?? ""} posts and captions`.replace("  ", " "), status: status.posts, detail: postsLine },
    { label: "Hooks in the first 3 seconds", status: status.posts, detail: read ? `${read.hooksRead}/${read.reelsRead}` : "" },
    { label: "Themes and niche signals", status: status.themes, detail: "" },
    { label: "Best times and posting rhythm", status: status.rhythm, detail: "" },
    { label: "Similar creators to watch", status: status.similar, detail: read?.similar ? `${read.similar.length} found` : "" },
  ];

  return (
    <div className="grid grid-cols-1 gap-8 py-6 lg:grid-cols-[0.85fr_1.15fr] lg:gap-12">
      <section>
        <div className="flex items-center gap-3">
          <Avatar name={account.fullName ?? account.username} className="size-14 text-base" />
          <div>
            <p className="text-lg font-bold text-ink">@{account.username}</p>
            <p className="text-sm text-muted-foreground">
              {formatCompact(account.followers)} followers · {formatCompact(account.mediaCount)} posts
            </p>
          </div>
        </div>
        <h1 className="mt-6 text-4xl font-bold tracking-tight text-ink sm:text-[44px]">
          {allDone ? "Here's your first read." : `Reading your last ${read?.postsRead || 90} posts…`}
        </h1>
        <p className="mt-3 text-lg leading-relaxed text-muted-foreground">
          We look at captions, hooks, formats, audio, posting times and how each post did against your usual.
        </p>

        <div className="surface mt-6 p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-ink">
            <span>{allDone ? "All done" : `${percent}% done`}</span>
            {!allDone && !error && <span className="font-mono text-xs text-muted-foreground">working…</span>}
          </div>
          <div className="mt-3 h-2 overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-ink transition-[width] duration-500" style={{ width: `${allDone ? 100 : percent}%` }} />
          </div>
          <ul className="mt-4 space-y-3">
            {rows.map((row) => (
              <li key={row.label} className="flex items-center gap-3 text-[15px]">
                <StageIcon status={row.status} />
                <span className={cn("flex-1", row.status === "pending" ? "text-muted-foreground" : "text-ink")}>{row.label}</span>
                <span className="font-mono text-xs text-muted-foreground">
                  {row.status === "running" ? "running" : row.status === "pending" ? "next" : row.detail}
                </span>
              </li>
            ))}
          </ul>
          {error && (
            <div role="alert" className="mt-4 flex items-center justify-between gap-3 rounded-xl bg-destructive-soft px-4 py-3 text-sm text-destructive">
              <span>{error}</span>
              <Button size="sm" variant="outline" onClick={() => void run()}>
                <RotateCw /> Retry
              </Button>
            </div>
          )}
        </div>

        <div className="mt-6 flex items-center gap-3">
          <Button size="xl" disabled={!allDone || continuing} onClick={() => startContinue(() => finishReadProfile())}>
            {continuing ? <Loader2 className="animate-spin" /> : null}
            Continue <ArrowRight />
          </Button>
          {!allDone && <span className="text-sm text-muted-foreground">This takes about 20–40 seconds.</span>}
        </div>
      </section>

      <FirstReadPanel read={read} source={account.source} />
    </div>
  );
}

function StageIcon({ status }: { status: Status }) {
  if (status === "done")
    return (
      <span className="grid size-6 place-items-center rounded-full bg-success-soft text-success">
        <Check className="size-3.5" strokeWidth={3} />
      </span>
    );
  if (status === "running")
    return (
      <span className="grid size-6 place-items-center rounded-full bg-ink text-lime">
        <Loader2 className="size-3.5 animate-spin" />
      </span>
    );
  if (status === "error") return <span className="grid size-6 place-items-center rounded-full bg-destructive-soft text-destructive">!</span>;
  return <span className="size-6 rounded-full bg-muted" />;
}

function Highlighted({ text, highlights }: { text: string; highlights: string[] }) {
  const terms = highlights.filter(Boolean).map((h) => h.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!terms.length) return <>{text}</>;
  const parts = text.split(new RegExp(`(${terms.join("|")})`, "i"));
  return (
    <>
      {parts.map((part, i) =>
        terms.some((t) => new RegExp(`^${t}$`, "i").test(part)) ? (
          <span key={i} className="font-semibold text-lime">
            {part}
          </span>
        ) : (
          <span key={i}>{part}</span>
        ),
      )}
    </>
  );
}

function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-lg bg-muted", className)} />;
}

function FirstReadPanel({ read, source }: { read: FirstRead | null; source: "sample" | "hiker" }) {
  const formats = read?.formats;
  return (
    <section className="space-y-4" aria-live="polite">
      <div className="rounded-3xl bg-ink p-6 text-white">
        <div className="flex items-start justify-between gap-4">
          <p className="text-sm text-white/60">First read</p>
          <span className="rounded-full bg-lime px-2.5 py-0.5 text-xs font-semibold text-ink">
            {source === "sample" ? "Sample" : "Live"}
          </span>
        </div>
        {read?.summary ? (
          <p className="mt-2 text-xl leading-snug">
            <Highlighted text={read.summary.text} highlights={read.summary.highlights} />
          </p>
        ) : (
          <div className="mt-3 space-y-2">
            <div className="h-5 w-11/12 animate-pulse rounded bg-white/10" />
            <div className="h-5 w-2/3 animate-pulse rounded bg-white/10" />
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="surface p-5">
          <h2 className="font-semibold text-ink">Themes so far</h2>
          {read?.themes ? (
            <ul className="mt-3 space-y-3">
              {read.themes.map((theme, i) => (
                <li key={theme.label}>
                  <div className="flex justify-between text-sm text-ink">
                    <span>{theme.label}</span>
                    <span className="text-muted-foreground">{theme.share}%</span>
                  </div>
                  <div className="mt-1.5 h-1.5 rounded-full bg-muted">
                    <div className={cn("h-full rounded-full", BAR_COLOURS[i % BAR_COLOURS.length])} style={{ width: `${theme.share}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-3 space-y-3">
              {[0, 1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-7" />
              ))}
            </div>
          )}
        </div>

        <div className="surface p-5">
          <h2 className="font-semibold text-ink">Formats</h2>
          {formats ? (
            <>
              <div className="mt-3 flex h-3 overflow-hidden rounded-full">
                <div className="bg-violet" style={{ width: `${formats.reel}%` }} />
                <div className="bg-orange" style={{ width: `${formats.carousel}%` }} />
                <div className="bg-sky" style={{ width: `${formats.photo}%` }} />
              </div>
              <ul className="mt-3 space-y-1 text-sm">
                <li className="text-violet">● Reels {formats.reel}%</li>
                <li className="text-[#c46a17]">● Carousels {formats.carousel}%</li>
                <li className="text-sky">● Photos {formats.photo}%</li>
              </ul>
              {read?.language ? (
                <p className="mt-3 text-sm text-muted-foreground">Language: {read.language.detail}</p>
              ) : (
                <Skeleton className="mt-3 h-4 w-40" />
              )}
              {read?.bestWindow && (
                <p className="mt-1 text-sm text-muted-foreground">
                  Best window: <span className="font-medium text-ink">{read.bestWindow.label}</span> ·{" "}
                  {formatRatio(read.bestWindow.lift)} views
                </p>
              )}
            </>
          ) : (
            <div className="mt-3 space-y-3">
              <Skeleton className="h-3" />
              <Skeleton className="h-16" />
            </div>
          )}
        </div>
      </div>

      <div className="surface p-5">
        <div className="flex items-baseline justify-between">
          <h2 className="font-semibold text-ink">Top posts vs your median</h2>
          {read?.medianViews != null && (
            <span className="text-sm text-muted-foreground">median {formatCompact(read.medianViews)} views</span>
          )}
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-5">
          {read?.topPosts?.length
            ? read.topPosts.map((post, i) => (
                <a key={post.id} href={post.permalink} target="_blank" rel="noreferrer" className="group">
                  <PostTile index={i} thumbnailUrl={post.thumbnailUrl} className="aspect-[3/4]">
                    <span className="absolute bottom-2 left-2 rounded-md bg-lime px-1.5 py-0.5 text-xs font-bold text-ink">
                      {formatRatio(post.ratio)}
                    </span>
                  </PostTile>
                  <p className="mt-2 line-clamp-2 text-sm text-ink group-hover:underline">{post.title}</p>
                </a>
              ))
            : Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="aspect-[3/4] rounded-xl" />)}
        </div>
      </div>
    </section>
  );
}
