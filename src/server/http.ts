import "server-only";
import { NextResponse } from "next/server";

/** The one error shape every API route returns (design doc § API design). */
export function apiError(status: number, code: string, message: string, hint?: string) {
  return NextResponse.json({ error: { code, message, ...(hint ? { hint } : {}) } }, { status });
}
