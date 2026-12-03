// Run with: npm test  (Node's built-in runner; no extra dependencies)
import { test } from "node:test";
import assert from "node:assert/strict";

const g = (await import(new URL("./goal-insights.ts", import.meta.url).href)) as typeof import("./goal-insights");

const today = "2026-12-03";
const goal = (extra: Partial<{ status: string; progress: number; start_date: string | null; target_date: string | null; created_at: string }>) => ({
  status: "In Progress", progress: 50, start_date: "2026-01-01", target_date: "2027-01-01", created_at: "2025-12-01T10:00:00Z", ...extra,
});

test("elapsed and pace", () => {
  assert.equal(g.elapsed(goal({ target_date: null }), today), null);
  assert.equal(g.elapsed(goal({ start_date: "2026-12-01", target_date: "2026-12-05" }), today), 0.5);
  assert.deepEqual(g.pace(goal({ progress: 92 }), today), { pace: "On track", expected: 92 });
  assert.equal(g.pace(goal({ progress: 50 }), today).pace, "Behind");
  assert.equal(g.pace(goal({ start_date: null, created_at: "2026-11-27T00:00:00Z", target_date: "2026-12-31", progress: 71 }), today).pace, "Ahead");
  assert.equal(g.pace(goal({ target_date: "2026-11-30" }), today).pace, "Overdue");
  assert.equal(g.pace(goal({ status: "Completed" }), today).pace, "Done");
  assert.equal(g.pace(goal({ target_date: null }), today).pace, "No target");
});

test("time left and dates", () => {
  assert.equal(g.timeLeft(today, today), "Due today");
  assert.equal(g.timeLeft("2026-12-04", today), "1 day left");
  assert.equal(g.timeLeft("2026-12-31", today), "4 weeks left");
  assert.equal(g.timeLeft("2027-04-16", today), "4 months left");
  assert.equal(g.timeLeft("2026-12-01", today), "2 days late");
  assert.equal(g.timeLeft(null, today), "No target date");
  assert.equal(g.longDate("2027-04-16"), "16 Apr 2027");
  assert.equal(g.clampProgress(104.4), 100);
});

test("needsAttention: behind and overdue active goals, overdue first", () => {
  const mk = (title: string, progress: number, target: string | null, status = "In Progress") => ({ title, status, progress, start_date: "2026-01-01", target_date: target, created_at: "2026-01-01T00:00:00Z" });
  const list = [
    mk("ahead", 90, "2026-12-31"),
    mk("behind-late", 10, "2027-03-01"),
    mk("behind-soon", 10, "2026-12-31"),
    mk("overdue", 50, "2026-11-01"),
    mk("done-overdue", 50, "2026-11-01", "Completed"),
    mk("no-target", 0, null),
  ];
  assert.deepEqual(g.needsAttention(list, "2026-12-03").map((x) => x.title), ["overdue", "behind-soon", "behind-late"]);
});
