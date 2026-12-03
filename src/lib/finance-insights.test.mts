// Run with: npm test  (Node's built-in runner; no extra dependencies)
import { test } from "node:test";
import assert from "node:assert/strict";

const f = (await import(new URL("./finance-insights.ts", import.meta.url).href)) as typeof import("./finance-insights");

type I = import("./finance-insights").IncomeLite;
type E = import("./finance-insights").ExpenseLite;
let n = 0;
const inc = (amount: number, date: string, status: I["status"] = "Paid", extra: Partial<I> = {}): I => ({ id: `i${n++}`, amount, date, status, source: null, client_id: null, description: null, ...extra });
const exp = (amount: number, date: string, category: string | null = "Other", description: string | null = null): E => ({ id: `e${n++}`, amount, date, category, description });

test("date helpers", () => {
  assert.equal(f.addDays("2026-02-28", 1), "2026-03-01");
  assert.equal(f.daysBetween("2026-11-30", "2026-12-02"), 2);
  assert.equal(f.daysInMonth("2028-02"), 29);
  assert.equal(f.addMonths("2026-01", -2), "2025-11");
  assert.equal(f.weekStart("2026-12-02"), "2026-11-30"); // a Wednesday → Monday
});

test("this month compares to the same days of last month", () => {
  const { current, previous } = f.comparisonRanges({ start: "2026-12-01", end: "2026-12-31" }, "2026-12-02");
  assert.deepEqual(current, { start: "2026-12-01", end: "2026-12-02" });
  assert.deepEqual(previous, { start: "2026-11-01", end: "2026-11-02" });
});

test("a past whole month compares to the month before it, a custom range to the days before it", () => {
  assert.deepEqual(f.comparisonRanges({ start: "2026-10-01", end: "2026-10-31" }, "2026-12-02").previous, { start: "2026-09-01", end: "2026-09-30" });
  assert.deepEqual(f.comparisonRanges({ start: "2026-11-10", end: "2026-11-19" }, "2026-12-02").previous, { start: "2026-10-31", end: "2026-11-09" });
});

test("change and savings rate", () => {
  assert.equal(f.change(120, 100), 0.2);
  assert.equal(f.change(5, 0), null);
  assert.equal(f.savingsRate(400, 100), 0.75);
  assert.equal(f.savingsRate(0, 100), null);
});

test("only Paid income counts as earned", () => {
  const income = [inc(100, "2026-12-01"), inc(50, "2026-12-01", "Invoiced"), inc(70, "2026-12-01", "Cancelled")];
  assert.equal(f.earnedIn(income, { start: "2026-12-01", end: "2026-12-31" }), 100);
});

test("monthly series and typical month", () => {
  const expenses = [exp(300, "2026-09-03"), exp(100, "2026-10-04"), exp(200, "2026-11-05"), exp(999, "2026-12-01")];
  const series = f.monthlySeries([inc(500, "2026-11-01")], expenses, "2026-12", 3);
  assert.deepEqual(series.map((m) => m.month), ["2026-10", "2026-11", "2026-12"]);
  assert.deepEqual(series[1], { month: "2026-11", earned: 500, spent: 200, net: 300 });
  assert.equal(f.typicalMonthlySpend(expenses, "2026-12"), 200);
  assert.equal(f.typicalMonthlySpend([exp(5, "2026-12-01")], "2026-12"), null);
});

test("spending by tag, sorted, with untagged grouped", () => {
  const rows = f.spendByTag([exp(10, "2026-12-01", "Software"), exp(30, "2026-12-01", null), exp(5, "2026-12-02", "Software")], { start: "2026-12-01", end: "2026-12-31" });
  assert.deepEqual(rows, [
    { tag: "Untagged", total: 30, count: 1 },
    { tag: "Software", total: 15, count: 2 },
  ]);
});

test("no-spend days count only up to today", () => {
  const expenses = [exp(10, "2026-12-01"), exp(10, "2026-12-03")];
  assert.equal(f.noSpendDays(expenses, "2026-12", "2026-12-04"), 2);
  assert.equal(f.noSpendDays(expenses, "2026-11", "2026-12-04"), 30);
});

test("forecast and unpaid list", () => {
  const income = [inc(1000, "2026-11-20", "Invoiced"), inc(400, "2026-12-20", "Expected"), inc(900, "2027-03-01", "Expected"), inc(50, "2026-12-01")];
  const fc = f.forecast(income, 3044, "2026-12-02");
  assert.equal(fc.incoming, 1400);
  assert.equal(fc.incomingCount, 2);
  assert.equal(Math.round(fc.outgoing ?? 0), 3000);
  assert.equal(f.forecast(income, null, "2026-12-02").net, null);
  const list = f.unpaid(income, "2026-12-02");
  assert.deepEqual(list.map((i) => i.waiting), [12, -18, -89]);
});

