/* Notes helpers: pure functions, no imports, so they run anywhere and in tests. */

/** Plain text from a note's stored HTML: tags removed, entities decoded, blocks turned into spaces. */
export function noteText(html: string | null | undefined): string {
  if (!html) return "";
  return html
    .replace(/<(br|\/div|\/p|\/li|\/h\d)\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export function words(text: string): number {
  const t = text.trim();
  return t ? t.split(/\s+/).length : 0;
}

/** Tags from free text: split on commas or spaces, strip a leading #, trim, drop duplicates and blanks. */
export function parseTags(input: string): string[] {
  const out: string[] = [];
  for (const raw of input.split(/[,\s]+/)) {
    const tag = raw.replace(/^#+/, "").trim().toLowerCase();
    if (tag && !out.includes(tag)) out.push(tag);
  }
  return out;
}

export type NoteBucket = "Pinned" | "Today" | "This week" | "This month" | "Older";

/** Which recency group a note belongs in, by the day it was last edited (`edited` and `today` are YYYY-MM-DD). */
export function noteBucket(edited: string, today: string, pinned: boolean): NoteBucket {
  if (pinned) return "Pinned";
  if (edited >= today) return "Today";
  const days = Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${edited}T00:00:00Z`)) / 86_400_000);
  if (days < 7) return "This week";
  if (edited.slice(0, 7) === today.slice(0, 7) || days < 31) return "This month";
  return "Older";
}

/** "just now", "5 min ago", "3 h ago", "yesterday", "4 days ago", or a date. */
export function ago(iso: string, now: number): string {
  const seconds = Math.max(0, Math.round((now - Date.parse(iso)) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "yesterday";
  if (days < 7) return `${days} days ago`;
  return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: days > 300 ? "numeric" : undefined });
}

