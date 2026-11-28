/**
 * provider_cache: raw provider responses keyed by endpoint + params.
 * Fresh entries are served without a network call; stale ones are kept as a
 * fallback for when the provider is down, rate-limited or out of balance.
 */
import { createHash } from "node:crypto";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";

export type CacheEntry<T> = { payload: T; fresh: boolean; fetchedAt: Date };

export interface CacheStore {
  get<T>(key: string): Promise<CacheEntry<T> | null>;
  set(key: string, provider: string, payload: unknown, ttlS: number): Promise<void>;
}

export function cacheKey(endpoint: string, params: Record<string, string | number | undefined>): string {
  const canonical = Object.entries(params)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${k}=${v}`)
    .join("&");
  const digest = createHash("sha256").update(canonical).digest("hex").slice(0, 24);
  return `${endpoint}:${digest}`;
}

export class DbCacheStore implements CacheStore {
  constructor(private readonly db: PrismaClient) {}

  async get<T>(key: string): Promise<CacheEntry<T> | null> {
    const row = await this.db.providerCache.findUnique({ where: { key } });
    if (!row) return null;
    const ageS = (Date.now() - row.fetchedAt.getTime()) / 1000;
    return { payload: row.payload as T, fresh: ageS < row.ttlS, fetchedAt: row.fetchedAt };
  }

  async set(key: string, provider: string, payload: unknown, ttlS: number): Promise<void> {
    const data = { provider, payload: payload as Prisma.InputJsonValue, fetchedAt: new Date(), ttlS };
    await this.db.providerCache.upsert({ where: { key }, create: { key, ...data }, update: data });
  }
}
