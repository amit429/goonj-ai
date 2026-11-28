import { NextResponse } from "next/server";
import { modeOf } from "@/lib/capabilities";
import { capabilities } from "@/server/capabilities";
import { db } from "@/server/db";

/** Mode and provider status. Used by the key-status banner and for ops checks. */
export async function GET() {
  let database: "ok" | "down" = "ok";
  try {
    await db.$queryRaw`SELECT 1`;
  } catch {
    database = "down";
  }

  return NextResponse.json(
    { status: database === "ok" ? "ok" : "degraded", mode: modeOf(capabilities), database, ...capabilities },
    { status: database === "ok" ? 200 : 503, headers: { "Cache-Control": "no-store" } },
  );
}
