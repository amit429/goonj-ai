"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { startResearch } from "@/actions/research";
import { ResearchArt } from "@/components/research/research-art";
import { useRegisterVoiceTarget } from "@/components/voice/voice-target";

const EXAMPLES = [
  { tag: "Web", text: "Brands 50K wale travel creators ko ek reel ka kitna dete hain?" },
  { tag: "Web", text: "Instagram ne December mein kya badla?" },
  { tag: "Instagram", text: "Top 10 food creators in Pune, 20K se 200K followers" },
  { tag: "Instagram", text: "Fitness niche mein viral hooks aur formats kya hain?" },
  { tag: "Both", text: "Top 5 travel creators in India right now, aur meri reels se compare karo" },
];

/** What shows before any brief is open: what this is, and things to try. Also where "Research this" links start. */
export function ResearchHome({ ask }: { ask: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const autostart = useRef(false);

  const run = async (text: string) => {
    if (busy) return;
    setBusy(true);
    const r = await startResearch(text, null);
    if (!r.ok) { setBusy(false); return void toast.error(r.error); }
    router.push(`/research/${r.id}`);
  };

  // A research ask from a brain dump arrives here with the words in the link.
  useEffect(() => {
    if (!ask || autostart.current) return;
    autostart.current = true;
    void run(ask);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ask]);

  const chips = useMemo(() => ["Hostel brands jo creators ke saath kaam karte hain", "Instagram ne December mein kya badla?", "Pune ke food creators, top 10"], []);
  useRegisterVoiceTarget({
    placeholder: "Research anything",
    typePlaceholder: "e.g. top 10 food creators in Pune, or brands 50K wale creators ko kitna dete hain?",
    suggestions: chips,
    busy,
    busyText: "Starting the research…",
    onSubmit: (text) => run(text),
  });

  return (
    <section className="surface flex flex-col items-center px-6 py-10 text-center">
      <ResearchArt />
      <h2 className="mt-3 text-2xl font-bold tracking-tight text-ink">Ask anything about content and the market</h2>
      <p className="mt-2 max-w-xl text-muted-foreground">Say it the way you would to a friend. Goonj works out what to look up: the web for rates, brands and rules, Instagram for top creators, reels and hooks, or both, and shows every source.</p>
      <ol className="mt-6 grid max-w-3xl gap-2 text-left sm:grid-cols-3">
        {["Hold Space and ask, in any language", "Goonj plans the search and tells you what it costs", "Read a sourced brief, then turn it into ideas"].map((s, i) => (
          <li key={s} className="flex items-start gap-2 rounded-xl bg-muted/70 p-3 text-sm text-ink"><span className="grid size-5 shrink-0 place-items-center rounded-full bg-violet text-xs font-bold text-white">{i + 1}</span>{s}</li>
        ))}
      </ol>
      <p className="mt-7 text-sm font-medium text-ink">Or try one:</p>
      <ul className="mt-3 flex w-full max-w-2xl flex-col gap-2">
        {EXAMPLES.map((e) => (
          <li key={e.text}><button onClick={() => void run(e.text)} disabled={busy} className="flex w-full items-center gap-3 rounded-xl border border-border bg-white px-4 py-2.5 text-left text-sm text-ink hover:border-ink disabled:opacity-60">
            <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-xs font-bold text-muted-foreground">{e.tag}</span><span className="flex-1">{e.text}</span>{busy && <Loader2 className="size-4 animate-spin text-muted-foreground" />}
          </button></li>
        ))}
      </ul>
    </section>
  );
}
