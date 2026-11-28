import { z } from "zod";
import type { UserMeta } from "@/lib/ask/blocks";
import { applyMode } from "@/lib/ask/plan";
import { MAX_SPOKEN_CHARS } from "@/lib/voice/limits";
import { answerTurn } from "@/server/ask/answer";
import { loadAskContext } from "@/server/ask/context";
import { planAsk } from "@/server/ask/router";
import {
  addAnswer,
  addUserMessage,
  createThread,
  lastQuery,
  openPendingAction,
  ownedThread,
  setThreadKind,
} from "@/server/ask/store";
import { apiError } from "@/server/http";
import { getCurrentUser } from "@/server/session";

export const maxDuration = 60;

const bodySchema = z.object({
  text: z.string().trim().min(1).max(MAX_SPOKEN_CHARS),
  threadId: z.string().uuid().optional(),
  /** The Ask tab the user was on (Questions / Brain dumps / Brainstorms). */
  mode: z.enum(["ask", "dump", "brainstorm"]).optional(),
  meta: z
    .object({
      via: z.enum(["voice", "typed"]),
      raw: z.string().max(MAX_SPOKEN_CHARS).optional(),
      context: z.string().max(MAX_SPOKEN_CHARS).optional(),
      durationS: z.number().min(0).max(600).optional(),
      language: z.string().max(20).optional(),
      fillersRemoved: z.number().int().min(0).optional(),
      corrections: z.number().int().min(0).optional(),
    })
    .optional(),
});

/**
 * Routes any input and streams the answer as server-sent events:
 * thread → user → status* → block* → sources → done (or error).
 */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Sign in to ask.");

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return apiError(400, "BAD_REQUEST", "Say or type something first. (If you pasted something enormous, split it into two.)");
  const { text, meta = { via: "typed" } satisfies UserMeta } = parsed.data;

  const ctx = await loadAskContext(user.id, user.preferredLang);
  if (!ctx) return apiError(409, "NO_ACCOUNT", "Connect your Instagram first.", "/onboarding/instagram");

  let thread = parsed.data.threadId ? await ownedThread(user.id, parsed.data.threadId) : null;
  if (parsed.data.threadId && !thread) return apiError(404, "THREAD_NOT_FOUND", "That thread doesn't exist.");
  const isNewThread = !thread;
  thread ??= await createThread(user.id, text);
  const threadId = thread.id;
  const threadKind = thread.kind;

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      // If the browser has left (Back, closed tab) the stream is gone, but the answer is
      // still worth finishing and saving, so sending just becomes a no-op.
      let open = true;
      const send = (event: string, data: unknown) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        } catch {
          open = false;
        }
      };

      try {
        send("thread", { id: threadId, title: thread.title });
        const userMessage = await addUserMessage(threadId, text, meta);
        send("user", { id: userMessage.id, text, meta });
        send("status", { label: "Understanding your question" });

        const [previous, pending] = await Promise.all([lastQuery(threadId), openPendingAction(user.id, threadId)]);
        const planned = await planAsk(text, {
          previousQuery: previous?.query ?? null,
          hasPendingAction: Boolean(pending),
          competitors: ctx.competitors.map((c) => c.username),
          now: new Date(),
        });
        const by = planned.by;
        // A brainstorm stays a conversation; only a yes/no leaves it.
        const routed = threadKind === "brainstorm" && planned.plan.kind !== "confirm" ? ({ kind: "brainstorm" } as const) : planned.plan;
        const plan = applyMode(routed, { mode: parsed.data.mode, isNewThread, text });
        if (plan.kind === "dump") await setThreadKind(threadId, "dump");
        if (plan.kind === "brainstorm") await setThreadKind(threadId, "brainstorm");

        const streamed = new Set<unknown>();
        const answer = await answerTurn({
          text,
          plan,
          ctx,
          threadId,
          previous,
          emit: (event, data) => {
            if (event === "block") streamed.add(data);
            send(event, data);
          },
        });
        for (const block of answer.blocks) if (!streamed.has(block)) send("block", block);
        if (answer.sources) send("sources", answer.sources);

        const message = await addAnswer(threadId, answer.blocks, { ...answer.meta, by, sources: answer.sources }, answer.summary);
        send("done", { messageId: message.id });
      } catch (error) {
        console.error("[ask] turn failed", error);
        send("error", { message: "Something went wrong while answering. Please try again." });
      } finally {
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
