/**
 * The Today screen's calculation rules, kept free of imports so they can be unit tested directly.
 *
 * Dates are calendar dates, "YYYY-MM-DD", in the server's local time zone (see `todayISODate`).
 * Date arithmetic here works on those strings through UTC, so a daylight-saving change can never
 * shift a day or drop the last day of a month.
 */

const DAY_MS = 24 * 60 * 60 * 1000;

function toUTC(iso: string): number {
  return Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
}

function fromUTC(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** `iso` moved by a number of whole days. */
export function shiftDate(iso: string, days: number): string {
  return fromUTC(toUTC(iso) + days * DAY_MS);
}

/** The `count` calendar days ending with `endISO`, oldest first: the "last 7 days" window includes today. */
export function lastDays(endISO: string, count: number): string[] {
  return Array.from({ length: count }, (_, i) => shiftDate(endISO, i - (count - 1)));
}

/** "YYYY-MM" keys of the `count` calendar months ending with the month of `todayISO`, oldest first. */
export function monthKeys(todayISO: string, count: number): string[] {
  const year = Number(todayISO.slice(0, 4));
  const month = Number(todayISO.slice(5, 7)) - 1;
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(Date.UTC(year, month - (count - 1) + i, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

/** Totals per month key; a row belongs to the month written in its own date, last day included. */
export function sumByMonth(rows: { date: string; amount: number }[], keys: string[]): number[] {
  const totals = new Map(keys.map((k) => [k, 0]));
  for (const row of rows) {
    const key = row.date.slice(0, 7);
    if (totals.has(key)) totals.set(key, totals.get(key)! + Number(row.amount));
  }
  return keys.map((k) => totals.get(k)!);
}

/**
 * Task counts. "Open" means status Backlog, Todo, In Progress or Waiting.
 *   overdue  = open, due before today
 *   dueToday = open, due today
 *   dueNow   = overdue + dueToday (open tasks due today or earlier)
 *   doneToday = marked Done during today (by completed_at), whatever their due date
 *   dayTotal  = dueNow + doneToday: "today's tasks", so doneToday of dayTotal is the day's progress
 * Open tasks without a due date, or due later, count only towards `open`.
 */
export interface TaskCounts {
  open: number;
  overdue: number;
  dueToday: number;
  doneToday: number;
}

export function taskSummary(counts: TaskCounts) {
  const dueNow = counts.overdue + counts.dueToday;
  return { ...counts, dueNow, dayTotal: dueNow + counts.doneToday };
}

export type Tone = "good" | "bad" | "neutral";

/** Colour for a change against the previous period: no change is neutral, never a good trend. */
export function deltaTone(delta: number, higherIsBetter = true): Tone {
  if (delta === 0) return "neutral";
  return delta > 0 === higherIsBetter ? "good" : "bad";
}

/** A round axis maximum at or above `max` (1, 2, 2.5 or 5 times a power of ten); 0 when there is nothing to show. */
export function niceCeiling(max: number): number {
  if (!(max > 0)) return 0;
  const power = 10 ** Math.floor(Math.log10(max));
  const step = [1, 2, 2.5, 5, 10].find((s) => s * power >= max)!;
  return step * power;
}

/**
 * Streaks shown on the screen. A habit's current streak counts consecutive done days ending today or
 * yesterday; its best streak is the longest run ever. The two are never mixed in one label.
 */
export function streakSummary(habits: { currentStreak: number; bestStreak: number }[]) {
  return {
    longestCurrent: habits.reduce((max, h) => Math.max(max, h.currentStreak), 0),
    bestEver: habits.reduce((max, h) => Math.max(max, h.bestStreak), 0),
  };
}

/**
 * A habit's schedule as stored: `frequency` is "daily" or "weekly" ("custom" exists in the type but the form
 * never offers it, so it is read as weekly), `target` is check-ins per period, and the habit is active from
 * `startDate`, the calendar date it was created in the app's time zone. There are no scheduled weekdays.
 */
export interface HabitSchedule {
  frequency: string;
  target: number;
  startDate: string;
}

function daysBetween(fromISO: string, toISO: string): number {
  return Math.round((Date.parse(`${toISO}T00:00:00Z`) - Date.parse(`${fromISO}T00:00:00Z`)) / DAY_MS) + 1;
}

/**
 * Check-ins over the dates `startISO`..`endISO` (inclusive), counting only days the habit existed.
 *   activeDays = days in the range on or after the habit's start date
 *   possible   = daily: activeDays (one check-in a day at most, whatever the target)
 *                weekly: target per 7 days, prorated to activeDays and rounded up, never more than activeDays
 *   done       = check-ins on active days, capped at `possible`
 * so done / possible is always the percentage shown, and never above 100%.
 */
export function habitCheckIns(habit: HabitSchedule, completedDates: Iterable<string>, startISO: string, endISO: string) {
  const from = habit.startDate > startISO ? habit.startDate : startISO;
  if (from > endISO) return { activeDays: 0, possible: 0, done: 0 };
  const activeDays = daysBetween(from, endISO);
  const perWeek = Math.max(1, habit.target);
  const possible = habit.frequency === "daily" ? activeDays : Math.min(activeDays, Math.ceil((perWeek * activeDays) / 7));
  let completed = 0;
  for (const d of new Set(completedDates)) if (d >= from && d <= endISO) completed += 1;
  return { activeDays, possible, done: Math.min(completed, possible) };
}

/** A whole-number percentage; 0 when nothing was possible. */
export function percentOf(done: number, possible: number): number {
  return possible > 0 ? Math.round((done / possible) * 100) : 0;
}
