/*
 * Finance insights: the figures behind the Finance pages (comparisons, pace, forecast, streaks, records,
 * tag guesses). Pure functions over plain rows and "YYYY-MM-DD" dates, with no imports, so the pages and
 * Node's test runner share them. "Earned" always means Paid income, as everywhere else in Finance.
 */

export type IncomeStatusName = "Expected" | "Invoiced" | "Paid" | "Cancelled";

export interface IncomeLite {
  id: string;
  amount: number;
  date: string;
  status: IncomeStatusName;
  source: string | null;
  client_id: string | null;
  description: string | null;
}

export interface ExpenseLite {
  id: string;
  amount: number;
  date: string;
  category: string | null;
  description: string | null;
}

export interface Range {
  start: string;
  end: string;
}

/* ---------- Calendar arithmetic on ISO dates (UTC, so no time-zone drift) ---------- */

const DAY = 86_400_000;
const toTime = (iso: string) => Date.parse(`${iso}T00:00:00Z`);
const fromTime = (t: number) => new Date(t).toISOString().slice(0, 10);

export function addDays(iso: string, days: number): string {
  return fromTime(toTime(iso) + days * DAY);
}

/** Whole days from a to b (b − a). */
export function daysBetween(a: string, b: string): number {
  return Math.round((toTime(b) - toTime(a)) / DAY);
}

export const monthOf = (iso: string) => iso.slice(0, 7);

export function daysInMonth(month: string): number {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}

export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + n, 1));
  return d.toISOString().slice(0, 7);
}

const lastDayOf = (month: string) => `${month}-${String(daysInMonth(month)).padStart(2, "0")}`;
const inRange = (iso: string, r: Range) => iso >= r.start && iso <= r.end;
const min = (a: string, b: string) => (a < b ? a : b);

/** Monday of the week that holds iso. */
export function weekStart(iso: string): string {
  const weekday = new Date(toTime(iso)).getUTCDay(); // 0 = Sunday
  return addDays(iso, -((weekday + 6) % 7));
}

/* ---------- Totals and comparisons ---------- */

export const earnedIn = (income: IncomeLite[], r: Range) =>
  income.reduce((t, i) => (i.status === "Paid" && inRange(i.date, r) ? t + i.amount : t), 0);

export const spentIn = (expenses: ExpenseLite[], r: Range) =>
  expenses.reduce((t, e) => (inRange(e.date, r) ? t + e.amount : t), 0);

/**
 * The period to compare against. Whole months compare with the same number of months before; any other
 * range with the same number of days just before it. A range that runs past today is compared "to date":
 * both sides stop after the same number of elapsed days, so the 2nd of a month never looks like a collapse.
 */
export function comparisonRanges(r: Range, today: string): { current: Range; previous: Range } {
  const end = min(r.end, today);
  const current = { start: r.start, end: end < r.start ? r.start : end };
  const wholeMonths = r.start.endsWith("-01") && r.end === lastDayOf(monthOf(r.end));
  let previous: Range;
  if (wholeMonths) {
    const span = (Number(r.end.slice(0, 4)) - Number(r.start.slice(0, 4))) * 12 + Number(r.end.slice(5, 7)) - Number(r.start.slice(5, 7)) + 1;
    const startMonth = addMonths(monthOf(r.start), -span);
    previous = { start: `${startMonth}-01`, end: lastDayOf(addMonths(monthOf(r.end), -span)) };
  } else {
    const length = daysBetween(r.start, r.end) + 1;
    previous = { start: addDays(r.start, -length), end: addDays(r.start, -1) };
  }
  const elapsed = daysBetween(current.start, current.end);
  return { current, previous: { start: previous.start, end: min(previous.end, addDays(previous.start, elapsed)) } };
}

/** Relative change, or null when there is nothing to compare with. */
export function change(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return (current - previous) / Math.abs(previous);
}

/** Share of earnings kept, or null with no earnings. */
export function savingsRate(earned: number, spent: number): number | null {
  return earned > 0 ? (earned - spent) / earned : null;
}

/* ---------- Monthly series ---------- */

export interface MonthPoint {
  month: string;
  earned: number;
  spent: number;
  net: number;
}

