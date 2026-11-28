/**
 * What the running build can do, decided from which keys are present.
 * Shared by the server (which computes it) and the client (which renders
 * "Key not set" badges from it). Never contains a secret.
 */
export type Capabilities = {
  /** Who turns speech into text. */
  speech: "gemini" | "browser";
  /** Who understands requests and writes answers. */
  brain: "gemini" | "rules";
  /** Where Instagram data comes from. */
  instagram: "hiker" | "sample";
  /** How web and market research is answered. */
  research: "grounded" | "sample" | "off";
  /** Sign-in methods beyond email and password. */
  auth: {
    google: boolean;
    demo: boolean;
  };
  /** Instagram Login for private insights (live link only). */
  instagramLogin: boolean;
};

export type Mode = "live" | "partial" | "sample";

/** One word for the banner: all live, some live, or all sample. */
export function modeOf(caps: Capabilities): Mode {
  const live = [caps.brain === "gemini", caps.instagram === "hiker"];
  if (live.every(Boolean)) return "live";
  if (live.some(Boolean)) return "partial";
  return "sample";
}
