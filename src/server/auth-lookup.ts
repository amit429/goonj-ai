import "server-only";
import { db } from "./db";

export type ExistingAccount = { email: string; google: boolean; password: boolean };

/** Whether an email already has a Goonj account, and how it signs in. Null if it doesn't. */
export async function existingAccount(email: string): Promise<ExistingAccount | null> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const user = await db.user.findFirst({ where: { email: { equals: normalized, mode: "insensitive" } }, select: { email: true, accounts: { select: { providerId: true } } } });
  if (!user) return null;
  const providers = user.accounts.map((a) => a.providerId);
  return { email: user.email, google: providers.includes("google"), password: providers.includes("credential") };
}
