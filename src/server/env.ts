import "server-only";
import { z } from "zod";
import { diagnosticsEnabled } from "@/lib/diagnostics-flag";

/**
 * Server environment, parsed once at start-up.
 *
 * Every outside-service key is optional: the app must boot and show its main
 * screen with no .env at all (hackathon rule). Missing keys switch features to
 * their no-key fallbacks; see `capabilities.ts`.
 */

// Treat "" (as written in .env.example) the same as "not set".
const optional = z.preprocess(
  (value) => (typeof value === "string" && value.trim() === "" ? undefined : value),
  z.string().optional(),
);

const booleanFlag = (fallback: boolean) =>
  z.preprocess((value) => {
    if (typeof value !== "string" || value.trim() === "") return fallback;
    return ["1", "true", "yes", "on"].includes(value.trim().toLowerCase());
  }, z.boolean());

const DEV_AUTH_SECRET = "goonj-local-dev-secret-change-me-in-production";

const schema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),

  // Database
  DATABASE_URL: z.preprocess(
    (value) => (typeof value === "string" && value.trim() !== "" ? value : undefined),
    z.string().default("postgresql://goonj:goonj@localhost:5432/goonj"),
  ),

  // Auth
  BETTER_AUTH_SECRET: optional,
  BETTER_AUTH_URL: optional,
  GOOGLE_CLIENT_ID: optional,
  GOOGLE_CLIENT_SECRET: optional,
  DEMO_LOGIN_ENABLED: booleanFlag(true),

  // AI: speech, routing, answers, writing, research
  GEMINI_API_KEY: optional,
  GEMINI_MODEL: z.preprocess(
    (value) => (typeof value === "string" && value.trim() !== "" ? value : undefined),
    z.string().default("gemini-3.8-flash"),
  ),
  GEMINI_TRANSCRIBE_MODEL: z.preprocess(
    (value) => (typeof value === "string" && value.trim() !== "" ? value : undefined),
    z.string().default("gemini-3.5-flash-lite"),
  ),
  // Ideas and scripts use Google's strongest model; quick voice edits use a faster one.
  GEMINI_CREATIVE_MODEL: z.preprocess(
    (value) => (typeof value === "string" && value.trim() !== "" ? value : undefined),
    z.string().default("gemini-4-carbon"),
  ),
  GEMINI_EDIT_MODEL: z.preprocess(
    (value) => (typeof value === "string" && value.trim() !== "" ? value : undefined),
    z.string().default("gemini-4-argon"),
  ),
  // Web research (Google Search grounding) uses a strong model: accuracy matters more than speed here.
  GEMINI_RESEARCH_MODEL: z.preprocess(
    (value) => (typeof value === "string" && value.trim() !== "" ? value : undefined),
    z.string().default("gemini-4-carbon"),
  ),
  RESEARCH_ENABLED: booleanFlag(true),

  // Instagram public data
  HIKERAPI_KEY: optional,

  // Ops
  CRON_SECRET: optional,
  DATA_MODE: z.preprocess(
    (value) => (typeof value === "string" && value.trim() !== "" ? value : undefined),
    z.enum(["auto", "sample", "live"]).default("auto"),
  ),
  // Developer-only call log page. Default: on locally, off in production and on Vercel.
  DIAGNOSTICS_ENABLED: optional,
  // Set by Vercel on every deployment.
  VERCEL_ENV: optional,
  VERCEL_URL: optional,
  VERCEL_BRANCH_URL: optional,
  VERCEL_PROJECT_PRODUCTION_URL: optional,
});

function loadEnv() {
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    // Only malformed values (not missing keys) can land here.
    console.error("Invalid environment variables:", z.prettifyError(parsed.error));
    throw new Error("Invalid environment variables");
  }

  const data = parsed.data;
  if (!data.BETTER_AUTH_SECRET && data.VERCEL_ENV) {
    console.warn("[env] BETTER_AUTH_SECRET is not set on Vercel; sessions use the dev secret.");
  }

  return {
    ...data,
    DIAGNOSTICS_ENABLED: diagnosticsEnabled(data.DIAGNOSTICS_ENABLED, data.NODE_ENV, data.VERCEL_ENV),
    BETTER_AUTH_SECRET: data.BETTER_AUTH_SECRET ?? DEV_AUTH_SECRET,
    BETTER_AUTH_URL: data.BETTER_AUTH_URL ?? defaultAppUrl(data),
    /** Every origin this deployment can be reached on (for auth's origin check). */
    TRUSTED_ORIGINS: [
      data.VERCEL_PROJECT_PRODUCTION_URL,
      data.VERCEL_BRANCH_URL,
      data.VERCEL_URL,
    ]
      .filter((host): host is string => Boolean(host))
      .map((host) => `https://${host}`),
  };
}

/**
 * The app's public URL when BETTER_AUTH_URL isn't set: the production domain
 * on Vercel production, the deployment's own URL on previews, else localhost.
 */
function defaultAppUrl(data: z.infer<typeof schema>): string {
  if (data.VERCEL_ENV === "production" && data.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${data.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (data.VERCEL_URL) return `https://${data.VERCEL_URL}`;
  return "http://localhost:3000";
}

export const env = loadEnv();
export type Env = typeof env;
