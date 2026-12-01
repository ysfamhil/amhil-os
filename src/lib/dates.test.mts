// Run with: npm test  (Node's built-in runner; no extra dependencies)
import { test } from "node:test";
import assert from "node:assert/strict";

// Non-literal specifier: Node needs the explicit ".ts" extension, which tsc rejects on a static import.
const dates = (await import(new URL("./dates.ts", import.meta.url).href)) as typeof import("./dates");

const HOUR = 60 * 60 * 1000;
const at = (iso: string) => new Date(iso);

test("the default time zone is Casablanca and bad preferences fall back to it", () => {
  assert.equal(dates.DEFAULT_TIME_ZONE, "Africa/Casablanca");
  assert.equal(dates.resolveTimeZone(null), "Africa/Casablanca");
  assert.equal(dates.resolveTimeZone("Not/AZone"), "Africa/Casablanca");
  assert.equal(dates.resolveTimeZone("Asia/Tokyo"), "Asia/Tokyo");
});

test("the calendar date follows the time zone, not the machine", () => {
  const instant = at("2026-11-29T23:30:00Z");
  assert.equal(dates.zonedDate(instant, "UTC"), "2026-11-29");
  assert.equal(dates.zonedDate(instant, "Asia/Tokyo"), "2026-11-30");
  assert.equal(dates.zonedDate(instant, "America/New_York"), "2026-11-29");
});

test("one minute either side of midnight lands on different days", () => {
  for (const zone of ["Africa/Casablanca", "America/New_York", "Asia/Tokyo", "UTC"]) {
    const start = Date.parse(dates.zonedDayStartInstant("2026-11-30", zone));
    assert.equal(dates.zonedDate(start, zone), "2026-11-30", zone);
    assert.equal(dates.zonedDate(start - 60_000, zone), "2026-11-29", zone);
    assert.equal(dates.zonedHour(start, zone), 0, zone);
  }
});

test("day starts stay at local midnight across New York's clock changes (23 and 25 hour days)", () => {
  const ny = "America/New_York";
  const len = (day: string) =>
    (Date.parse(dates.zonedDayStartInstant(dates.shiftISODate(day, 1), ny)) - Date.parse(dates.zonedDayStartInstant(day, ny))) / HOUR;
  assert.equal(len("2026-03-08"), 23); // clocks go forward
  assert.equal(len("2026-11-01"), 25); // clocks go back
  assert.equal(len("2026-06-15"), 24);
  assert.equal(dates.zonedDayStartInstant("2026-03-08", ny), "2026-03-08T05:00:00.000Z");
  assert.equal(dates.zonedDayStartInstant("2026-03-09", ny), "2026-03-09T04:00:00.000Z");
});

test("Casablanca: every day of 2026 starts at local midnight, including around its clock changes", (t) => {
  const zone = "Africa/Casablanca";
  let day = "2026-01-01";
  const changeDays: string[] = [];
  while (day < "2027-01-01") {
    const start = Date.parse(dates.zonedDayStartInstant(day, zone));
    const next = Date.parse(dates.zonedDayStartInstant(dates.shiftISODate(day, 1), zone));
    assert.equal(dates.zonedDate(start, zone), day);
    assert.equal(dates.zonedDate(start - 1000, zone), dates.shiftISODate(day, -1));
    assert.equal(dates.zonedHour(start, zone), 0);
    const length = (next - start) / HOUR;
    assert.ok(length === 23 || length === 24 || length === 25, `${day} is ${length}h long`);
    if (length !== 24) changeDays.push(`${day} (${length}h)`);
    day = dates.shiftISODate(day, 1);
  }
  // Clock changes come from the runtime's time-zone database; each one was crossed above without losing a day.
  t.diagnostic(`Casablanca clock changes in 2026: ${changeDays.join(", ") || "none"}`);
});

test("week, month, quarter and year boundaries are plain calendar arithmetic", () => {
  assert.equal(dates.startOfWeekISODate("2026-11-30"), "2026-11-30"); // a Monday
  assert.equal(dates.startOfWeekISODate("2026-11-29"), "2026-11-23"); // a Sunday
  assert.equal(dates.endOfWeekISODate("2026-11-25"), "2026-11-29");
  assert.equal(dates.endOfMonthISODate("2026-06-10"), "2026-06-30");
  assert.equal(dates.endOfMonthISODate("2028-02-03"), "2028-02-29");
  assert.equal(dates.addMonthsISODate(-1, "2027-01-15"), "2026-12-01");
  assert.equal(dates.startOfQuarterISODate("2026-11-30"), "2026-10-01");
  assert.equal(dates.endOfQuarterISODate("2026-11-30"), "2026-12-31");
  assert.equal(dates.startOfYearISODate("2026-11-30"), "2026-01-01");
  assert.equal(dates.addDaysISODate(-6, "2026-11-30"), "2026-11-24");
  assert.equal(dates.weekdayOf("2026-11-30"), 1);
});

test("a Date argument means its calendar date in the time zone", () => {
  // 23:30 UTC on Sunday 29 Nov is already Monday 30 Nov in Tokyo.
  assert.equal(dates.startOfWeekISODate(at("2026-11-29T23:30:00Z"), "Asia/Tokyo"), "2026-11-30");
  assert.equal(dates.startOfWeekISODate(at("2026-11-29T23:30:00Z"), "UTC"), "2026-11-23");
});
