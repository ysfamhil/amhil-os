/* Goals helpers: pure functions, no imports, so they run anywhere and in tests. Dates are YYYY-MM-DD. */

export interface GoalLike {
  status: string;
  progress: number;
  start_date: string | null;
  target_date: string | null;
  created_at: string;
}

export type Pace = "Ahead" | "On track" | "Behind" | "Overdue" | "No target" | "Done" | "Cancelled";

const DAY = 86_400_000;
const days = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);

export const isActive = (g: { status: string }) => g.status === "Not Started" || g.status === "In Progress";

/** When the goal's clock started: its start date, or the day it was created. */
export const startOf = (g: GoalLike) => g.start_date ?? g.created_at.slice(0, 10);

/** Share of the time from start to target that has passed by `today`, 0–1; null without a usable target. */
export function elapsed(g: GoalLike, today: string): number | null {
  if (!g.target_date) return null;
  const total = days(startOf(g), g.target_date);
  if (total <= 0) return today >= g.target_date ? 1 : 0;
  return Math.min(1, Math.max(0, days(startOf(g), today) / total));
}

/**
 * Whether progress keeps up with the calendar: progress is compared with the share of time gone by.
 * Within 10 points either way is on track.
 */
export function pace(g: GoalLike, today: string): { pace: Pace; expected: number | null } {
  if (g.status === "Completed") return { pace: "Done", expected: null };
  if (g.status === "Cancelled") return { pace: "Cancelled", expected: null };
  const e = elapsed(g, today);
  if (e === null) return { pace: "No target", expected: null };
  const expected = Math.round(e * 100);
  if (g.target_date! < today && g.progress < 100) return { pace: "Overdue", expected };
  const delta = g.progress - expected;
  return { pace: delta >= 10 ? "Ahead" : delta >= -10 ? "On track" : "Behind", expected };
}

/** "Due today", "3 days left", "4 weeks left", "5 months left", or "2 days late". */
export function timeLeft(target: string | null, today: string): string {
  if (!target) return "No target date";
  const d = days(today, target);
  if (d === 0) return "Due today";
  if (d < 0) return `${-d} ${d === -1 ? "day" : "days"} late`;
  if (d < 14) return `${d} ${d === 1 ? "day" : "days"} left`;
  if (d < 60) return `${Math.round(d / 7)} weeks left`;
  const m = Math.round(d / 30.4);
  return m < 24 ? `${m} months left` : `${Math.round(d / 365)} years left`;
}

/** "16 Apr 2027". */
export function longDate(iso: string | null): string {
  if (!iso) return "–";
  return new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
}

export const clampProgress = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

/** Active goals that are behind or past their target date: overdue first, then the nearest target. */
export function needsAttention<T extends GoalLike>(goals: T[], today: string): T[] {
  const rank = (g: T) => (pace(g, today).pace === "Overdue" ? 0 : 1);
  return goals
    .filter((g) => isActive(g) && ["Behind", "Overdue"].includes(pace(g, today).pace))
    .sort((a, b) => rank(a) - rank(b) || (a.target_date ?? "").localeCompare(b.target_date ?? ""));
}
