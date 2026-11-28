/**
 * Bundled sample creators — what Goonj shows with no HIKERAPI_KEY.
 *
 * Made-up accounts in travel, fitness and food, plus the creators they
 * compete with. Deterministic (seeded PRNG) and dated relative to "now",
 * so "last month" questions always have data. Kabir's posts are hand-written
 * and shaped for the demo: a winning format, a best posting window, and a
 * last reel that flopped.
 *
 * Deliberately free of server-only imports so the seed script can use it.
 */
import { hookTextOf, hookTypeOf, median, type HookType } from "@/lib/insights/features";
import type { IgAccountHit, IgComment, IgPost, IgProfile, MediaKind, NicheCandidate, NicheSeed } from "@/lib/instagram/types";
import type { VideoReadBody } from "@/lib/linklab/types";

// ─── Deterministic randomness ───────────────────────────────────────────────

function hashString(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function prng(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ─── Account specs ──────────────────────────────────────────────────────────

type CuratedPost = {
  daysAgo: number;
  /** IST time, "HH:MM". */
  at: string;
  type: MediaKind;
  durationS?: number;
  audio?: "original" | "licensed";
  caption: string;
  /** Views relative to the account's usual (reels only). */
  m?: number;
};

type AccountSpec = {
  username: string;
  fullName: string;
  city: string;
  biography: string;
  category: string;
  niche: string;
  followers: number;
  following: number;
  mediaCount: number;
  medianViews: number;
  /** Hand-written posts (own demo account). */
  posts?: CuratedPost[];
  /** Otherwise generated from these captions. */
  captions?: string[];
  reels?: number;
  carousels?: number;
  photos?: number;
};

const KABIR_POSTS: CuratedPost[] = [
  { daysAgo: 1, at: "15:00", type: "reel", durationS: 34, audio: "licensed", m: 0.37, caption: "Is Lonavala overrated? 🤔\nHonest take after 4 trips, wait for the end" },
  { daysAgo: 2, at: "20:30", type: "reel", durationS: 31, audio: "licensed", m: 1.25, caption: "POV: you booked the cheapest bus to Goa 😭\n#goa #budgettravel" },
  { daysAgo: 3, at: "19:45", type: "reel", durationS: 44, audio: "original", m: 0.8, caption: "Packing a 7 kg backpack for 10 days\nEverything I carry, and why" },
  { daysAgo: 4, at: "20:30", type: "reel", durationS: 41, audio: "original", m: 2.29, caption: "₹5K Gokarna, all in 🏝️\nBus, hostel, food — full breakdown on screen\n#gokarna #budgettravelindia #travelonabudget" },
  { daysAgo: 5, at: "21:15", type: "reel", durationS: 36, audio: "original", m: 1.15, caption: "3 apps I use to book cheap trains 📱\n#indianrailways #travelhacks" },
  { daysAgo: 6, at: "11:00", type: "carousel", caption: "Gokarna on a budget: every rupee, swipe → 📸\nSave this for your next trip\n#gokarna #budgettravel" },
  { daysAgo: 7, at: "21:05", type: "reel", durationS: 38, audio: "licensed", m: 2.68, caption: "Hostel food ranked, worst to best 🍛\nPart 2 because you asked\n#hosteldiaries #hostelfood #indiatravel" },
  { daysAgo: 9, at: "18:10", type: "reel", durationS: 52, audio: "original", m: 0.62, caption: "Packing for 7 days in one backpack\nHow to pack light for a budget trip 🎒" },
  { daysAgo: 11, at: "20:45", type: "reel", durationS: 29, audio: "licensed", m: 1.55, caption: "POV: the bus driver is also your tour guide 😂\n#roadtrip #maharashtratourism" },
  { daysAgo: 13, at: "13:30", type: "reel", durationS: 71, audio: "original", m: 0.5, caption: "Airport rant (sorry) ✈️\nAirport chai for ₹250 should be illegal" },
  { daysAgo: 15, at: "20:15", type: "reel", durationS: 36, audio: "original", m: 1.74, caption: "Train hacks nobody tells you 🚆\nSave ₹500 on every trip\n#indianrailways #travelhacks" },
  { daysAgo: 16, at: "09:00", type: "photo", caption: "Sunrise at Kalsubai, worth the 4 am alarm 🌄" },
  { daysAgo: 17, at: "20:40", type: "reel", durationS: 42, audio: "original", m: 2.41, caption: "Goa in ₹5,000: every rupee is a vote 🗳️\nComment how I spend the next ₹500\n#goa #goabudget #budgettravelindia" },
  { daysAgo: 19, at: "16:40", type: "reel", durationS: 88, audio: "licensed", m: 0.41, caption: "Train vlog: Mumbai to Goa in sleeper class\nFull journey, no skips" },
  { daysAgo: 20, at: "11:00", type: "carousel", caption: "My December travel plan 🗓️\n4 places, ₹17K total — swipe" },
  { daysAgo: 21, at: "21:20", type: "reel", durationS: 24, audio: "licensed", m: 1.5, caption: "When the bus driver becomes your guide 😅\n#travelcomedy" },
  { daysAgo: 23, at: "11:10", type: "reel", durationS: 34, audio: "licensed", m: 0.55, caption: "Ever been to Hampi? 🪨\nThis place is unreal" },
  { daysAgo: 25, at: "20:30", type: "reel", durationS: 31, audio: "original", m: 1.6, caption: "Pune to Lonavala on ₹800 🚌\nEvery rupee counted\n#lonavala #punetravel" },
  { daysAgo: 27, at: "20:15", type: "reel", durationS: 45, audio: "original", m: 1.38, caption: "3 mistakes on my first solo trip 🎒\nDon't repeat number 2\n#solotravelindia" },
  { daysAgo: 29, at: "18:10", type: "reel", durationS: 58, audio: "licensed", m: 0.9, caption: "Monsoon Malshej in 60 seconds 🌧️\n#malshejghat #monsoon" },
  { daysAgo: 31, at: "21:00", type: "reel", durationS: 39, audio: "original", m: 1.8, caption: "Goa myths Instagram won't tell you 🏖️\nNumber 3 saved me ₹2,000" },
  { daysAgo: 33, at: "14:20", type: "reel", durationS: 66, audio: "original", m: 0.55, caption: "My full trip cost to Kasol, explained\nEverything I spent in 5 days" },
  { daysAgo: 34, at: "10:30", type: "carousel", caption: "Hostel checklist you need to save ✅\nLearned the hard way" },
  { daysAgo: 35, at: "20:50", type: "reel", durationS: 33, audio: "original", m: 1.95, caption: "₹3K Hampi weekend, all in 🛺\n#hampi #budgettravelindia" },
  { daysAgo: 37, at: "12:00", type: "reel", durationS: 40, audio: "licensed", m: 1.1, caption: "Would you stay in a ₹299 hostel? 🛏️\nI did. Here's how it went" },
  { daysAgo: 38, at: "09:30", type: "photo", caption: "Hampi sunsets hit different 🌅" },
  { daysAgo: 40, at: "20:10", type: "reel", durationS: 27, audio: "original", m: 2.1, caption: "5 street foods in Pune under ₹100 🌯\n#punefood #streetfood" },
  { daysAgo: 42, at: "19:00", type: "reel", durationS: 47, audio: "licensed", m: 1.6, caption: "Solo trip cost breakdown: Rishikesh 🏞️\nEvery rupee in 4 days" },
  { daysAgo: 44, at: "16:00", type: "reel", durationS: 36, audio: "original", m: 0.65, caption: "Why I stopped booking flights in December ✈️" },
  { daysAgo: 46, at: "20:35", type: "reel", durationS: 32, audio: "licensed", m: 1.45, caption: "POV: you trusted Google Maps in Konkan 😭\n#konkan #roadtrip" },
  { daysAgo: 48, at: "11:30", type: "carousel", caption: "Train vs bus: which is cheaper? 🚆🚌\nReal numbers from 6 routes" },
  { daysAgo: 49, at: "13:15", type: "reel", durationS: 62, audio: "original", m: 0.6, caption: "Day in the life of a budget traveller 🎒" },
  { daysAgo: 52, at: "21:10", type: "reel", durationS: 37, audio: "original", m: 2.2, caption: "Top 5 hostels in India under ₹500 🏨\nSave this\n#hostelsinindia #backpackers" },
  { daysAgo: 55, at: "17:30", type: "reel", durationS: 43, audio: "licensed", m: 0.85, caption: "How to find cheap trains last minute 🚂\n#tatkal #travelhacks" },
  { daysAgo: 57, at: "10:00", type: "photo", caption: "Packed and ready ✌️" },
  { daysAgo: 58, at: "20:20", type: "reel", durationS: 28, audio: "original", m: 1.9, caption: "Expectation vs my ₹2K Lonavala trip 😂\n#expectationvsreality" },
  { daysAgo: 62, at: "15:45", type: "reel", durationS: 54, audio: "licensed", m: 0.6, caption: "Kya Goa sach mein mehenga hai? 🤔" },
  { daysAgo: 63, at: "11:00", type: "carousel", caption: "₹10K Kerala itinerary, day by day 🌴\nSave for later" },
  { daysAgo: 77, at: "12:00", type: "carousel", caption: "Best street food in Pune, mapped 🗺️" },
  { daysAgo: 85, at: "09:00", type: "photo", caption: "Back in Pune 🏠" },
];

const TRAVEL_CAPTIONS = [
  "I tried living on ₹500 a day in Rishikesh 🏔️",
  "Cheapest hostel in Manali, ranked 🛏️",
  "Kalsubai at 4 am, worth it?",
  "₹2K Udaipur vs Instagram Udaipur 😂",
  "POV: your friend planned the trip",
  "5 places in Kerala nobody visits 🌴",
  "How to do Spiti on a student budget",
  "Myth: solo travel in India is unsafe",
  "Asking locals where they actually eat in Pondy",
  "Top 3 weekend trips from Pune under ₹1,500",
  "Day in the life on a ₹1,000 budget",
  "Why I'll never book Goa in December again",
  "Train journey to Kashmir, 48 hours 🚆",
  "Monsoon trek checklist ✅",
];

const FITNESS_CAPTIONS = [
  "5 desi breakfasts with 30g protein 🍳",
  "I tried 100 pushups a day for 30 days",
  "Why your roti is not the problem 🫓",
  "POV: gym bro sees you doing cardio",
  "How to lose fat without leaving dal chawal",
  "Myth: you need whey to build muscle",
  "₹100 protein meal for students 💪",
  "What I eat in a day at 75 kg",
  "Top 3 mistakes beginners make at the gym",
  "Is jaggery actually healthy? 🤔",
  "15 minute home workout, no equipment 🏠",
  "Paneer vs soya chunks: which wins?",
  "3 stretches for desk job back pain",
  "My 6 AM routine, no excuses",
  "Day in the life of a fitness coach",
];

const FOOD_CAPTIONS = [
  "Rating every paratha on Moolchand 🫓",
  "₹50 vs ₹500 chole bhature 🍽️",
  "Top 5 momos in Delhi under ₹100",
  "POV: your mom finds out you ate street food",
  "Is this Delhi's most overrated butter chicken?",
  "How to make dhaba-style dal at home",
  "I tried only street food for 7 days",
  "Hidden kulcha spot in Amritsar 🧈",
  "Ranking every chaat in Chandni Chowk",
  "Myth: Old Delhi food is only for tourists",
  "₹200 thali that feeds 2 people",
  "Day in the life of a food blogger",
  "Why Delhi winters mean nihari 🍲",
  "3 sweets you must try in Purani Dilli",
];

const SPECS: AccountSpec[] = [
  // ── Own demo accounts ──
  {
    username: "kabir.onthego",
    fullName: "Kabir Sethi",
    city: "Pune",
    biography: "₹5K trips, hostel food rankings & bad decisions 🎒 · Hinglish · DM for collabs",
    category: "Digital creator",
    niche: "Budget travel",
    followers: 48210,
    following: 612,
    mediaCount: 312,
    medianViews: 26600,
    posts: KABIR_POSTS,
  },
  {
    username: "fitwithaarav",
    fullName: "Aarav Mehta",
    city: "Delhi",
    biography: "Desi diet, home workouts, zero BS 💪 · Hindi + English · Coaching link below",
    category: "Fitness trainer",
    niche: "Fitness",
    followers: 86400,
    following: 388,
    mediaCount: 455,
    medianViews: 41000,
    captions: FITNESS_CAPTIONS,
    reels: 30,
    carousels: 7,
    photos: 3,
  },
  {
    username: "dilli.dhaba.diaries",
    fullName: "Simran Kaur",
    city: "Delhi",
    biography: "Rating every dhaba in Dilli, one paratha at a time 🫓 · Hinglish",
    category: "Food blogger",
    niche: "Street food",
    followers: 132000,
    following: 920,
    mediaCount: 640,
    medianViews: 58000,
    captions: FOOD_CAPTIONS,
    reels: 30,
    carousels: 6,
    photos: 4,
  },
  // ── Travel creators (Kabir's competitors and suggestions) ──
  ...(
    [
      ["tripwithriya", "Riya Desai", "Mumbai", 182000, 96400, "Budget trips · Hinglish"],
      ["punewanderer", "Omkar Joshi", "Pune", 88000, 71000, "Weekend getaways"],
      ["chaloharsh", "Harsh Vardhan", "Bengaluru", 140000, 64800, "Solo travel · comedy"],
      ["ghumakkad.girl", "Ananya Rao", "Pune", 64000, 52300, "Treks · Sahyadri"],
      ["neha.backpacks", "Neha Kulkarni", "Nashik", 37000, 24900, "Hostels"],
      ["wanderwithriya", "Riya Sen", "Kolkata", 210000, 88000, "Budget travel"],
      ["trainwalabanda", "Arjun Pillai", "Chennai", 74000, 33000, "Rail travel"],
      ["paisa.backpacker", "Karan Shah", "Ahmedabad", 132000, 51000, "Travel × money"],
    ] as const
  ).map(
    ([username, fullName, city, followers, medianViews, niche]): AccountSpec => ({
      username,
      fullName,
      city,
      biography: `${niche} · ${city}`,
      category: "Digital creator",
      niche,
      followers,
      following: 500,
      mediaCount: 400,
      medianViews,
      captions: TRAVEL_CAPTIONS,
      reels: 12,
      carousels: 2,
      photos: 1,
    }),
  ),
  {
    username: "dhabadiaries",
    fullName: "Manpreet Singh",
    city: "Ludhiana",
    biography: "Street food · Punjab",
    category: "Food blogger",
    niche: "Street food",
    followers: 96000,
    following: 300,
    mediaCount: 380,
    medianViews: 40000,
    captions: FOOD_CAPTIONS,
    reels: 12,
    carousels: 2,
    photos: 1,
  },
  {
    username: "desi.gains",
    fullName: "Vikram Rathore",
    city: "Jaipur",
    biography: "Desi bodybuilding · Hindi",
    category: "Fitness trainer",
    niche: "Fitness",
    followers: 120000,
    following: 210,
    mediaCount: 520,
    medianViews: 52000,
    captions: FITNESS_CAPTIONS,
    reels: 12,
    carousels: 2,
    photos: 1,
  },
];

/** Who each own account competes with (shown during onboarding). */
const SUGGESTIONS: Record<string, string[]> = {
  "kabir.onthego": ["wanderwithriya", "dhabadiaries", "trainwalabanda", "paisa.backpacker", "tripwithriya", "punewanderer"],
  fitwithaarav: ["desi.gains", "tripwithriya"],
  "dilli.dhaba.diaries": ["dhabadiaries", "paisa.backpacker"],
};

/** The bundled sample accounts a new user can pick in no-key mode. */
export const SAMPLE_OWN_ACCOUNTS = ["kabir.onthego", "fitwithaarav", "dilli.dhaba.diaries"] as const;

// ─── Generation ─────────────────────────────────────────────────────────────

const SPEC_BY_USERNAME = new Map(SPECS.map((spec) => [spec.username, spec]));

const HOOK_MULTIPLIER: Record<HookType, number> = {
  price: 1.7,
  list: 1.4,
  "myth-buster": 1.5,
  challenge: 1.6,
  pov: 1.2,
  "how-to": 0.8,
  question: 0.65,
  statement: 0.85,
};

export function sampleIgUserId(username: string): string {
  return `sample_${hashString(username)}`;
}

function istDate(now: Date, daysAgo: number, at: string): Date {
  const [hour, minute] = at.split(":").map(Number);
  // Midnight IST today, then back `daysAgo` days, then the IST time of day.
  const istNow = new Date(now.getTime() + 5.5 * 3600_000);
  const midnightIstUtc =
    Date.UTC(istNow.getUTCFullYear(), istNow.getUTCMonth(), istNow.getUTCDate()) - 5.5 * 3600_000;
  return new Date(midnightIstUtc - daysAgo * 86400_000 + (hour * 60 + minute) * 60_000);
}

function shortcodeFor(username: string, index: number): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789_-";
  let h = hashString(`${username}:${index}`);
  let code = "C";
  for (let i = 0; i < 10; i++) {
    code += alphabet[h % alphabet.length];
    h = Math.floor(h / alphabet.length) || hashString(code);
  }
  return code;
}

function generatedPosts(spec: AccountSpec, rand: () => number): CuratedPost[] {
  const captions = spec.captions ?? [];
  const reels = spec.reels ?? 0;
  const out: CuratedPost[] = [];
  const window = reels <= 12 ? 30 : 88;

  for (let i = 0; i < reels; i++) {
    const caption = captions[i % captions.length];
    const hook = hookTypeOf(hookTextOf(caption));
    const evening = rand() < 0.6;
    const hour = evening ? 19 + Math.floor(rand() * 3) : 10 + Math.floor(rand() * 7);
    const durationS = Math.round(18 + rand() * (rand() < 0.15 ? 75 : 40));
    const m =
      HOOK_MULTIPLIER[hook] *
      (evening ? 1.35 : 0.75) *
      (durationS > 60 ? 0.55 : 1) *
      (0.6 + rand() * 0.9) *
      (i < 2 && rand() < 0.5 ? 2.2 : 1); // occasional fresh breakout
    out.push({
      daysAgo: Math.max(0, Math.round((i * window) / reels + rand() * 2)),
      at: `${String(hour).padStart(2, "0")}:${String(Math.floor(rand() * 60)).padStart(2, "0")}`,
      type: "reel",
      durationS,
      audio: rand() < 0.55 ? "original" : "licensed",
      caption,
      m,
    });
  }
  const stills: MediaKind[] = [
    ...Array<MediaKind>(spec.carousels ?? 0).fill("carousel"),
    ...Array<MediaKind>(spec.photos ?? 0).fill("photo"),
  ];
  stills.forEach((type, i) => {
    out.push({
      daysAgo: Math.round(3 + ((i + 0.5) * window) / Math.max(stills.length, 1)),
      at: "11:00",
      type,
      caption: `${captions[(i + 5) % captions.length]} (swipe)`,
    });
  });
  return out;
}

export function sampleProfile(username: string): IgProfile | null {
  const spec = SPEC_BY_USERNAME.get(username);
  if (!spec) return null;
  return {
    igUserId: sampleIgUserId(spec.username),
    username: spec.username,
    fullName: spec.fullName,
    biography: spec.biography,
    profilePicUrl: null,
    followers: spec.followers,
    following: spec.following,
    mediaCount: spec.mediaCount,
    isVerified: false,
    isBusiness: true,
    isPrivate: false,
    category: spec.category,
    city: spec.city,
    externalUrl: null,
  };
}

export function samplePosts(username: string, now = new Date()): IgPost[] {
  const spec = SPEC_BY_USERNAME.get(username);
  if (!spec) return [];
  const rand = prng(hashString(username));
  const specs = spec.posts ?? generatedPosts(spec, rand);

  // Scale so the median reel lands on the account's usual views.
  const reelMultipliers = specs.filter((p) => p.type === "reel").map((p) => p.m ?? 1);
  const scale = spec.medianViews / (median(reelMultipliers) ?? 1);

  return specs
    .map((p, index): IgPost => {
      const views = p.type === "reel" ? Math.round((p.m ?? 1) * scale) : null;
      const engagement = 0.05 + rand() * 0.04;
      const likes =
        views != null
          ? Math.round(views * engagement)
          : Math.round(spec.followers * (0.025 + rand() * 0.02));
      const shortcode = shortcodeFor(username, index);
      return {
        igMediaId: `${sampleIgUserId(username)}_${index}`,
        shortcode,
        type: p.type,
        takenAt: istDate(now, p.daysAgo, p.at),
        caption: p.caption,
        durationS: p.durationS ?? null,
        audio: p.audio ?? null,
        audioName: p.audio === "licensed" ? "Trending audio" : p.audio === "original" ? "Original audio" : null,
        thumbnailUrl: null,
        permalink: `https://www.instagram.com/${p.type === "reel" ? "reel" : "p"}/${shortcode}/`,
        views,
        likes,
        comments: Math.round(likes * (0.03 + rand() * 0.05)),
        saves: views != null ? Math.round(views * (0.03 + rand() * 0.05)) : Math.round(likes * 0.2),
        shares: views != null ? Math.round(views * (0.005 + rand() * 0.01)) : null,
      };
    })
    .sort((a, b) => b.takenAt.getTime() - a.takenAt.getTime());
}

export function sampleSuggestions(username: string): IgAccountHit[] {
  return (SUGGESTIONS[username] ?? []).flatMap((name) => {
    const spec = SPEC_BY_USERNAME.get(name);
    if (!spec) return [];
    return [
      {
        igUserId: sampleIgUserId(name),
        username: name,
        fullName: spec.fullName,
        followers: spec.followers,
        profilePicUrl: null,
        isVerified: false,
        label: spec.niche,
      },
    ];
  });
}

export function sampleSearch(query: string): IgAccountHit[] {
  const q = query.toLowerCase();
  return SPECS.filter(
    (s) => s.username.includes(q) || s.fullName.toLowerCase().includes(q) || s.niche.toLowerCase().includes(q),
  ).map((s) => ({
    igUserId: sampleIgUserId(s.username),
    username: s.username,
    fullName: s.fullName,
    followers: s.followers,
    profilePicUrl: null,
    isVerified: false,
    label: s.niche,
  }));
}

/**
 * Daily follower counts for the 60 days before today, growing towards the
 * current count, so week-on-week changes have something to compare.
 */
export function sampleFollowerHistory(username: string, now = new Date()): { date: Date; followers: number }[] {
  const spec = SPEC_BY_USERNAME.get(username);
  if (!spec) return [];
  const rand = prng(hashString(`${username}:followers`));
  const dailyGain = spec.followers * 0.0021;
  const today = new Date(now.toISOString().slice(0, 10));
  const history: { date: Date; followers: number }[] = [];
  let followers = spec.followers;
  for (let d = 1; d <= 60; d++) {
    followers -= Math.round(dailyGain * (0.5 + rand()));
    history.push({ date: new Date(today.getTime() - d * 86400_000), followers });
  }
  return history;
}

/** Sample creators whose niche matches the seed's words (travel, food, fitness have some). */
export function sampleNicheCandidates(seed: NicheSeed): NicheCandidate[] {
  const words = [...seed.keywords, ...seed.hashtags].join(" ").toLowerCase();
  const matches = (spec: AccountSpec) => {
    const text = `${spec.niche} ${spec.biography} ${spec.category}`.toLowerCase();
    if (/travel|trek|hostel/.test(words)) return /travel|trip|trek|hostel|rail|backpack/.test(text);
    if (/food|street|dhaba/.test(words)) return /food|dhaba|paratha/.test(text);
    if (/fitness|gym|diet/.test(words)) return /fitness|gym|diet|trainer/.test(text);
    return false;
  };
  return SPECS.filter(matches).map((spec) => ({
    igUserId: sampleIgUserId(spec.username),
    username: spec.username,
    fullName: spec.fullName,
    followers: spec.followers,
    isPrivate: false,
    isVerified: false,
    profilePicUrl: null,
    bestViews: Math.round(spec.medianViews * 3),
  }));
}

export function sampleUsernameForId(igUserId: string): string | null {
  return SPECS.find((s) => sampleIgUserId(s.username) === igUserId)?.username ?? null;
}

// ─── Link Lab: bundled reels, their comments and their (sample) video reads ──

/** Finds a bundled post by its shortcode, across every sample creator. */
export function sampleFindPost(shortcode: string, now = new Date()): { username: string; post: IgPost } | null {
  for (const spec of SPECS) {
    const post = samplePosts(spec.username, now).find((p) => p.shortcode === shortcode);
    if (post) return { username: spec.username, post };
  }
  return null;
}

/** One top reel from each of a few sample creators, to try Link Lab with no key. */
export function sampleExampleLinks(now = new Date()): { url: string; owner: string; title: string; views: number }[] {
  const out: { url: string; owner: string; title: string; views: number }[] = [];
  for (const username of ["tripwithriya", "punewanderer", "dhabadiaries", "desi.gains"]) {
    const best = samplePosts(username, now).filter((p) => p.type === "reel" && p.views != null).sort((a, b) => (b.views ?? 0) - (a.views ?? 0))[0];
    if (best) out.push({ url: best.permalink, owner: username, title: hookTextOf(best.caption).slice(0, 60), views: best.views ?? 0 });
  }
  return out;
}

const NAMES = ["aman.sharma", "riya_travels", "dev.kapoor", "simran.k", "rohit_9", "neha.menon", "karan.vlogs", "pooja.s", "arjun.rider", "meera.d", "sahil_007", "isha.r", "vikas.yt", "anjali.t", "rahul.mehra", "tanvi.g"];
type Pool = { question: string[]; doubt: string[]; tag: string[]; praise: string[]; other: string[] };
const POOLS: Record<string, Pool> = {
  travel: {
    question: ["itinerary bhejo please", "hostel ka naam?", "kitne din ka plan tha?", "flight included hai kya?", "kahan ruke the exactly?", "budget breakdown dena", "kaunsi bus li thi?", "location batao"],
    doubt: ["500 mein possible nahi", "bhai fake hai, itne mein khana bhi nahi milta", "clickbait lag raha hai", "sach mein itna sasta?"],
    tag: ["@aman chal yaar", "@riya next trip ye?", "@dev december plan karte hain", "@simran bookmark kar ise"],
    praise: ["Amazing video ❤️", "Mast content bhai 🔥", "Ekdum zabardast", "Best travel reel today", "Love this 😍", "Super helpful, thanks!"],
    other: ["Part 2 kab aayega?", "First", "Nice one"],
  },
  food: {
    question: ["recipe bhejo", "kahan ka hai ye dhaba?", "price kitna hai?", "location batao please", "kab tak khula rehta hai?", "address do"],
    doubt: ["itna oil? fake lag raha hai", "ye toh overpriced hai", "hygiene ka kya?", "clickbait"],
    tag: ["@aman kal chal yahan", "@riya next outing ye?", "@dev treat banta hai", "@simran save kar le"],
    praise: ["Mooh mein paani aa gaya 😍", "Mast hai ❤️", "Ekdum zabardast", "Best street food reel", "Love it 🔥"],
    other: ["Part 2 please", "First", "Nice"],
  },
  fitness: {
    question: ["diet plan bhejo", "kitne weeks mein result?", "kaunsi supplement leni chahiye?", "beginners ke liye routine?", "kitna protein lena hai?"],
    doubt: ["transformation fake lag raha hai", "itna jaldi possible nahi", "filters hain isme", "clickbait"],
    tag: ["@gymbro join karte hain", "@riya ye try karte hain", "@dev kal se shuru", "@simran save kar"],
    praise: ["Inspiring 🔥", "Great form 💯", "Best fitness content", "Love this ❤️", "Super helpful, thanks!"],
    other: ["Part 2", "First", "Nice one"],
  },
};

function poolFor(spec: AccountSpec | undefined): Pool {
  const text = `${spec?.niche ?? ""} ${spec?.category ?? ""} ${spec?.biography ?? ""}`.toLowerCase();
  return /food|dhaba|chef|recipe/.test(text) ? POOLS.food : /fit|gym|gains|trainer/.test(text) ? POOLS.fitness : POOLS.travel;
}

/** Realistic Hinglish comments for a sample post: a mix of asks, doubts, tags and praise. */
export function sampleCommentsFor(post: IgPost, username: string, limit: number): { comments: IgComment[]; total: number } {
  const spec = SPEC_BY_USERNAME.get(username);
  const pool = poolFor(spec);
  const rand = prng(hashString(`comments:${post.shortcode}`));
  const pick = (list: string[]) => list[Math.floor(rand() * list.length)];
  const comments: IgComment[] = [];
  for (let i = 0; i < limit; i++) {
    const r = rand();
    const text = r < 0.3 ? pick(pool.question) : r < 0.42 ? pick(pool.doubt) : r < 0.64 ? pick(pool.tag) : r < 0.92 ? pick(pool.praise) : pick(pool.other);
    comments.push({ user: NAMES[Math.floor(rand() * NAMES.length)], text, likes: Math.floor(rand() ** 3 * 320), at: new Date(post.takenAt.getTime() + Math.floor(rand() * 3 * 86400_000)) });
  }
  return { comments: comments.sort((a, b) => b.likes - a.likes), total: post.comments };
}

const HOOK_AT: Record<HookType, number> = { price: 0.8, challenge: 1.0, list: 1.2, pov: 1.4, "myth-buster": 1.6, statement: 2.0, "how-to": 2.4, question: 2.8 };

/** A plausible read of a sample reel's video. Labelled as sample wherever it is shown. */
export function sampleVideoFor(post: IgPost): VideoReadBody {
  const hook = hookTextOf(post.caption);
  const type = hookTypeOf(hook);
  const rand = prng(hashString(`video:${post.shortcode}`));
  const len = Math.max(12, Math.round(post.durationS ?? 30));
  const at = Math.round((HOOK_AT[type] + (rand() - 0.5) * 0.6) * 10) / 10;
  const price = post.caption.match(/₹\s?[\d,]+k?/i)?.[0] ?? null;
  const sentences = post.caption.split(/[\n.!?—]+/).map((s) => s.trim()).filter((s) => s.length > 3 && !s.startsWith("#")).slice(0, 4);
  const lines = [hook, ...sentences.filter((s) => s !== hook)].slice(0, 4);
  const slice = len / (lines.length + 1);
  const cuts = Math.max(4, Math.round(len / 3.2));
  const cta = /comment|batao|tag|save|share|follow/i.test(post.caption) ? "Asks viewers to comment or save at the end" : null;
  return {
    hasSpeech: true,
    language: "Hinglish",
    hookAtS: Math.max(0.4, at),
    hookLine: hook || "Opens on the main promise",
    hookKind: price ? "both" : "spoken",
    hookType: type,
    transcript: lines.map((text, i) => ({ from: Math.round(i * slice * 10) / 10, to: Math.round((i + 1) * slice * 10) / 10, text })),
    onScreenText: [...(price ? [{ at: 0.4, text: price }] : []), { at: Math.round(len * 0.5), text: hook.slice(0, 40) }],
    structure: [
      { from: 0, to: Math.max(0.4, at), label: "Hook", what: price ? `Says the price (${price}) and shows it on screen` : "States the promise straight away" },
      { from: Math.max(0.4, at), to: Math.round(len * 0.3), label: "Setup", what: "Sets up where they are and what the rules are" },
      { from: Math.round(len * 0.3), to: Math.round(len * 0.75), label: "Proof", what: "Shows each item in quick cuts, with the cost on screen" },
      { from: Math.round(len * 0.75), to: len - 3, label: "Payoff", what: "Adds it up and gives the verdict" },
      { from: len - 3, to: len, label: "Ask", what: cta ?? "Ends on a line that invites a comment" },
    ],
    shots: { cuts, style: "Talking to camera with quick b-roll", setting: "On location" },
    audio: { kind: post.audio === "licensed" ? "mixed" : "talking", music: post.audio === "licensed" ? "Trending audio" : null, description: post.audio === "licensed" ? "Voice over a trending track" : "Own voice, original audio" },
    cta,
    whyItWorks: [
      type === "price" ? "A price in the first second gives a reason to stay: people want to know if it is true." : "The first line makes a clear promise before anything else happens.",
      "Quick cuts every few seconds keep the pace up.",
      "The ending gives people something to answer in the comments.",
    ],
    hooksToBorrow: [type === "price" ? "Lead with the price and a doubt: “₹X mein Y? Sach mein.”" : "Open with the result, then show how."],
  };
}