test("logging streak ends today or yesterday", () => {
  assert.deepEqual(f.loggingStreak(["2026-12-02", "2026-12-01", "2026-11-30", "2026-11-28"], "2026-12-02"), { days: 3, today: true });
  assert.deepEqual(f.loggingStreak(["2026-12-01", "2026-11-30"], "2026-12-02"), { days: 2, today: false });
  assert.deepEqual(f.loggingStreak(["2026-11-29"], "2026-12-02"), { days: 0, today: false });
});

test("records", () => {
  const income = [inc(100, "2026-05-02"), inc(900, "2026-08-02"), inc(200, "2026-11-02")];
  const expenses = [exp(500, "2026-06-01"), exp(400, "2026-08-01"), exp(450, "2026-09-01"), exp(100, "2026-11-01"), exp(5, "2026-12-03")];
  const r = f.records(income, expenses, "2026-12-05");
  assert.deepEqual(r.bestMonth, { month: "2026-08", earned: 900 });
  assert.deepEqual(r.lowestSpend, { month: "2026-11", spent: 100 });
  assert.equal(r.bestNoSpendRun, 2); // 1st–2nd, then 4th–5th
});

test("month recap", () => {
  const recap = f.monthRecap([inc(1000, "2026-11-03")], [exp(600, "2026-11-04", "Software", "Figma"), exp(100, "2026-11-05", "Personal")], "2026-11");
  assert.ok(recap);
  assert.equal(recap.saved, 300);
  assert.equal(recap.topTag?.tag, "Software");
  assert.equal(recap.biggest?.description, "Figma");
  assert.match(recap.tip, /Software took 86%/);
  assert.equal(f.monthRecap([], [], "2026-11"), null);
});

test("quick entry parsing", () => {
  assert.deepEqual(f.parseQuickEntry("120 cafe"), { amount: 120, description: "cafe", income: false });
  assert.deepEqual(f.parseQuickEntry("taxi to work 35,5"), { amount: 35.5, description: "taxi to work", income: false });
  assert.deepEqual(f.parseQuickEntry("+500 client Acme"), { amount: 500, description: "client Acme", income: true });
  assert.equal(f.parseQuickEntry("cafe"), null);
  assert.equal(f.parseQuickEntry("0 cafe"), null);
});

test("tag guess learns from history, never suggests Other", () => {
  const history = [exp(12, "2026-11-01", "Personal", "cafe latte"), exp(12, "2026-11-02", "Personal", "Cafe"), exp(9, "2026-11-03", "Other", "cafe"), exp(240, "2026-11-04", "Software", "claude")];
  assert.equal(f.guessTag("cafe", history), "Personal");
  assert.equal(f.guessTag("Claude", history), "Software");
  assert.equal(f.guessTag("groceries", history), null);
  assert.equal(f.sameTagThisWeek([exp(1, "2026-11-30", "Personal"), exp(1, "2026-12-06", "Personal"), exp(1, "2026-12-07", "Personal")], "Personal", "2026-12-02"), 2);
});

test("fund milestones, pace and balance history", () => {
  assert.deepEqual(f.milestonesReached(1500, 5000), [25]);
  assert.deepEqual(f.milestonesReached(5000, 5000), [25, 50, 75, 100]);
  const tx = [{ amount: 900, date: "2026-10-01" }, { amount: 600, date: "2026-11-15" }, { amount: -300, date: "2026-11-20" }];
  assert.equal(f.monthsToTarget(tx, 1200, 5000, "2026-12-02"), 10); // 1200 saved / 3 months = 400 a month
  assert.equal(f.monthsToTarget(tx, 5000, 5000, "2026-12-02"), null);
  assert.deepEqual(f.balanceSeries(tx).map((p) => p.balance), [900, 1500, 1200]);
});

test("regular costs need 3 of the last 4 months", () => {
  const expenses = [exp(240, "2026-09-02", "Software", "Claude"), exp(240, "2026-10-02", "Software", "claude "), exp(260, "2026-11-02", "Software", "Claude"), exp(80, "2026-11-03", null, "taxi"), exp(80, "2026-08-03", null, "taxi"), exp(9, "2026-12-01", null, "taxi")];
  assert.deepEqual(f.regularCosts(expenses, "2026-12-02"), [{ description: "Claude", average: 740 / 3, months: 3, tag: "Software" }]);
});
