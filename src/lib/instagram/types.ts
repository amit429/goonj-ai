/**
 * Instagram domain types, independent of where the data came from.
 * Every provider (sample data, HikerAPI) maps its responses into these.
 */

export type MediaKind = "reel" | "carousel" | "photo";

export type IgProfile = {
  igUserId: string;
  username: string;
  fullName: string | null;
  biography: string | null;
  profilePicUrl: string | null;
  followers: number;
  following: number;
  mediaCount: number;
  isVerified: boolean;
  isBusiness: boolean;
  isPrivate: boolean;
  category: string | null;
  city: string | null;
  externalUrl: string | null;
};

export type IgPost = {
  igMediaId: string;
  shortcode: string;
  type: MediaKind;
  takenAt: Date;
  caption: string;
  durationS: number | null;
  audio: "original" | "licensed" | null;
  audioName: string | null;
  thumbnailUrl: string | null;
  permalink: string;
  /** Play count; null for photos and carousels (Instagram doesn't show it). */
  views: number | null;
  likes: number;
  comments: number;
  /** Public save and share counts, when Instagram exposes them. */
  saves: number | null;
  shares: number | null;
};

/** A lightweight account result: search hits and "similar creators". */
export type IgAccountHit = {
  igUserId: string | null;
  username: string;
  fullName: string | null;
  followers: number | null;
  profilePicUrl: string | null;
  isVerified: boolean;
  /** Short description, e.g. "Budget travel". */
  label: string | null;
};

/** A public comment on a post. */
export type IgComment = { user: string; text: string; likes: number; at: Date | null };

/** A single post looked up by its link, with who made it. */
export type IgMediaDetail = {
  post: IgPost;
  owner: { igUserId: string; username: string; fullName: string | null; profilePicUrl: string | null; verified: boolean };
  /** Short-lived link to the video file, for reels. */
  videoUrl: string | null;
};

/** What to search for when looking for the creators of a niche. */
export type NicheSeed = { keywords: string[]; hashtags: string[] };

/** A creator found while searching a niche, before their real numbers are measured. */
export type NicheCandidate = {
  igUserId: string | null;
  username: string;
  fullName: string | null;
  followers: number | null;
  isPrivate: boolean;
  isVerified: boolean;
  profilePicUrl: string | null;
  /** Their best reel's views seen in the search results: a free first signal of who performs. */
  bestViews: number | null;
};

export type ProviderErrorCode =
  | "NOT_FOUND"
  | "PRIVATE"
  | "UNAUTHORIZED"
  | "RATE_LIMITED"
  | "OUT_OF_BALANCE"
  | "TIMEOUT"
  | "UNAVAILABLE"
  | "UPSTREAM";

export class ProviderError extends Error {
  constructor(
    readonly code: ProviderErrorCode,
    message: string,
    /** What the provider said, for diagnostics: the HTTP status and a short part of its reply. */
    readonly meta: { status?: number; detail?: string; endpoint?: string } = {},
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

/** Live lookups can't be used right now (paused or not switched on), but the bundled samples can. */
export const isPausedCode = (code: string | undefined) => code === "UNAUTHORIZED" || code === "OUT_OF_BALANCE" || code === "UNAVAILABLE";

/** Plain-language reason for a provider failure, safe to show users. */
export function describeProviderError(code: ProviderErrorCode): string {
  switch (code) {
    case "NOT_FOUND":
      return "We couldn't find that account. Check the spelling of the handle.";
    case "PRIVATE":
      return "This account is private. Goonj can only read public accounts.";
    case "UNAUTHORIZED":
    case "OUT_OF_BALANCE":
      return "Live Instagram lookups are taking a break right now. The sample reels and creators still work, and everything you've saved is safe.";
    case "RATE_LIMITED":
      return "Instagram data is busy right now. Try again in a few seconds.";
    case "TIMEOUT":
      return "Instagram took too long to answer. Try again.";
    case "UNAVAILABLE":
      return "Live Instagram lookups aren't switched on here. The sample reels and creators still work.";
    default:
      return "Something went wrong while reading Instagram. Try again.";
  }
}
