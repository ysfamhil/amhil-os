/**
 * Calendar dates for the whole app, in one explicit time zone.
 *
 * "Today", week, month and day boundaries never depend on the server's or the browser's own time zone
 * (Vercel runs in UTC; a browser may be anywhere). Every function takes the time zone as its last
 * argument and defaults to DEFAULT_TIME_ZONE. A per-user preference only has to be passed through
 * (see `resolveTimeZone`); nothing else needs to change.
 *
 * Dates are "YYYY-MM-DD" strings. Arithmetic on them goes through UTC, so a clock change can never
 * shift a day. A `Date` argument means "the calendar date of that instant in the time zone".
 *
 * This file has no imports so that Node's test runner can load it directly.
 */

export const DEFAULT_TIME_ZONE = "Africa/Casablanca";

/** A valid IANA time zone from a preference, or the default. */
export function resolveTimeZone(preference?: string | null): string {
  if (!preference) return DEFAULT_TIME_ZONE;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: preference });
    return preference;
  } catch {
    return DEFAULT_TIME_ZONE;
  }
}

type DateInput = Date | string;

const formatters = new Map<string, Intl.DateTimeFormat>();

function wallClock(instant: Date, timeZone: string) {
  let fmt = formatters.get(timeZone);
  if (!fmt) {
    fmt = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(timeZone, fmt);
  }
  const p = Object.fromEntries(fmt.formatToParts(instant).map((x) => [x.type, x.value]));
  return { year: Number(p.year), month: Number(p.month), day: Number(p.day), hour: Number(p.hour), minute: Number(p.minute), second: Number(p.second) };
}

const pad = (n: number) => String(n).padStart(2, "0");

function toUTC(iso: string): number {
  return Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
}

function fromUTC(ms: number): string {
  return new Date(ms).toISOString().slice(0, 10);
}

/** The calendar date of an instant in a time zone. */
export function zonedDate(instant: Date | number = new Date(), timeZone = DEFAULT_TIME_ZONE): string {
  const w = wallClock(new Date(instant), timeZone);
  return `${w.year}-${pad(w.month)}-${pad(w.day)}`;
}

/** The hour (0–23) of an instant in a time zone. */
export function zonedHour(instant: Date | number = new Date(), timeZone = DEFAULT_TIME_ZONE): number {
  return wallClock(new Date(instant), timeZone).hour;
}

/** How far the time zone's wall clock is ahead of UTC at an instant, in milliseconds. */
function offsetAt(ms: number, timeZone: string): number {
  const w = wallClock(new Date(ms), timeZone);
  return Date.UTC(w.year, w.month - 1, w.day, w.hour, w.minute, w.second) - Math.floor(ms / 1000) * 1000;
}

/**
 * The instant (ISO string) at which the calendar date `iso` begins in the time zone, for comparing
 * with timestamps such as completed_at. On days with a clock change this is still local midnight.
 */
export function zonedDayStartInstant(iso: string, timeZone = DEFAULT_TIME_ZONE): string {
  const midnightUTC = toUTC(iso);
  let instant = midnightUTC - offsetAt(midnightUTC, timeZone);
  const corrected = midnightUTC - offsetAt(instant, timeZone);
  if (corrected !== instant) instant = corrected;
  return new Date(instant).toISOString();
}

function calendarDate(input: DateInput | undefined, timeZone: string): string {
  if (typeof input === "string") return input.slice(0, 10);
  return zonedDate(input ?? new Date(), timeZone);
}

/** `iso` moved by whole days. */
export function shiftISODate(iso: string, days: number): string {
  return fromUTC(toUTC(iso) + days * 24 * 60 * 60 * 1000);
}

export function todayISODate(timeZone = DEFAULT_TIME_ZONE): string {
  return zonedDate(new Date(), timeZone);
}

export function tomorrowISODate(timeZone = DEFAULT_TIME_ZONE): string {
  return shiftISODate(todayISODate(timeZone), 1);
}

export function addDaysISODate(days: number, date?: DateInput, timeZone = DEFAULT_TIME_ZONE): string {
  return shiftISODate(calendarDate(date, timeZone), days);
}

/** Weeks start on Monday. */
export function startOfWeekISODate(date?: DateInput, timeZone = DEFAULT_TIME_ZONE): string {
  const iso = calendarDate(date, timeZone);
  const weekday = new Date(toUTC(iso)).getUTCDay(); // 0 = Sunday
  return shiftISODate(iso, weekday === 0 ? -6 : 1 - weekday);
}

export function endOfWeekISODate(date?: DateInput, timeZone = DEFAULT_TIME_ZONE): string {
  return shiftISODate(startOfWeekISODate(date, timeZone), 6);
}

export function startOfMonthISODate(date?: DateInput, timeZone = DEFAULT_TIME_ZONE): string {
  return `${calendarDate(date, timeZone).slice(0, 7)}-01`;
}

export function endOfMonthISODate(date?: DateInput, timeZone = DEFAULT_TIME_ZONE): string {
  const iso = calendarDate(date, timeZone);
  return fromUTC(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)), 0));
}

/** The first day of the month `months` away from the month of `date`. */
export function addMonthsISODate(months: number, date?: DateInput, timeZone = DEFAULT_TIME_ZONE): string {
  const iso = calendarDate(date, timeZone);
  return fromUTC(Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1 + months, 1));
}

export function startOfQuarterISODate(date?: DateInput, timeZone = DEFAULT_TIME_ZONE): string {
  const iso = calendarDate(date, timeZone);
  const month = Math.floor((Number(iso.slice(5, 7)) - 1) / 3) * 3;
  return fromUTC(Date.UTC(Number(iso.slice(0, 4)), month, 1));
}

export function endOfQuarterISODate(date?: DateInput, timeZone = DEFAULT_TIME_ZONE): string {
  const start = startOfQuarterISODate(date, timeZone);
  return fromUTC(Date.UTC(Number(start.slice(0, 4)), Number(start.slice(5, 7)) + 2, 0));
}

export function startOfYearISODate(date?: DateInput, timeZone = DEFAULT_TIME_ZONE): string {
  return `${calendarDate(date, timeZone).slice(0, 4)}-01-01`;
}

export function endOfYearISODate(date?: DateInput, timeZone = DEFAULT_TIME_ZONE): string {
  return `${calendarDate(date, timeZone).slice(0, 4)}-12-31`;
}

/** Day of the week of a calendar date: 0 = Sunday … 6 = Saturday. */
export function weekdayOf(iso: string): number {
  return new Date(toUTC(iso)).getUTCDay();
}
