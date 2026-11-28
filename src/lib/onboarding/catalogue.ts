/**
 * Onboarding catalogue, from the design: niches (built from 2025–26 India
 * creator-economy reports) and the answer options on the Goals step.
 */

export type Niche = {
  id: string;
  emoji: string;
  label: string;
  sub: string;
  /** Fast-growing category in India. */
  rising?: boolean;
  /** Among the highest brand spend. */
  brands?: boolean;
  /** Words that point to this niche in captions or speech (no-key matching). */
  keywords: string[];
};

export const NICHES: Niche[] = [
  { id: "travel", emoji: "✈️", label: "Travel", sub: "Budget · solo · luxury · treks", brands: true, keywords: ["travel", "trip", "trek", "hostel", "goa", "manali", "itinerary", "backpack", "solo", "train", "beach", "safar", "ghumna"] },
  { id: "food", emoji: "🍜", label: "Food", sub: "Street food · recipes · reviews", keywords: ["food", "thali", "street food", "recipe", "momos", "paratha", "chaat", "dhaba", "khana", "biryani", "cafe", "restaurant"] },
  { id: "finance", emoji: "💰", label: "Personal finance", sub: "Investing · saving · taxes", rising: true, brands: true, keywords: ["finance", "money", "paisa", "invest", "sip", "saving", "credit card", "tax", "budget breakdown", "stocks", "mutual fund"] },
  { id: "tech", emoji: "🤖", label: "Tech & AI", sub: "AI tools · gadgets · coding", rising: true, brands: true, keywords: ["tech", "ai", "gadget", "phone", "laptop", "coding", "app", "chatgpt", "unboxing"] },
  { id: "fitness", emoji: "💪", label: "Fitness & health", sub: "Gym · yoga · Ayurveda", rising: true, keywords: ["fitness", "gym", "workout", "protein", "diet", "yoga", "fat loss", "muscle", "pushups", "health", "stretch"] },
  { id: "fashion", emoji: "👗", label: "Fashion", sub: "Streetwear · ethnic · thrift", brands: true, keywords: ["fashion", "outfit", "ootd", "streetwear", "saree", "kurta", "thrift", "style"] },
  { id: "beauty", emoji: "💄", label: "Beauty & skincare", sub: "Skincare · makeup · haircare", brands: true, keywords: ["skincare", "makeup", "beauty", "haircare", "serum", "sunscreen", "lipstick"] },
  { id: "comedy", emoji: "😂", label: "Comedy", sub: "Sketches · relatable · memes", keywords: ["comedy", "funny", "pov", "relatable", "meme", "sketch", "😂", "😅", "rant"] },
  { id: "lifestyle", emoji: "🏠", label: "Lifestyle & vlogs", sub: "Day-in-life · home · student", keywords: ["day in the life", "vlog", "routine", "lifestyle", "home", "student life"] },
  { id: "education", emoji: "🎓", label: "Education & careers", sub: "Exams · jobs · skills", keywords: ["exam", "upsc", "job", "career", "study", "interview", "skills", "resume"] },
  { id: "parenting", emoji: "👶", label: "Parenting & family", sub: "Toddlers · couples · family", keywords: ["parenting", "baby", "toddler", "mom", "dad", "family", "couple"] },
  { id: "business", emoji: "🚀", label: "Business & startups", sub: "Founders · side hustles · D2C", rising: true, keywords: ["startup", "business", "founder", "side hustle", "d2c", "brand building", "entrepreneur"] },
  { id: "spirituality", emoji: "🔮", label: "Spirituality & astrology", sub: "Astrology · temples · mindful", rising: true, keywords: ["astrology", "temple", "spiritual", "mandir", "meditation", "zodiac", "kundli"] },
  { id: "diy", emoji: "🎨", label: "DIY & crafts", sub: "Art · decor · handmade", keywords: ["diy", "craft", "art", "decor", "handmade", "painting"] },
  { id: "gaming", emoji: "🎮", label: "Gaming", sub: "BGMI · reviews · esports", keywords: ["gaming", "bgmi", "esports", "game", "gameplay", "valorant"] },
  { id: "music", emoji: "🎵", label: "Music & dance", sub: "Covers · choreography", keywords: ["music", "cover", "dance", "song", "choreography", "singing"] },
  { id: "auto", emoji: "🚗", label: "Auto & EV", sub: "Cars · bikes · EV reviews", brands: true, keywords: ["car", "bike", "ev", "auto", "drive", "royal enfield", "mileage"] },
  { id: "realestate", emoji: "🏢", label: "Real estate & home", sub: "Property · interiors", rising: true, keywords: ["property", "real estate", "flat", "interior", "home tour", "rent"] },
  { id: "pets", emoji: "🐶", label: "Pets", sub: "Dogs · cats · care", keywords: ["dog", "cat", "pet", "puppy", "kitten"] },
  { id: "sports", emoji: "🏏", label: "Sports & cricket", sub: "Cricket · fitness · fan", keywords: ["cricket", "ipl", "football", "sports", "match", "virat"] },
];

