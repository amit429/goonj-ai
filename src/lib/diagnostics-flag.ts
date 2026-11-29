/**
 * Diagnostics (the call log) is a developer tool. It is on for local development and tests,
 * and off in any production build and on every Vercel deployment, unless DIAGNOSTICS_ENABLED
 * says otherwise.
 */
export function diagnosticsEnabled(raw: string | undefined, nodeEnv: string | undefined, vercelEnv: string | undefined): boolean {
  const v = raw?.trim().toLowerCase();
  if (v) return ["1", "true", "yes", "on"].includes(v);
  return nodeEnv !== "production" && !vercelEnv;
}