/** The `count` months ending with `lastMonth`, oldest first. */
export function monthlySeries(income: IncomeLite[], expenses: ExpenseLite[], lastMonth: string, count: number): MonthPoint[] {
  const months = Array.from({ length: count }, (_, i) => addMonths(lastMonth, i - count + 1));
  const index = new Map(months.map((m, i) => [m, i]));
  const earned = months.map(() => 0);
  const spent = months.map(() => 0);
  for (const i of income) {
    const k = index.get(monthOf(i.date));
    if (k !== undefined && i.status === "Paid") earned[k] += i.amount;
  }
  for (const e of expenses) {
    const k = index.get(monthOf(e.date));
    if (k !== undefined) spent[k] += e.amount;
  }
  return months.map((month, i) => ({ month, earned: earned[i], spent: spent[i], net: earned[i] - spent[i] }));
}

/**
 * What a usual month costs: the average spending of the last three complete months that had any.
 * Null without history, so nothing is guessed from nothing.
 */
export function typicalMonthlySpend(expenses: ExpenseLite[], currentMonth: string): number | null {
  const past = monthlySeries([], expenses, addMonths(currentMonth, -1), 3).filter((m) => m.spent > 0);
  if (past.length === 0) return null;
  return past.reduce((t, m) => t + m.spent, 0) / past.length;
}

/* ---------- Where the money goes ---------- */

export const UNTAGGED = "Untagged";

export function spendByTag(expenses: ExpenseLite[], r: Range): { tag: string; total: number; count: number }[] {
  const map = new Map<string, { total: number; count: number }>();
  for (const e of expenses) {
    if (!inRange(e.date, r)) continue;
    const tag = e.category || UNTAGGED;
    const row = map.get(tag) ?? { total: 0, count: 0 };
    row.total += e.amount;
    row.count += 1;
    map.set(tag, row);
  }
  return [...map.entries()].map(([tag, v]) => ({ tag, ...v })).sort((a, b) => b.total - a.total || a.tag.localeCompare(b.tag));
}

/** Income grouped by a key (client or source), biggest first. Paid only. */
export function earnedBy(income: IncomeLite[], r: Range, key: (i: IncomeLite) => string): { key: string; total: number; count: number }[] {
  const map = new Map<string, { total: number; count: number }>();
  for (const i of income) {
    if (i.status !== "Paid" || !inRange(i.date, r)) continue;
    const k = key(i);
    const row = map.get(k) ?? { total: 0, count: 0 };
    row.total += i.amount;
    row.count += 1;
    map.set(k, row);
  }
  return [...map.entries()].map(([k, v]) => ({ key: k, ...v })).sort((a, b) => b.total - a.total);
}

/** Spending per day of a month: index 0 is the 1st. */
export function dailySpend(expenses: ExpenseLite[], month: string): number[] {
  const days = Array.from({ length: daysInMonth(month) }, () => 0);
  for (const e of expenses) if (monthOf(e.date) === month) days[Number(e.date.slice(8, 10)) - 1] += e.amount;
  return days;
}

/** Days from the 1st of the month up to `upTo` (inclusive) with no spending at all. */
export function noSpendDays(expenses: ExpenseLite[], month: string, upTo: string): number {
  const last = monthOf(upTo) === month ? Number(upTo.slice(8, 10)) : monthOf(upTo) > month ? daysInMonth(month) : 0;
  return dailySpend(expenses, month).slice(0, last).filter((v) => v === 0).length;
}

/* ---------- Pace, safe to spend, forecast ---------- */

export function monthProgress(today: string): { day: number; days: number } {
  return { day: Number(today.slice(8, 10)), days: daysInMonth(monthOf(today)) };
}

export interface Forecast {
  incoming: number;
  incomingCount: number;
  outgoing: number | null;
  net: number | null;
}

/** The next `days` days: unpaid income due by then (overdue included) against a usual month's spending pace. */
export function forecast(income: IncomeLite[], typicalMonthly: number | null, today: string, days = 30): Forecast {
  const until = addDays(today, days);
  const due = income.filter((i) => (i.status === "Expected" || i.status === "Invoiced") && i.date <= until);
  const incoming = due.reduce((t, i) => t + i.amount, 0);
  const outgoing = typicalMonthly === null ? null : (typicalMonthly * days) / 30.44;
  return { incoming, incomingCount: due.length, outgoing, net: outgoing === null ? null : incoming - outgoing };
}