export const NICHE_IDS = NICHES.map((n) => n.id) as [string, ...string[]];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Index of the first keyword in `text` (whole words only, so "art" doesn't
 * match "start"), or -1. Emoji keywords match anywhere.
 */
export function firstKeywordIndex(text: string, keywords: readonly string[]): number {
  let best = -1;
  for (const keyword of keywords) {
    const re = /^[\p{L}\p{N}\s]+$/u.test(keyword)
      ? new RegExp(`(?<![\\p{L}\\p{N}])${escape(keyword)}(?![\\p{L}\\p{N}])`, "iu")
      : new RegExp(escape(keyword), "u");
    const match = re.exec(text);
    if (match && (best === -1 || match.index < best)) best = match.index;
  }
  return best;
}
export const nicheById = (id: string) => NICHES.find((n) => n.id === id);

export const NICHE_ROLES = ["main", "side", "try"] as const;
export type NicheRole = (typeof NICHE_ROLES)[number];
export const NICHE_ROLE_LABELS: Record<NicheRole, string> = { main: "Main", side: "Side", try: "Want to try" };

export const GOAL_OPTIONS = {
  priorities: ["Grow followers", "Get brand deals", "Better engagement", "Post consistently", "Find my niche"],
  followerGoal: ["50K", "100K", "250K", "500K", "1M+"],
  cadence: ["Daily", "4–5 a week", "2–3 a week", "Weekly", "When I can"],
  languages: ["Hinglish", "Hindi", "English", "Marathi", "Tamil", "Telugu", "Bengali", "Kannada"],
  audience: ["18–24", "25–34", "35+", "Metro", "Tier 2–3", "Students"],
  brandCategories: ["Travel & OTA", "Fintech / BFSI", "FMCG", "E-commerce", "Beauty", "Tech & gadgets", "Auto & EV"],
} as const;

export type GoalKey = keyof typeof GOAL_OPTIONS;

export const GOAL_FIELDS: { key: GoalKey; title: string; multi: boolean }[] = [
  { key: "priorities", title: "What matters most right now?", multi: true },
  { key: "followerGoal", title: "Follower goal", multi: false },
  { key: "cadence", title: "How often do you post?", multi: false },
  { key: "languages", title: "Languages you create in", multi: true },
  { key: "audience", title: "Your audience is mostly", multi: true },
  { key: "brandCategories", title: "Brand categories you want", multi: true },
];

export const ONBOARDING_STEPS = [
  { id: "account", label: "Account" },
  { id: "instagram", label: "Instagram" },
  { id: "profile", label: "Read profile" },
  { id: "niche", label: "Niche" },
  { id: "goals", label: "Goals" },
  { id: "voice", label: "Voice" },
] as const;

export type OnboardingStepId = (typeof ONBOARDING_STEPS)[number]["id"];

export const VOICE_EXAMPLES = [
  { tag: "Ask", tone: "violet", text: "Which of my reels got the most views last month?" },
  { tag: "Niche", tone: "sky", text: "Show me the top 10 hooks in my niche this week" },
  { tag: "Dump", tone: "orange", text: "Okay random thoughts for December content…" },
  { tag: "Deal", tone: "lime", text: "boAt wants 2 reels by the 15th for 40K" },
] as const;
