import type { Metadata } from "next";
import { BarChart3, Compass, Mic } from "lucide-react";
import { KeyStatusBanner } from "@/components/shell/key-status-banner";
import { firstNameOf, greetingFor, longDayLabel } from "@/lib/format";
import { capabilities } from "@/server/capabilities";
import { requireUser } from "@/server/session";

export const metadata: Metadata = { title: "Home" };

const FLOWS = [
  {
    icon: Mic,
    title: "Brain dump to ideas",
    example: "“Agle mahine budget travel pe focus karna hai…”",
    body: "Talk for a few minutes. Goonj sorts it into ideas, plans and to-dos.",
  },
  {
    icon: BarChart3,
    title: "Ask anything about your page",
    example: "“October ke reels jo raat 8 baje ke baad post hue, compare karo”",
    body: "Your own conditions, answered with the numbers and posts behind them.",
  },
  {
    icon: Compass,
    title: "Niche and market research",
    example: "“Fitness mein viral hooks kya chal rahe hain?”",
    body: "Top creators, hooks and formats in your niche, and web research with sources.",
  },
];

export default async function HomePage() {
  const user = await requireUser();
  const now = new Date();

  return (
    <div className="mx-auto max-w-6xl space-y-6 py-2">
      <header>
        <p className="text-sm text-muted-foreground">
          {longDayLabel(now)} · {greetingFor(now)}, {firstNameOf(user.name)}
        </p>
        <h1 className="mt-1 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
          Here&rsquo;s your workspace.
        </h1>
      </header>

      <KeyStatusBanner capabilities={capabilities} />

      <section aria-labelledby="flows-heading" className="space-y-3">
        <h2 id="flows-heading" className="text-sm font-medium uppercase tracking-[0.08em] text-muted-foreground">
          What you&rsquo;ll be able to say
        </h2>
        <div className="grid gap-4 md:grid-cols-3">
          {FLOWS.map(({ icon: Icon, title, example, body }) => (
            <article key={title} className="surface flex flex-col gap-3 p-5">
              <span className="grid size-10 place-items-center rounded-xl bg-violet-soft text-violet">
                <Icon className="size-5" />
              </span>
              <h3 className="text-lg font-semibold text-ink">{title}</h3>
              <p className="rounded-xl bg-muted px-3 py-2 text-sm italic text-ink/80">{example}</p>
              <p className="text-sm leading-relaxed text-muted-foreground">{body}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