/** Income not paid yet, oldest first; `waiting` is days since its date (negative: still ahead). */
export function unpaid(income: IncomeLite[], today: string): (IncomeLite & { waiting: number })[] {
  return income
    .filter((i) => i.status === "Expected" || i.status === "Invoiced")
    .map((i) => ({ ...i, waiting: daysBetween(i.date, today) }))
    .sort((a, b) => b.waiting - a.waiting);
}

/* ---------- Streaks and records ---------- */

/** Days in a row, ending today or yesterday, with at least one entry dated on them. */
export function loggingStreak(dates: string[], today: string): { days: number; today: boolean } {
  const set = new Set(dates);
  const loggedToday = set.has(today);
  let day = loggedToday ? today : addDays(today, -1);
  let days = 0;
  while (set.has(day)) {
    days += 1;
    day = addDays(day, -1);
  }
  return { days, today: loggedToday };
}

export interface Records {
  bestMonth: { month: string; earned: number } | null;
  /** The last complete month was the cheapest of the six complete months before it. */
  lowestSpend: { month: string; spent: number } | null;
  bestNoSpendRun: number;
}

export function records(income: IncomeLite[], expenses: ExpenseLite[], today: string): Records {
  const byMonth = new Map<string, number>();
  for (const i of income) if (i.status === "Paid") byMonth.set(monthOf(i.date), (byMonth.get(monthOf(i.date)) ?? 0) + i.amount);
  let bestMonth: Records["bestMonth"] = null;
  for (const [month, earned] of byMonth) if (earned > 0 && (!bestMonth || earned > bestMonth.earned)) bestMonth = { month, earned };

  const lastComplete = addMonths(monthOf(today), -1);
  const window = monthlySeries([], expenses, lastComplete, 7);
  const latest = window[window.length - 1];
  const before = window.slice(0, -1).filter((m) => m.spent > 0);
  const lowestSpend = latest.spent > 0 && before.length >= 2 && before.every((m) => latest.spent < m.spent) ? { month: latest.month, spent: latest.spent } : null;

  // Longest run of no-spend days this month so far.
  const month = monthOf(today);
  let run = 0;
  let bestNoSpendRun = 0;
  for (const v of dailySpend(expenses, month).slice(0, Number(today.slice(8, 10)))) {
    run = v === 0 ? run + 1 : 0;
    bestNoSpendRun = Math.max(bestNoSpendRun, run);
  }
  return { bestMonth, lowestSpend, bestNoSpendRun };
}

/* ---------- Monthly recap ---------- */

export interface Recap {
  month: string;
  earned: number;
  spent: number;
  saved: number;
  entries: number;
  topTag: { tag: string; total: number; share: number } | null;
  biggest: ExpenseLite | null;
  tip: string;
}

export function monthRecap(income: IncomeLite[], expenses: ExpenseLite[], month: string): Recap | null {
  const r = { start: `${month}-01`, end: lastDayOf(month) };
  const monthExpenses = expenses.filter((e) => inRange(e.date, r));
  const monthIncome = income.filter((i) => inRange(i.date, r) && i.status !== "Cancelled");
  if (monthExpenses.length === 0 && monthIncome.length === 0) return null;
  const earned = earnedIn(income, r);
  const spent = spentIn(expenses, r);
  const tags = spendByTag(expenses, r);
  const topTag = tags[0] && spent > 0 ? { tag: tags[0].tag, total: tags[0].total, share: tags[0].total / spent } : null;
  const biggest = monthExpenses.reduce<ExpenseLite | null>((b, e) => (!b || e.amount > b.amount ? e : b), null);
  const saved = earned - spent;
  let tip: string;
  if (saved < 0) tip = "You spent more than you earned. Check the biggest tags first.";
  else if (topTag && topTag.share >= 0.4 && topTag.tag !== UNTAGGED) tip = `${topTag.tag} took ${Math.round(topTag.share * 100)}% of your spending. Worth a look.`;
  else if (earned > 0 && saved > 0) tip = `You kept ${Math.round((saved / earned) * 100)}% of what you earned. Move some into a fund?`;
  else tip = "Log every expense this month for a clearer picture.";
  return { month, earned, spent, saved, entries: monthExpenses.length + monthIncome.length, topTag, biggest, tip };
}

/* ---------- Quick add ---------- */

