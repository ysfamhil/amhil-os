/* Habits helpers: pure functions, no imports, so they run anywhere and in tests. Dates are YYYY-MM-DD. */

export interface HabitLike {
  frequency: string;
  target: number;
  startDate: string;
}

const DAY = 86_400_000;

export function addDays(iso: string, n: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
}

export function weekStart(iso: string): string {
  const dow = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return addDays(iso, -((dow + 6) % 7));
}

export const weekOf = (monday: string): string[] => Array.from({ length: 7 }, (_, i) => addDays(monday, i));

const isWeekly = (h: HabitLike) => h.frequency !== "daily";

/** "Every day", "Once a week", "3× a week". */
export function frequencyLabel(h: Pick<HabitLike, "frequency" | "target">): string {
  if (h.frequency === "daily") return "Every day";
  const n = Math.max(1, h.target);
  return n === 1 ? "Once a week" : `${n}× a week`;
}

/** Check-ins a habit asks for in a whole week: every day it existed for a daily habit, its weekly target otherwise. */
export function weekGoal(h: HabitLike, weekDates: string[]): number {
  const days = weekDates.filter((d) => d >= h.startDate).length;
  return isWeekly(h) ? Math.min(Math.max(1, h.target), days) : days;
}

/** Check-ins done in the week, counting only days since the habit started. */
export function weekDone(h: HabitLike, isDone: (date: string) => boolean, weekDates: string[]): number {
  return weekDates.filter((d) => d >= h.startDate && isDone(d)).length;
}

/**
 * Check-ins expected so far this week (Monday to `today`): every elapsed day for a daily habit, and for a weekly one
 * its target spread over the days that have passed, rounded up. Matches the consistency rule used elsewhere.
 */
export function expectedSoFar(h: HabitLike, weekDates: string[], today: string): number {
  const days = weekDates.filter((d) => d >= h.startDate && d <= today).length;
  if (!isWeekly(h)) return days;
  return Math.min(days, Math.ceil((Math.max(1, h.target) * days) / 7));
}

/** One percentage for the week so far across habits; null when nothing was expected yet. */
export function weekPercent(items: { habit: HabitLike; dates: string[] }[], today: string): number | null {
  const days = weekOf(weekStart(today));
  let done = 0;
  let possible = 0;
  for (const { habit, dates } of items) {
    const set = new Set(dates);
    const p = expectedSoFar(habit, days, today);
    possible += p;
    done += Math.min(p, weekDone(habit, (d) => set.has(d) && d <= today, days));
  }
  return possible ? Math.round((done / possible) * 100) : null;
}

/** How many check-ins happened on each of the last `n` days (oldest first). */
export function dailyCounts(dates: string[], today: string, n: number): number[] {
  const out = Array<number>(n).fill(0);
  const first = addDays(today, -(n - 1));
  for (const d of dates) {
    if (d < first || d > today) continue;
    out[Math.round((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) / DAY)] += 1;
  }
  return out;
}

/** "1 – 7 Dec 2026", "30 Nov – 6 Dec 2026", "29 Dec 2026 – 4 Jan 2027". */
export function rangeLabel(weekDates: string[]): string {
  const a = weekDates[0];
  const b = weekDates[weekDates.length - 1];
  const fmt = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { ...o, timeZone: "UTC" });
  const end = fmt(b, { day: "numeric", month: "short" }) + ` ${b.slice(0, 4)}`;
  if (a.slice(0, 4) !== b.slice(0, 4)) return `${fmt(a, { day: "numeric", month: "short" })} ${a.slice(0, 4)} – ${end}`;
  if (a.slice(0, 7) === b.slice(0, 7)) return `${Number(a.slice(8))} – ${end}`;
  return `${fmt(a, { day: "numeric", month: "short" })} – ${end}`;
}

/** What today means for a habit: done, still to do, or not needed because the weekly target is already met. */
export function todayState(h: HabitLike, doneToday: boolean, doneThisWeek: number): "done" | "todo" | "met" {
  if (doneToday) return "done";
  if (isWeekly(h) && doneThisWeek >= Math.max(1, h.target)) return "met";
  return "todo";
}
