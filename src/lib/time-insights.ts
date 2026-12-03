/* Timesheet helpers: pure functions, no imports, so they run anywhere and in tests. Dates are YYYY-MM-DD. */

export interface TimeRow {
  date: string;
  duration_minutes: number;
  category: string | null;
}

export type Period = "week" | "month" | "all";

const DAY = 86_400_000;

export function addDays(iso: string, n: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
}

/** Monday of the week that holds `iso`. */
export function weekStart(iso: string): string {
  const dow = new Date(`${iso}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(iso, -((dow + 6) % 7));
}

export const categoryOf = (r: { category: string | null }) => r.category?.trim() || "Uncategorized";

const sum = (rows: TimeRow[]) => rows.reduce((t, r) => t + r.duration_minutes, 0);

/** Whether a date falls in the period that contains `today` (week from Monday, calendar month, or everything). */
export function inPeriod(date: string, period: Period, today: string): boolean {
  if (period === "all") return true;
  if (period === "month") return date.slice(0, 7) === today.slice(0, 7) && date <= today;
  return date >= weekStart(today) && date <= addDays(weekStart(today), 6);
}

/** Minutes per day for the `n` days ending on `today`, oldest first. */
export function dailyTotals(rows: TimeRow[], today: string, n: number): number[] {
  const map = new Map<string, number>();
  for (const r of rows) map.set(r.date, (map.get(r.date) ?? 0) + r.duration_minutes);
  return Array.from({ length: n }, (_, i) => map.get(addDays(today, i - n + 1)) ?? 0);
}

/** Minutes per week for the `n` weeks ending with the current one, oldest first. */
export function weeklyTotals(rows: TimeRow[], today: string, n: number): number[] {
  const first = addDays(weekStart(today), -7 * (n - 1));
  const out = Array<number>(n).fill(0);
  for (const r of rows) {
    if (r.date < first || r.date > addDays(weekStart(today), 6)) continue;
    const i = Math.floor((Date.parse(`${r.date}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) / (7 * DAY));
    out[i] += r.duration_minutes;
  }
  return out;
}

/** Average of the last four full weeks that had any time logged; null when there is no earlier week. */
export function usualWeek(rows: TimeRow[], today: string): number | null {
  const past = weeklyTotals(rows, today, 9).slice(0, -1).filter((m) => m > 0).slice(-4);
  return past.length ? Math.round(past.reduce((a, b) => a + b, 0) / past.length) : null;
}

/** The current week, Monday to Sunday, with each day's minutes split by category. */
export function weekDays(rows: TimeRow[], today: string): { date: string; total: number; parts: { category: string; minutes: number }[] }[] {
  const start = weekStart(today);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(start, i);
    const parts = byCategory(rows.filter((r) => r.date === date));
    return { date, total: parts.reduce((t, p) => t + p.minutes, 0), parts };
  });
}

/** Minutes per category, largest first, with each one's share of the total (0–1). */
export function byCategory(rows: TimeRow[]): { category: string; minutes: number; share: number }[] {
  const map = new Map<string, number>();
  for (const r of rows) map.set(categoryOf(r), (map.get(categoryOf(r)) ?? 0) + r.duration_minutes);
  const total = sum(rows);
  return [...map.entries()]
    .map(([category, minutes]) => ({ category, minutes, share: total ? minutes / total : 0 }))
    .sort((a, b) => b.minutes - a.minutes || a.category.localeCompare(b.category));
}

/** The day with the most time logged (earliest wins a tie); null when nothing is logged. */
export function bestDay(rows: TimeRow[]): { date: string; minutes: number } | null {
  const map = new Map<string, number>();
  for (const r of rows) map.set(r.date, (map.get(r.date) ?? 0) + r.duration_minutes);
  let best: { date: string; minutes: number } | null = null;
  for (const [date, minutes] of [...map.entries()].sort((a, b) => a[0].localeCompare(b[0]))) if (!best || minutes > best.minutes) best = { date, minutes };
  return best;
}

/** Rows grouped by day, newest day first, with each day's total. Row order inside a day is kept. */
export function groupByDay<T extends TimeRow>(rows: T[]): { date: string; total: number; rows: T[] }[] {
  const map = new Map<string, T[]>();
  for (const r of rows) map.set(r.date, [...(map.get(r.date) ?? []), r]);
  return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([date, list]) => ({ date, total: sum(list), rows: list }));
}

/** "Today", "Yesterday", or a short weekday and date like "Thu 27 Nov" (with the year when it isn't this year). */
export function dayLabel(date: string, today: string): string {
  if (date === today) return "Today";
  if (date === addDays(today, -1)) return "Yesterday";
  const d = new Date(`${date}T12:00:00Z`);
  const label = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).replace(",", "");
  return date.slice(0, 4) === today.slice(0, 4) ? label : `${label} ${date.slice(0, 4)}`;
}
