// Run with: npm test  (Node's built-in runner; no extra dependencies)
import { test } from "node:test";
import assert from "node:assert/strict";

const t = (await import(new URL("./time-insights.ts", import.meta.url).href)) as typeof import("./time-insights");

const row = (date: string, duration_minutes: number, category: string | null = "Work") => ({ date, duration_minutes, category });
const today = "2026-12-03"; // a Thursday

test("week start and periods", () => {
  assert.equal(t.weekStart(today), "2026-11-30");
  assert.equal(t.weekStart("2026-11-30"), "2026-11-30");
  assert.equal(t.weekStart("2026-12-06"), "2026-11-30");
  assert.equal(t.inPeriod("2026-11-30", "week", today), true);
  assert.equal(t.inPeriod("2026-11-29", "week", today), false);
  assert.equal(t.inPeriod("2026-12-01", "month", today), true);
  assert.equal(t.inPeriod("2026-11-30", "month", today), false);
  assert.equal(t.inPeriod("2020-01-01", "all", today), true);
});

test("daily and weekly totals", () => {
  const rows = [row("2026-12-03", 30), row("2026-12-03", 15), row("2026-12-01", 60), row("2026-11-24", 120)];
  assert.deepEqual(t.dailyTotals(rows, today, 3), [60, 0, 45]);
  assert.deepEqual(t.weeklyTotals(rows, today, 2), [120, 105]);
});

test("usual week ignores the current week and empty weeks", () => {
  const rows = [row("2026-12-02", 999), row("2026-11-24", 120), row("2026-11-10", 240)];
  assert.equal(t.usualWeek(rows, today), 180);
  assert.equal(t.usualWeek([row("2026-12-02", 60)], today), null);
});

test("week days split by category", () => {
  const days = t.weekDays([row("2026-12-01", 60, "Work"), row("2026-12-01", 30, "Learning"), row("2026-11-29", 10)], today);
  assert.equal(days.length, 7);
  assert.equal(days[0].date, "2026-11-30");
  assert.equal(days[1].total, 90);
  assert.deepEqual(days[1].parts.map((p) => p.category), ["Work", "Learning"]);
  assert.equal(days[0].total, 0);
});

test("categories, best day and grouping", () => {
  const rows = [row("2026-12-01", 60, "Work"), row("2026-12-02", 30, null), row("2026-12-02", 30, "Work")];
  assert.deepEqual(t.byCategory(rows).map((c) => [c.category, c.minutes]), [["Work", 90], ["Uncategorized", 30]]);
  assert.equal(t.byCategory(rows)[0].share, 0.75);
  assert.deepEqual(t.bestDay(rows), { date: "2026-12-01", minutes: 60 });
  assert.equal(t.bestDay([]), null);
  const groups = t.groupByDay(rows);
  assert.deepEqual(groups.map((g) => [g.date, g.total, g.rows.length]), [["2026-12-02", 60, 2], ["2026-12-01", 60, 1]]);
});

test("day labels", () => {
  assert.equal(t.dayLabel(today, today), "Today");
  assert.equal(t.dayLabel("2026-12-02", today), "Yesterday");
  assert.equal(t.dayLabel("2026-11-27", today), "Fri 27 Nov");
  assert.equal(t.dayLabel("2025-11-27", today), "Thu 27 Nov 2025");
});
