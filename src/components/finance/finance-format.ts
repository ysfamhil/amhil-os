/** Formatting shared by the Finance pages (server and client). */

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** 1234.4 → "1,234"; negatives keep their minus sign. */
export const money = (n: number) => whole.format(Math.round(n));

/** "2026-11" → "Nov" (or "Nov 26" with the year). */
export function monthName(month: string, withYear = false) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: withYear ? "short" : "short", year: withYear ? "2-digit" : undefined, timeZone: "UTC" });
}

/** "2026-11" → "November 2026". */
export function monthLong(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
}

/** "2026-12-01" → "1 Dec". */
export function dayLabel(iso: string, withYear = false) {
  return new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: withYear ? "numeric" : undefined, timeZone: "UTC" });
}

export const percent = (ratio: number) => `${Math.round(ratio * 100)}%`;

/** A colour per expense tag, from the app's domain palette; unknown tags fall back to grey. */
export const TAG_COLOR: Record<string, string> = {
  Software: "var(--domain-tasks)",
  Hardware: "var(--domain-learning)",
  Marketing: "var(--domain-goals)",
  Transportation: "var(--domain-time)",
  Workspace: "var(--domain-finance)",
  Education: "var(--domain-savings)",
  Services: "var(--domain-crm)",
  Personal: "var(--domain-journal)",
  Other: "var(--t6)",
  Untagged: "var(--t7)",
};
export const tagColor = (tag: string | null) => TAG_COLOR[tag || "Untagged"] ?? "var(--t6)";

/** A colour per income source. */
export const SOURCE_COLOR = ["var(--domain-finance)", "var(--domain-tasks)", "var(--domain-learning)", "var(--domain-crm)", "var(--domain-goals)", "var(--domain-savings)"];
