import { db } from "@/server/db";
import { apiError } from "@/server/http";
import { parseRange } from "@/server/insights/home";
import { getCurrentUser } from "@/server/session";

const COLUMNS = [
  "posted_at_ist", "type", "caption", "views", "likes", "comments", "saves", "shares",
  "vs_usual", "hook_type", "length_s", "audio", "link",
] as const;

/** Quotes a CSV cell and neutralises spreadsheet formula injection. */
function cell(value: unknown): string {
  if (value == null) return "";
  let text = String(value);
  if (/^[=+\-@]/.test(text)) text = `'${text}`;
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

const istStamp = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

/** CSV of the user's own posts in the chosen period (Home → Export). */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return apiError(401, "UNAUTHENTICATED", "Sign in to export.");

  const range = parseRange(new URL(request.url).searchParams.get("range"));
  const profile = await db.creatorProfile.findUnique({ where: { userId: user.id }, include: { ownAccount: true } });
  const account = profile?.ownAccount;
  if (!account) return apiError(404, "NO_ACCOUNT", "Connect your Instagram first.");

  const posts = await db.post.findMany({
    where: { accountId: account.id, takenAt: { gte: new Date(Date.now() - range * 86400_000) } },
    orderBy: { takenAt: "desc" },
  });

  const rows = posts.map((p) =>
    [
      istStamp.format(p.takenAt), p.type, p.caption.replace(/\s+/g, " "), p.views, p.likes, p.comments,
      p.saves, p.shares, p.ratio, p.hookType, p.durationS, p.audio, p.permalink,
    ]
      .map(cell)
      .join(","),
  );
  const csv = [COLUMNS.join(","), ...rows].join("\n");
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="goonj-${account.username}-last-${range}-days.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