/** "120 cafe", "cafe 120", "+500 client X" (a leading + means income). Null when there is no amount. */
export function parseQuickEntry(text: string): { amount: number; description: string; income: boolean } | null {
  const trimmed = text.trim();
  const match = trimmed.match(/(^|\s)(\+?)(\d+(?:[.,]\d{1,2})?)(?=\s|$)/);
  if (!match) return null;
  const amount = Number(match[3].replace(",", "."));
  if (!(amount > 0)) return null;
  const description = (trimmed.slice(0, match.index) + " " + trimmed.slice((match.index ?? 0) + match[0].length)).replace(/\s+/g, " ").trim();
  return { amount, description, income: match[2] === "+" };
}

const words = (s: string | null) => (s ?? "").toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length >= 3);

/** The tag most often used before for a similar description; never "Other" or empty. */
export function guessTag(description: string, history: ExpenseLite[]): string | null {
  const target = description.trim().toLowerCase();
  const wanted = new Set(words(description));
  if (!target) return null;
  const score = new Map<string, number>();
  for (const e of history) {
    if (!e.category || e.category === "Other") continue;
    const desc = (e.description ?? "").trim().toLowerCase();
    let s = desc === target ? 3 : 0;
    for (const w of words(e.description)) if (wanted.has(w)) s += 1;
    if (s > 0) score.set(e.category, (score.get(e.category) ?? 0) + s);
  }
  let best: string | null = null;
  for (const [tag, s] of score) if (best === null || s > (score.get(best) ?? 0)) best = tag;
  return best;
}

/** Entries with this tag dated in the same Monday-to-Sunday week as `today`. */
export function sameTagThisWeek(expenses: ExpenseLite[], tag: string | null, today: string): number {
  const start = weekStart(today);
  return expenses.filter((e) => (e.category || UNTAGGED) === (tag || UNTAGGED) && e.date >= start && e.date <= addDays(start, 6)).length;
}

/* ---------- Funds ---------- */

export const MILESTONES = [25, 50, 75, 100] as const;

export function milestonesReached(balance: number, target: number): number[] {
  if (target <= 0) return [];
  return MILESTONES.filter((m) => (balance / target) * 100 >= m);
}

/**
 * Months to the target at the recent pace: net saved over the last 90 days, per month. Null when the
 * goal is met, or nothing was saved lately.
 */
export function monthsToTarget(transactions: { amount: number; date: string }[], balance: number, target: number, today: string): number | null {
  if (balance >= target) return null;
  const since = addDays(today, -90);
  const net = transactions.reduce((t, x) => (x.date > since && x.date <= today ? t + x.amount : t), 0);
  const perMonth = net / 3;
  if (perMonth <= 0) return null;
  return Math.ceil((target - balance) / perMonth);
}

/** Running balance after each day with a transaction, oldest first. */
export function balanceSeries(transactions: { amount: number; date: string }[]): { date: string; balance: number }[] {
  const byDay = new Map<string, number>();
  for (const t of transactions) byDay.set(t.date, (byDay.get(t.date) ?? 0) + t.amount);
  let balance = 0;
  return [...byDay.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, amount]) => ({ date, balance: (balance += amount) }));
}

/* ---------- Regular costs ---------- */

/**
 * Costs that come back: the same description in at least 3 of the last 4 months (this one included).
 * A planning hint, found from the data alone.
 */
export function regularCosts(expenses: ExpenseLite[], today: string): { description: string; average: number; months: number; tag: string | null }[] {
  const from = addMonths(monthOf(today), -3);
  const groups = new Map<string, { label: string; months: Set<string>; total: number; count: number; tag: string | null }>();
  for (const e of expenses) {
    const key = (e.description ?? "").trim().toLowerCase();
    if (!key || monthOf(e.date) < from || e.date > today) continue;
    const g = groups.get(key) ?? { label: (e.description ?? "").trim(), months: new Set<string>(), total: 0, count: 0, tag: e.category };
    g.months.add(monthOf(e.date));
    g.total += e.amount;
    g.count += 1;
    groups.set(key, g);
  }
  return [...groups.values()]
    .filter((g) => g.months.size >= 3)
    .map((g) => ({ description: g.label, average: g.total / g.count, months: g.months.size, tag: g.tag }))
    .sort((a, b) => b.average - a.average);
}
