/** The languages Goonj can listen in and answer in. `id` is what is stored on the user. */
export type Language = {
  id: string;
  /** Shown in menus. */
  label: string;
  /** The language written in its own script. */
  native: string;
  /** Browser speech recognition locale. */
  locale: string;
  /** What the model is told to write in. */
  write: string;
};

export const LANGUAGES: Language[] = [
  // Chrome has no Hinglish recogniser. Indian English writes Hinglish in Roman script; Hindi would turn every English word into Devanagari.
  { id: "hinglish", label: "Hinglish", native: "Hindi + English", locale: "en-IN", write: "natural Hinglish: Hindi and English mixed the way creators talk, in Roman script (no Devanagari)" },
  { id: "english", label: "English", native: "English", locale: "en-IN", write: "English (Indian English is fine)" },
  { id: "hindi", label: "Hindi", native: "हिन्दी", locale: "hi-IN", write: "Hindi in Devanagari script" },
  { id: "marathi", label: "Marathi", native: "मराठी", locale: "mr-IN", write: "Marathi in Devanagari script" },
  { id: "gujarati", label: "Gujarati", native: "ગુજરાતી", locale: "gu-IN", write: "Gujarati in Gujarati script" },
  { id: "bengali", label: "Bengali", native: "বাংলা", locale: "bn-IN", write: "Bengali in Bengali script" },
  { id: "punjabi", label: "Punjabi", native: "ਪੰਜਾਬੀ", locale: "pa-IN", write: "Punjabi in Gurmukhi script" },
  { id: "tamil", label: "Tamil", native: "தமிழ்", locale: "ta-IN", write: "Tamil in Tamil script" },
  { id: "telugu", label: "Telugu", native: "తెలుగు", locale: "te-IN", write: "Telugu in Telugu script" },
  { id: "kannada", label: "Kannada", native: "ಕನ್ನಡ", locale: "kn-IN", write: "Kannada in Kannada script" },
  { id: "malayalam", label: "Malayalam", native: "മലയാളം", locale: "ml-IN", write: "Malayalam in Malayalam script" },
];

export const DEFAULT_LANGUAGE = "hinglish";

export const isLanguageId = (id: unknown): id is string => typeof id === "string" && LANGUAGES.some((l) => l.id === id);

/** Unknown or missing ids fall back to the default, so old accounts keep working. */
export const languageOf = (id: string | null | undefined): Language => LANGUAGES.find((l) => l.id === id) ?? LANGUAGES[0];

/** The instruction added to what Goonj asks a model to write. */
export function languageRule(id: string | null | undefined): string {
  const l = languageOf(id);
  return `LANGUAGE: Write everything the creator will read, in ${l.write}. This holds even when the question or the source text is in another language. Keep JSON keys, enum values, @handles, #hashtags, brand names, numbers and units exactly as they are.`;
}
