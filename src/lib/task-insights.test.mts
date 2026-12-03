// Run with: npm test  (Node's built-in runner; no extra dependencies)
import { test } from "node:test";
import assert from "node:assert/strict";

const t = (await import(new URL("./task-insights.ts", import.meta.url).href)) as typeof import("./task-insights");

const today = "2026-12-03"; // Thursday
const task = (id: string, due: string | null, extra: Partial<{ status: string; priority: string; created_at: string }> = {}) => ({
  id, due_date: due, status: "Todo", priority: "Medium", completed_at: null, created_at: "2026-11-01T00:00:00Z", ...extra,
});

test("groups by due date", () => {
  assert.equal(t.groupOf(task("a", "2026-12-01"), today), "Overdue");
  assert.equal(t.groupOf(task("a", today), today), "Today");
  assert.equal(t.groupOf(task("a", "2026-12-04"), today), "Tomorrow");
  assert.equal(t.groupOf(task("a", "2026-12-06"), today), "This week");
  assert.equal(t.groupOf(task("a", "2026-12-07"), today), "Later");
  assert.equal(t.groupOf(task("a", null), today), "No date");
  assert.equal(t.groupOf(task("a", "2026-12-01", { status: "Done" }), today), "Done");
  const groups = t.groupTasks([task("a", null), task("b", "2026-11-20"), task("c", today)], today);
  assert.deepEqual(groups.map((g) => g.group), ["Overdue", "Today", "No date"]);
});

test("due labels and overdue days", () => {
  assert.equal(t.dueLabel(today, today), "Today");
  assert.equal(t.dueLabel("2026-12-04", today), "Tomorrow");
  assert.equal(t.dueLabel("2026-12-02", today), "Yesterday");
  assert.equal(t.dueLabel("2026-12-07", today), "Mon");
  assert.equal(t.dueLabel("2026-11-27", today), "27 Nov");
  assert.equal(t.dueLabel("2027-01-05", today), "5 Jan 2027");
  assert.equal(t.dueLabel(null, today), "");
  assert.equal(t.daysOverdue("2026-11-27", today), 6);
  assert.equal(t.daysOverdue(today, today), 0);
  assert.equal(t.nextWeek(today), "2026-12-07");
});

test("focus list: today first by priority, then overdue oldest first", () => {
  const list = t.focusList([
    task("later", "2026-12-10"),
    task("today-low", today, { priority: "Low" }),
    task("today-urgent", today, { priority: "Urgent" }),
    task("old", "2026-11-20"),
    task("done", "2026-11-01", { status: "Done" }),
    task("nodate", null),
  ], today);
  assert.deepEqual(list.map((x) => x.id), ["today-urgent", "today-low", "old"]);
});

test("weekly done", () => {
  assert.deepEqual(t.weeklyDone(["2026-12-01", "2026-12-03", "2026-11-25", "2026-10-01"], today, 2), [1, 2]);
});

test("upcoming: next 7 days, soonest first, then priority", () => {
  const mk = (id: string, due: string | null, priority = "Medium", status = "Todo") => ({ id, status, priority, due_date: due, completed_at: null, created_at: "2026-11-01T00:00:00Z" });
  const list = [mk("a", "2026-12-05"), mk("b", "2026-12-04", "Low"), mk("c", "2026-12-04", "Urgent"), mk("d", "2026-12-03"), mk("e", "2026-12-10"), mk("f", "2026-12-11"), mk("g", null), mk("h", "2026-12-04", "High", "Done")];
  assert.deepEqual(t.upcoming(list, "2026-12-03").map((x) => x.id), ["c", "b", "a", "e"]);
});
