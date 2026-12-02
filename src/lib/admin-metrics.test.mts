// Run with: npm test  (Node's built-in runner; no extra dependencies)
import { test } from "node:test";
import assert from "node:assert/strict";

// Non-literal specifier: Node needs the explicit ".ts" extension, which tsc rejects on a static import.
const m = (await import(new URL("./admin-metrics.ts", import.meta.url).href)) as typeof import("./admin-metrics");
type U = import("./admin-metrics").AdminUser;

const NOW = Date.parse("2026-12-02T12:00:00Z");
const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();
const user = (over: Partial<U> & { id: string }): U => ({
  email: `${over.id}@example.test`, fullName: null, avatarUrl: null, role: "user", status: "approved",
  createdAt: daysAgo(10), approvedAt: null, approvedBy: null, insight: null, ...over,
});
const insight = (over: Partial<NonNullable<U["insight"]>> = {}) => ({
  emailConfirmedAt: daysAgo(10), lastSignInAt: null, provider: "email", lastActivityAt: null,
  counts: { tasks: 0, notes: 0, goals: 0, habits: 0, timeEntries: 0, crmLeads: 0, journalEntries: 0 }, ...over,
});

test("active means a sign-in or a workspace change inside the window, and nothing without insights", () => {
  assert.equal(m.isActive(user({ id: "a", insight: insight({ lastSignInAt: daysAgo(6.9) }) }), NOW), true);
  assert.equal(m.isActive(user({ id: "b", insight: insight({ lastActivityAt: daysAgo(1) }) }), NOW), true);
  assert.equal(m.isActive(user({ id: "c", insight: insight({ lastSignInAt: daysAgo(7.1), lastActivityAt: daysAgo(20) }) }), NOW), false);
  assert.equal(m.isActive(user({ id: "d" }), NOW), false);
  assert.equal(m.isActive(user({ id: "e", insight: insight({ lastSignInAt: daysAgo(20) }) }), NOW, 30), true);
});

test("status counts and recent registrations", () => {
  const users = [user({ id: "a", status: "pending", createdAt: daysAgo(2) }), user({ id: "b", role: "admin" }), user({ id: "c", status: "suspended" })];
  assert.deepEqual(m.statusCounts(users), { total: 3, pending: 1, approved: 1, suspended: 1, admins: 1 });
  assert.equal(m.createdWithin(users, 7, NOW), 1);
});

test("weekly registrations and running totals use the week the caller gives each date", () => {
  const weekOf = (iso: string) => iso.slice(0, 7); // stand-in: one bucket per month
  const users = [user({ id: "a", createdAt: "2026-10-03T00:00:00Z" }), user({ id: "b", createdAt: "2026-11-20T00:00:00Z" }), user({ id: "c", createdAt: "2026-11-21T00:00:00Z" })];
  assert.deepEqual(m.registrationsByWeek(users, ["2026-10", "2026-11", "2026-12"], weekOf).map((b) => b.value), [1, 2, 0]);
  assert.deepEqual(m.accountsByWeek(users, ["2026-10", "2026-11", "2026-12"], weekOf).map((b) => b.value), [1, 3, 3]);
});

test("search, filters and sorting", () => {
  const users = [
    user({ id: "a", fullName: "Omar Idrissi", status: "pending", createdAt: daysAgo(1) }),
    user({ id: "b", fullName: "Lina Haddad", role: "admin", createdAt: daysAgo(5), insight: insight({ lastSignInAt: daysAgo(2) }) }),
    user({ id: "c", fullName: null, email: "zed@example.test", status: "suspended", createdAt: daysAgo(3) }),
  ];
  assert.deepEqual(m.filterUsers(users, "lina", "all", "all").map((u) => u.id), ["b"]);
  assert.deepEqual(m.filterUsers(users, "ZED@", "all", "all").map((u) => u.id), ["c"]);
  assert.deepEqual(m.filterUsers(users, "", "pending", "all").map((u) => u.id), ["a"]);
  assert.deepEqual(m.filterUsers(users, "", "all", "admin").map((u) => u.id), ["b"]);
  assert.deepEqual(m.sortUsers(users, "registered", "desc").map((u) => u.id), ["a", "c", "b"]);
  assert.deepEqual(m.sortUsers(users, "status", "asc").map((u) => u.id), ["a", "b", "c"]);
  // Missing dates go last in both directions.
  assert.equal(m.sortUsers(users, "lastSignIn", "asc")[0].id, "b");
  assert.equal(m.sortUsers(users, "lastSignIn", "desc")[0].id, "b");
});

test("CSV export quotes fields and defuses spreadsheet formulas", () => {
  assert.equal(m.csvField('a "b", c'), '"a ""b"", c"');
  assert.equal(m.csvField("=HYPERLINK(1)"), "'=HYPERLINK(1)");
  assert.equal(m.csvField("-1"), "'-1");
  assert.equal(m.csvField(null), "");
  const csv = m.usersCsv([user({ id: "a", fullName: "=cmd" })]);
  assert.ok(csv.startsWith("id,name,email,role,status,email_verified"));
  assert.ok(csv.includes(",'=cmd,"));
  assert.ok(!/content|password|token/i.test(csv.split("\r\n")[0]));
});

test("initials and relative times", () => {
  assert.equal(m.initials("Omar Idrissi", null), "OI");
  assert.equal(m.initials(null, "sara.benali@example.test"), "SB");
  assert.equal(m.initials(null, null), "?");
  assert.equal(m.relativeTime(new Date(NOW - 30_000).toISOString(), NOW), "just now");
  assert.equal(m.relativeTime(daysAgo(3), NOW), "3 days ago");
  assert.equal(m.relativeTime(daysAgo(45), NOW), null);
});
