/**
 * InstagramProvider: the one interface the rest of Goonj reads Instagram
 * through. The insights engine never knows which implementation answered.
 *
 * No server-only import here: the seed script uses the sample provider too.
 */
import type { IgAccountHit, IgPost, IgProfile, NicheCandidate, NicheSeed } from "@/lib/instagram/types";
import { ProviderError } from "@/lib/instagram/types";
import {
  sampleProfile,
  samplePosts,
  sampleFollowerHistory,
  sampleNicheCandidates,
  sampleSearch,
  sampleSuggestions,
  sampleUsernameForId,
} from "./sample-data";

export interface InstagramProvider {
  readonly source: "sample" | "hiker";
  /** Throws ProviderError("NOT_FOUND") when the account doesn't exist. */
  getProfile(username: string): Promise<IgProfile>;
  /** The account's latest reels, newest first. */
  listReels(igUserId: string, opts: { limit: number }): Promise<IgPost[]>;
  /** The account's grid (reels, carousels, photos), newest first. */
  listPosts(igUserId: string, opts: { limit: number }): Promise<IgPost[]>;
  /** Creators similar to this account. */
  suggestedAccounts(igUserId: string, opts: { limit: number }): Promise<IgAccountHit[]>;
  searchAccounts(query: string, opts: { limit: number }): Promise<IgAccountHit[]>;
  /** Creators who show up for a niche's keywords and hashtags (not yet ranked). */
  nicheCandidates?(seed: NicheSeed, opts: { limit: number }): Promise<NicheCandidate[]>;
  /** Past daily follower counts, when the source has them (sample data does). */
  followerHistory?(username: string): Promise<{ date: Date; followers: number }[]>;
}

/** Bundled sample creators. Always available; the only provider with no keys. */
export class SampleProvider implements InstagramProvider {
  readonly source = "sample" as const;

  constructor(private readonly now: () => Date = () => new Date()) {}

  async getProfile(username: string): Promise<IgProfile> {
    const profile = sampleProfile(username);
    if (!profile) throw new ProviderError("NOT_FOUND", `No sample account @${username}`);
    return profile;
  }

  async listReels(igUserId: string, { limit }: { limit: number }): Promise<IgPost[]> {
    return (await this.listPosts(igUserId, { limit: 1000 })).filter((p) => p.type === "reel").slice(0, limit);
  }

  async listPosts(igUserId: string, { limit }: { limit: number }): Promise<IgPost[]> {
    const username = sampleUsernameForId(igUserId);
    return username ? samplePosts(username, this.now()).slice(0, limit) : [];
  }

  async suggestedAccounts(igUserId: string, { limit }: { limit: number }): Promise<IgAccountHit[]> {
    const username = sampleUsernameForId(igUserId);
    return username ? sampleSuggestions(username).slice(0, limit) : [];
  }

  async searchAccounts(query: string, { limit }: { limit: number }): Promise<IgAccountHit[]> {
    return sampleSearch(query).slice(0, limit);
  }

  async nicheCandidates(seed: NicheSeed, { limit }: { limit: number }): Promise<NicheCandidate[]> {
    return sampleNicheCandidates(seed).slice(0, limit);
  }

  async followerHistory(username: string) {
    return sampleFollowerHistory(username, this.now());
  }
}
