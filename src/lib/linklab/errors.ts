import { describeProviderError, ProviderError } from "@/lib/instagram/types";
import type { Stage } from "./types";

/** The video couldn't be fetched or is too big to read here. The message is safe to show. */
export class VideoUnavailableError extends Error {}

/**
 * What to tell the creator, and what to keep for Diagnostics. "Not found" means
 * something different for a post, a creator and a comment list, so it is
 * worded for the stage that hit it.
 */
export function describeStageError(stage: Stage, error: unknown): { note: string; detail?: string; code?: string } {
  if (error instanceof VideoUnavailableError) return { note: error.message };
  if (!(error instanceof ProviderError)) return { note: "Couldn't read this part. Try again.", detail: error instanceof Error ? error.message.slice(0, 200) : undefined };
  const technical = [error.meta.status ? `HTTP ${error.meta.status}` : null, error.meta.endpoint, error.meta.detail].filter(Boolean).join(" · ") || error.message;
  if (error.code === "NOT_FOUND") {
    const note = { media: "Instagram couldn't find this post. It may have been deleted, or the link may be wrong.", owner: "Instagram couldn't find this creator's reels.", comments: "Instagram has no comments to give for this post. They may be turned off or limited.", video: "Instagram has no video for this post.", compare: "", summary: "" }[stage];
    if (note) return { note, detail: technical, code: error.code };
  }
  return { note: describeProviderError(error.code), detail: technical, code: error.code };
}
