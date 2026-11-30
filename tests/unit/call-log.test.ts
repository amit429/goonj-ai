import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CallRecord } from "@/lib/calls";
import { ProviderError } from "@/lib/instagram/types";
import type { CacheEntry, CacheStore } from "@/server/instagram/cache";
import { HikerProvider } from "@/server/instagram/hiker";

/** HikerAPI is faked here: no credits are spent. */
class MemoryCache implements CacheStore {
  rows = new Map<string, CacheEntry<unknown>>();
  async get<T>(key: string) { return (this.rows.get(key) as CacheEntry<T> | undefined) ?? null; }
  async set(key: string, _p: string, payload: unknown) { this.rows.set(key, { payload, fresh: true, fetchedAt: new Date() }); }
}

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
let calls: CallRecord[];
let urls: string[];
let provider: HikerProvider;
let respond: (url: URL) => Response;

beforeEach(() => {
  calls = [];
  urls = [];
  respond = () => json({ comments: [] });
  vi.stubGlobal("fetch", vi.fn(async (input: URL | string) => {
    const url = new URL(String(input));
    if (url.pathname === "/sys/balance") return json({ requests: 80, rate: 1000 });
    urls.push(url.toString());
    return respond(url);
  }));
  provider = new HikerProvider("test-key", new MemoryCache(), (r) => { calls.push(r); });
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

const post = { shortcode: "DOlLET8DOFS", igMediaId: "3721429341889684000" /* the rounded pk that caused the bug */ };

describe("reading comments", () => {
  it("asks for the exact media id, not the rounded one", async () => {
    await provider.listComments(post, { limit: 15 });
    const asked = new URL(urls[0]);
    expect(asked.pathname).toBe("/v2/media/comments");
    expect(asked.searchParams.get("id")).toBe("3721429341889683794");
  });

  it("records a 404 with what HikerAPI said, and keeps it on the error", async () => {
    respond = () => new Response('{"detail":"Media not found"}', { status: 404 });
    const error = await provider.listComments(post, { limit: 15 }).catch((e) => e);
    expect(error).toBeInstanceOf(ProviderError);
    expect(error.code).toBe("NOT_FOUND");
    expect(error.meta).toMatchObject({ status: 404, endpoint: "/v2/media/comments", detail: expect.stringContaining("Media not found") });
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ provider: "hikerapi", name: "/v2/media/comments", outcome: "error", status: 404, errorCode: "NOT_FOUND", attempt: 0 });
    expect(calls[0].detail).toContain("Media not found");
    expect(calls[0].params).toMatchObject({ id: "3721429341889683794" });
  });

  it("records a success with its size and time", async () => {
    await provider.listComments(post, { limit: 15 });
    expect(calls[0]).toMatchObject({ outcome: "ok", status: 200, attempt: 0 });
    expect(calls[0].bytes).toBeGreaterThan(0);
    expect(calls[0].ms).toBeGreaterThanOrEqual(0);
  });

  it("serves a repeat from the cache and says so, without a second request", async () => {
    await provider.listComments(post, { limit: 15 });
    await provider.listComments(post, { limit: 15 });
    expect(urls).toHaveLength(1);
    expect(calls.map((c) => c.outcome)).toEqual(["ok", "cache"]);
  });

  it("records each try when it is rate limited, then the one that worked", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout"] });
    let n = 0;
    respond = () => (++n === 1 ? new Response("slow down", { status: 429 }) : json({ comments: [] }));
    const run = provider.listComments(post, { limit: 15 });
    for (let i = 0; i < 12; i++) await vi.advanceTimersByTimeAsync(1000);
    await run;
    expect(calls.map((c) => [c.outcome, c.status, c.attempt])).toEqual([["error", 429, 0], ["ok", 200, 1]]);
  });

  it("a recorder that throws never breaks the call", async () => {
    const broken = new HikerProvider("k", new MemoryCache(), () => { throw new Error("db down"); });
    await expect(broken.listComments(post, { limit: 15 })).resolves.toMatchObject({ comments: [] });
  });
});

import { describeStageError, VideoUnavailableError } from "@/lib/linklab/errors";

describe("what a failed stage says", () => {
  const notFound = new ProviderError("NOT_FOUND", "x", { status: 404, endpoint: "/v2/media/comments", detail: "Media not found" });
  it("words 'not found' for the stage that hit it, never as a wrong 'account' message", () => {
    expect(describeStageError("comments", notFound).note).toMatch(/comments/i);
    expect(describeStageError("comments", notFound).note).not.toMatch(/account|handle/i);
    expect(describeStageError("media", notFound).note).toMatch(/post/i);
    expect(describeStageError("owner", notFound).note).toMatch(/creator/i);
  });
  it("keeps the technical part (status, endpoint, what the provider said) separately", () => {
    expect(describeStageError("comments", notFound).detail).toBe("HTTP 404 · /v2/media/comments · Media not found");
  });
  it("uses the standard words for other failures", () => {
    expect(describeStageError("comments", new ProviderError("OUT_OF_BALANCE", "x")).note).toMatch(/taking a break/i);
    expect(describeStageError("video", new ProviderError("TIMEOUT", "x")).note).toMatch(/too long/i);
    expect(describeStageError("video", new VideoUnavailableError("This video is too large to read here.")).note).toBe("This video is too large to read here.");
    expect(describeStageError("summary", new Error("boom")).note).toMatch(/Try again/);
  });
});
