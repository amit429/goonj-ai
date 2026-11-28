import "server-only";
import type { Capabilities } from "@/lib/capabilities";
import { env } from "./env";

/**
 * Decides, once per process, which providers are live.
 * DATA_MODE=sample forces the no-key path even when keys are present,
 * which is how the judges' path is tested locally.
 */
function computeCapabilities(): Capabilities {
  const forceSample = env.DATA_MODE === "sample";
  const hasGemini = !forceSample && Boolean(env.GEMINI_API_KEY);
  const hasHiker = !forceSample && Boolean(env.HIKERAPI_KEY);

  return {
    speech: hasGemini ? "gemini" : "browser",
    brain: hasGemini ? "gemini" : "rules",
    instagram: hasHiker ? "hiker" : "sample",
    research: !env.RESEARCH_ENABLED ? "off" : hasGemini ? "grounded" : "sample",
    auth: {
      google: Boolean(env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET),
      demo: env.DEMO_LOGIN_ENABLED,
    },
    instagramLogin: Boolean(
      env.IG_APP_ID && env.IG_APP_SECRET && env.IG_REDIRECT_URI && env.APP_ENCRYPTION_KEY,
    ),
  };
}

export const capabilities = computeCapabilities();
