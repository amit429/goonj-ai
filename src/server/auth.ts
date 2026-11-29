import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { nextCookies } from "better-auth/next-js";
import { db } from "./db";
import { env } from "./env";

/**
 * Better Auth: email + password always works (no outside service needed),
 * Google sign-in switches on only when its keys are set.
 */
export const auth = betterAuth({
  appName: "Goonj",
  secret: env.BETTER_AUTH_SECRET,
  baseURL: env.BETTER_AUTH_URL,
  trustedOrigins: env.TRUSTED_ORIGINS,
  database: prismaAdapter(db, { provider: "postgresql" }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 10,
    maxPasswordLength: 128,
    autoSignIn: true,
  },

  socialProviders:
    env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
      ? {
          google: {
            clientId: env.GOOGLE_CLIENT_ID,
            clientSecret: env.GOOGLE_CLIENT_SECRET,
            prompt: "select_account",
          },
        }
      : undefined,

  user: {
    additionalFields: {
      preferredLang: { type: "string", required: false, defaultValue: "hinglish", input: false },
      onboardedAt: { type: "date", required: false, input: false },
      isDemo: { type: "boolean", required: false, defaultValue: false, input: false },
    },
  },

  session: {
    expiresIn: 60 * 60 * 24 * 30, // 30 days
    updateAge: 60 * 60 * 24, // refresh the expiry once a day
    cookieCache: { enabled: true, maxAge: 5 * 60 },
  },

  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      "/sign-in/email": { window: 60, max: 10 },
      "/sign-up/email": { window: 60, max: 5 },
    },
  },

  advanced: {
    database: { generateId: "uuid" },
    cookiePrefix: "goonj",
  },

  // Must stay last: lets server actions set auth cookies through next/headers.
  plugins: [nextCookies()],
});

export type AuthSession = typeof auth.$Infer.Session;
