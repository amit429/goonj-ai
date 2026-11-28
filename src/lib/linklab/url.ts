/**
 * Understands what a creator pastes into Link Lab: a reel or post link, a
 * profile link, or just a handle. Pure; no network. The real type of a post
 * (reel or photo) is only known once Instagram has answered.
 */
export type ParsedLink =
  | { ok: true; kind: "post"; shortcode: string; username: string | null; canonical: string }
  | { ok: true; kind: "profile"; username: string; canonical: string }
  | { ok: false; error: string };

const HOSTS = new Set(["instagram.com", "www.instagram.com", "m.instagram.com", "instagr.am", "www.instagr.am"]);
const HANDLE = /^[a-z0-9._]{1,30}$/i;
const CODE = /^[A-Za-z0-9_-]{5,}$/;
// First path segments that are Instagram pages, never accounts.
const RESERVED = new Set(["explore", "reels", "reel", "p", "tv", "accounts", "direct", "stories", "about", "legal", "web", "directory", "developer", "privacy", "press", "api", "challenge", "login", "emailsignup", "download"]);

export function parseInstagramLink(input: string): ParsedLink {
  const text = input.trim().replace(/[\s,;]+$/g, "");
  if (!text) return { ok: false, error: "Paste a reel, post or profile link." };

  // A bare handle: "@tripwithriya" or "tripwithriya"
  if (!/[/.]/.test(text.replace(/^@/, "")) || /^@/.test(text)) {
    const handle = text.replace(/^@/, "");
    if (HANDLE.test(handle)) return { ok: true, kind: "profile", username: handle.toLowerCase(), canonical: `https://www.instagram.com/${handle.toLowerCase()}/` };
    return { ok: false, error: "That doesn't look like an Instagram handle or link." };
  }

  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
  } catch {
    return { ok: false, error: "That doesn't look like a link. Paste it from Instagram's Share → Copy link." };
  }
  if (!HOSTS.has(url.hostname.toLowerCase())) return { ok: false, error: "Link Lab reads Instagram links only (instagram.com)." };

  const parts = url.pathname.split("/").filter(Boolean);
  if (parts.length === 0) return { ok: false, error: "That link doesn't point at a reel, post or profile." };
  if (parts[0] === "share") return { ok: false, error: "That's a share link. Open the reel in Instagram and copy its link from the ··· menu, or paste the instagram.com/reel/… address." };
  if (parts[0] === "stories") return { ok: false, error: "Stories aren't supported yet. Paste a reel, post or profile link." };

  // /reel/CODE, /p/CODE, /tv/CODE, /reels/CODE and /username/reel/CODE
  const at = parts.findIndex((seg) => ["reel", "reels", "p", "tv"].includes(seg.toLowerCase()));
  if (at !== -1 && parts[at + 1]) {
    const code = parts[at + 1];
    if (!CODE.test(code)) return { ok: false, error: "That link's post code looks wrong. Copy it again from Instagram." };
    const owner = at === 1 && HANDLE.test(parts[0]) && !RESERVED.has(parts[0].toLowerCase()) ? parts[0].toLowerCase() : null;
    const kindPath = ["p"].includes(parts[at].toLowerCase()) ? "p" : "reel";
    return { ok: true, kind: "post", shortcode: code, username: owner, canonical: `https://www.instagram.com/${kindPath}/${code}/` };
  }

  const first = parts[0];
  if (parts.length <= 2 && HANDLE.test(first) && !RESERVED.has(first.toLowerCase())) {
    return { ok: true, kind: "profile", username: first.toLowerCase(), canonical: `https://www.instagram.com/${first.toLowerCase()}/` };
  }
  return { ok: false, error: "That link doesn't point at a reel, post or profile." };
}

/** Finds the first Instagram link or @handle inside spoken or pasted text. */
export function findLinkInText(text: string): string | null {
  const url = text.match(/(?:https?:\/\/)?(?:www\.)?instagram\.com\/[^\s]+/i)?.[0];
  return url ?? null;
}
