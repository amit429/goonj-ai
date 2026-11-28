import type { NicheSeed } from "@/lib/instagram/types";

/**
 * What to search for when looking for the top creators of each niche.
 * India-focused on purpose. One keyword and one hashtag per niche keeps a
 * discovery to two search requests.
 */
export const NICHE_SEEDS: Record<string, NicheSeed> = {
  travel: { keywords: ["budget travel india"], hashtags: ["budgettravelindia"] },
  food: { keywords: ["indian street food"], hashtags: ["indianstreetfood"] },
  finance: { keywords: ["personal finance india"], hashtags: ["personalfinanceindia"] },
  tech: { keywords: ["tech reviews india"], hashtags: ["techindia"] },
  fitness: { keywords: ["fitness india"], hashtags: ["fitnessindia"] },
  fashion: { keywords: ["fashion india"], hashtags: ["fashionindia"] },
  beauty: { keywords: ["skincare india"], hashtags: ["skincareindia"] },
  comedy: { keywords: ["indian comedy reels"], hashtags: ["indiancomedy"] },
  lifestyle: { keywords: ["lifestyle vlog india"], hashtags: ["indianvlogger"] },
  education: { keywords: ["career guidance india"], hashtags: ["careerguidance"] },
  parenting: { keywords: ["parenting india"], hashtags: ["indianparenting"] },
  business: { keywords: ["startup india"], hashtags: ["startupindia"] },
  spirituality: { keywords: ["astrology india"], hashtags: ["astrologyindia"] },
  diy: { keywords: ["diy crafts india"], hashtags: ["diyindia"] },
  gaming: { keywords: ["bgmi gaming india"], hashtags: ["bgmiindia"] },
  music: { keywords: ["indian music covers"], hashtags: ["indiancovers"] },
  auto: { keywords: ["car reviews india"], hashtags: ["carsofindia"] },
  realestate: { keywords: ["real estate india"], hashtags: ["realestateindia"] },
  pets: { keywords: ["indian dogs"], hashtags: ["indiandogs"] },
  sports: { keywords: ["cricket india"], hashtags: ["cricketindia"] },
};
