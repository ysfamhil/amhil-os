// Run with: npm test  (Node's built-in runner; no extra dependencies)
import { test } from "node:test";
import assert from "node:assert/strict";

// Non-literal specifier: Node needs the explicit ".ts" extension, which tsc rejects on a static import.
const rules = (await import(new URL("./dashboard-rules.ts", import.meta.url).href)) as typeof import("./dashboard-rules");

test("shiftDate crosses month, year and leap-day boundaries", () => {
  assert.equal(rules.shiftDate("2026-11-30", 1), "2026-12-01");
  assert.equal(rules.shiftDate("2027-01-01", -1), "2026-12-31");
  assert.equal(rules.shiftDate("2028-02-28", 1), "2028-02-29");
  // Morocco and Europe change clocks around these dates; whole days must stay whole.
  assert.equal(rules.shiftDate("2026-03-28", 2), "2026-03-30");
  assert.equal(rules.shiftDate("2026-10-24", 2), "2026-10-26");
});

test("the last 7 days include today and end with it", () => {
  assert.deepEqual(rules.lastDays("2026-11-30", 7), [
    "2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30",
  ]);
});

test("month keys run oldest first and cross the year", () => {
  assert.deepEqual(rules.monthKeys("2026-11-30", 6), ["2026-06", "2026-07", "2026-08", "2026-09", "2026-10", "2026-11"]);
  assert.deepEqual(rules.monthKeys("2027-02-03", 3), ["2026-12", "2027-01", "2027-02"]);
});

test("records on the last day of a month stay in that month", () => {
  const keys = ["2026-06", "2026-07"];
  const rows = [
    { date: "2026-06-30", amount: 2600 },
    { date: "2026-07-01", amount: 10 },
    { date: "2026-07-31", amount: 5 },
    { date: "2026-05-31", amount: 999 },
  ];
  assert.deepEqual(rules.sumByMonth(rows, keys), [2600, 15]);
});

test("task counts add up", () => {
  const s = rules.taskSummary({ open: 11, overdue: 6, dueToday: 1, doneToday: 0 });
  assert.equal(s.dueNow, 7);
  assert.equal(s.dayTotal, 7);
  const t = rules.taskSummary({ open: 4, overdue: 0, dueToday: 2, doneToday: 3 });
  assert.equal(t.dueNow, 2);
  assert.equal(t.dayTotal, 5);
});

test("no change is neutral; direction depends on what is better", () => {
  assert.equal(rules.deltaTone(0), "neutral");
  assert.equal(rules.deltaTone(3), "good");
  assert.equal(rules.deltaTone(-2), "bad");
  assert.equal(rules.deltaTone(2, false), "bad");
});

test("axis maximum is a round number at or above the data", () => {
  assert.equal(rules.niceCeiling(0), 0);
  assert.equal(rules.niceCeiling(3400), 5000);
  assert.equal(rules.niceCeiling(2000), 2000);
  assert.equal(rules.niceCeiling(2100), 2500);
  assert.equal(rules.niceCeiling(0.7), 1);
});

test("current and best streaks are reported separately", () => {
  assert.deepEqual(rules.streakSummary([{ currentStreak: 0, bestStreak: 3 }, { currentStreak: 0, bestStreak: 2 }]), { longestCurrent: 0, bestEver: 3 });
  assert.deepEqual(rules.streakSummary([]), { longestCurrent: 0, bestEver: 0 });
});

const daily = (startDate: string) => ({ frequency: "daily", target: 1, startDate });
const window = ["2026-11-24", "2026-11-25", "2026-11-26", "2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30"];

test("days before a habit was created are never possible or counted", () => {
  // Created on Friday 27 Nov, with check-ins seeded on earlier days.
  const r = rules.habitCheckIns(daily("2026-11-27"), ["2026-11-24", "2026-11-25", "2026-11-27"], "2026-11-24", "2026-11-30");
  assert.deepEqual(r, { activeDays: 4, possible: 4, done: 1 });
  assert.equal(rules.percentOf(r.done, r.possible), 25);
});

test("a habit created today has one possible check-in", () => {
  assert.deepEqual(rules.habitCheckIns(daily("2026-11-30"), [], "2026-11-24", "2026-11-30"), { activeDays: 1, possible: 1, done: 0 });
  assert.deepEqual(rules.habitCheckIns(daily("2026-11-30"), ["2026-11-30"], "2026-11-24", "2026-11-30"), { activeDays: 1, possible: 1, done: 1 });
});

test("a habit created after the window counts nothing", () => {
  assert.deepEqual(rules.habitCheckIns(daily("2026-12-01"), [], "2026-11-24", "2026-11-30"), { activeDays: 0, possible: 0, done: 0 });
  assert.equal(rules.percentOf(0, 0), 0);
});

test("a habit older than the window uses the whole window; duplicate dates count once", () => {
  assert.deepEqual(rules.habitCheckIns(daily("2026-01-01"), [...window.slice(0, 3), window[0]], "2026-11-24", "2026-11-30"), { activeDays: 7, possible: 7, done: 3 });
});

test("weekly habits: target per 7 days, prorated to the days the habit existed, done capped at possible", () => {
  const weekly = (target: number, startDate: string) => ({ frequency: "weekly", target, startDate });
  assert.deepEqual(rules.habitCheckIns(weekly(3, "2026-01-01"), window.slice(0, 5), "2026-11-24", "2026-11-30"), { activeDays: 7, possible: 3, done: 3 });
  // Created Saturday: 3 active days, 3 × 3/7 = 1.29 → 2 possible.
  assert.deepEqual(rules.habitCheckIns(weekly(3, "2026-11-28"), window, "2026-11-24", "2026-11-30"), { activeDays: 3, possible: 2, done: 2 });
  // Never more than one a day, even for a high target.
  assert.deepEqual(rules.habitCheckIns(weekly(10, "2026-11-30"), [], "2026-11-24", "2026-11-30"), { activeDays: 1, possible: 1, done: 0 });
});

test("total consistency is the sum of each habit's numbers, so the percentage matches the counts shown", () => {
  const a = rules.habitCheckIns(daily("2026-11-27"), ["2026-11-27"], "2026-11-24", "2026-11-30");
  const b = rules.habitCheckIns(daily("2026-01-01"), window.slice(0, 6), "2026-11-24", "2026-11-30");
  const done = a.done + b.done;
  const possible = a.possible + b.possible;
  assert.deepEqual([done, possible, rules.percentOf(done, possible)], [7, 11, 64]);
});
