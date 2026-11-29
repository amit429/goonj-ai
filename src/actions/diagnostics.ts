"use server";

import { env } from "@/server/env";
import { getCurrentUser } from "@/server/session";

/** How many HikerAPI requests are left. This endpoint is free: it isn't billed. */
export async function checkHikerBalance(): Promise<{ ok: true; requests: number; rate: number | null } | { ok: false; error: string }> {
  if (!env.DIAGNOSTICS_ENABLED) return { ok: false, error: "Diagnostics is off on this server." };
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Sign in again." };
  if (!env.HIKERAPI_KEY) return { ok: false, error: "HIKERAPI_KEY is not set on this server." };
  try {
    const res = await fetch("https://api.hikerapi.com/sys/balance", { headers: { "x-access-key": env.HIKERAPI_KEY }, signal: AbortSignal.timeout(8000), cache: "no-store" });
    if (!res.ok) return { ok: false, error: `HikerAPI answered HTTP ${res.status}.` };
    const body = (await res.json()) as { requests?: number; rate?: number };
    return typeof body.requests === "number" ? { ok: true, requests: body.requests, rate: body.rate ?? null } : { ok: false, error: "HikerAPI's answer had no balance." };
  } catch (error) {
    return { ok: false, error: `Couldn't reach HikerAPI: ${(error as Error).message}` };
  }
}
