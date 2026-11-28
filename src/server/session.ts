import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { tagUser } from "./observability/calls";

/**
 * Data access layer for the signed-in user. Every page, server action and
 * route handler that needs the user goes through here, so authorization is
 * checked next to the data, not only in the proxy.
 */

export type CurrentUser = {
  id: string;
  name: string;
  email: string;
  image: string | null;
  preferredLang: string;
  onboardedAt: Date | null;
  isDemo: boolean;
};

/** The session for this request, or null. Memoised per request. */
export const getSession = cache(async () => {
  return auth.api.getSession({ headers: await headers() });
});

/** The signed-in user, or null. */
export async function getCurrentUser(): Promise<CurrentUser | null> {
  const session = await getSession();
  if (!session) return null;
  const { user } = session;
  // Calls to HikerAPI and Gemini made for the rest of this request are recorded against this user.
  tagUser(user.id);
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image ?? null,
    preferredLang: user.preferredLang ?? "hinglish",
    onboardedAt: user.onboardedAt ?? null,
    isDemo: user.isDemo ?? false,
  };
}

/** The signed-in user; sends anyone else to the login page. */
export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}
