import { test } from "node:test";
import assert from "node:assert/strict";

const h = await import(new URL("./habit-insights.ts", import.meta.url).href);

const daily = { frequency: "daily", target: 1, startDate: "2026-01-01" };
const thrice = { frequency: "weekly", target: 3, startDate: "2026-01-01" };
const week = h.weekOf("2026-11-30");

test("weekStart and weekOf give Monday to Sunday", () => {
  assert.equal(h.weekStart("2026-12-03"), "2026-11-30");
  assert.equal(h.weekStart("2026-11-30"), "2026-11-30");
  assert.equal(h.weekStart("2026-12-06"), "2026-11-30");
  assert.deepEqual([week[0], week[6]], ["2026-11-30", "2026-12-06"]);
});

test("frequencyLabel", () => {
  assert.equal(h.frequencyLabel(daily), "Every day");
  assert.equal(h.frequencyLabel(thrice), "3× a week");
  assert.equal(h.frequencyLabel({ frequency: "weekly", target: 1 }), "Once a week");
});

test("weekGoal counts only days since the start", () => {
  assert.equal(h.weekGoal(daily, week), 7);
  assert.equal(h.weekGoal(thrice, week), 3);
  assert.equal(h.weekGoal({ ...daily, startDate: "2026-12-03" }, week), 4);
  assert.equal(h.weekGoal({ ...thrice, startDate: "2026-12-05" }, week), 2);
  assert.equal(h.weekGoal({ ...daily, startDate: "2026-12-10" }, week), 0);
});

test("weekDone ignores days before the start", () => {
  const done = new Set(["2026-11-30", "2026-12-01", "2026-12-03"]);
  assert.equal(h.weekDone(daily, (d: string) => done.has(d), week), 3);
  assert.equal(h.weekDone({ ...daily, startDate: "2026-12-01" }, (d: string) => done.has(d), week), 2);
});

test("expectedSoFar spreads a weekly target over the elapsed days", () => {
  assert.equal(h.expectedSoFar(daily, week, "2026-12-03"), 4);
  assert.equal(h.expectedSoFar(thrice, week, "2026-11-30"), 1);
  assert.equal(h.expectedSoFar(thrice, week, "2026-12-03"), 2);
  assert.equal(h.expectedSoFar(thrice, week, "2026-12-06"), 3);
});

test("weekPercent over habits, capped per habit", () => {
  const items = [
    { habit: daily, dates: ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"] },
    { habit: thrice, dates: ["2026-11-30", "2026-12-01", "2026-12-02"] },
  ];
  assert.equal(h.weekPercent(items, "2026-12-03"), 100);
  assert.equal(h.weekPercent([{ habit: daily, dates: ["2026-12-01"] }], "2026-12-03"), 25);
  assert.equal(h.weekPercent([{ habit: { ...daily, startDate: "2027-01-01" }, dates: [] }], "2026-12-03"), null);
  assert.equal(h.weekPercent([{ habit: daily, dates: ["2026-12-04"] }], "2026-12-03"), 0);
});

test("dailyCounts", () => {
  assert.deepEqual(h.dailyCounts(["2026-12-03", "2026-12-03", "2026-12-01", "2026-11-01", "2026-12-05"], "2026-12-03", 3), [1, 0, 2]);
});

test("rangeLabel", () => {
  assert.equal(h.rangeLabel(h.weekOf("2026-12-07")), "7 – 13 Dec 2026");
  assert.equal(h.rangeLabel(week), "30 Nov – 6 Dec 2026");
  assert.equal(h.rangeLabel(h.weekOf("2026-12-28")), "28 Dec 2026 – 3 Jan 2027");
});

test("todayState", () => {
  assert.equal(h.todayState(daily, true, 1), "done");
  assert.equal(h.todayState(daily, false, 6), "todo");
  assert.equal(h.todayState(thrice, false, 3), "met");
  assert.equal(h.todayState(thrice, false, 2), "todo");
});
