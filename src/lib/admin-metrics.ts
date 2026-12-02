/*
 * Pure helpers for the Admin section: no imports, no database, no React (so Node's test runner loads them as
 * they are). Everything is computed from rows the Admin queries return, so every number on the Admin pages can
 * be traced to real records. Calendar work is passed in from src/lib/dates.ts by the caller.
 */

export type AdminStatus = "pending" | "approved" | "suspended";
export type AdminRole = "user" | "admin";

/** Sign-in, verification and usage for one account. Null when the admin functions are not installed. */
export interface AdminInsight {
  emailConfirmedAt: string | null;
  lastSignInAt: string | null;
  provider: string;
  counts: { tasks: number; notes: number; goals: number; habits: number; timeEntries: number; crmLeads: number; journalEntries: number };
  lastActivityAt: string | null;
}

export interface AdminUser {
  id: string;
  email: string | null;
  fullName: string | null;
  avatarUrl: string | null;
  role: AdminRole;
  status: AdminStatus;
  createdAt: string;
  approvedAt: string | null;
  approvedBy: string | null;
  insight: AdminInsight | null;
}

/** "Active" on these pages: signed in, or changed anything in their workspace, in the last 7 days. */
export const ACTIVE_WINDOW_DAYS = 7;

export function isActive(user: AdminUser, now: number = Date.now(), days: number = ACTIVE_WINDOW_DAYS): boolean {
  const since = now - days * 24 * 60 * 60 * 1000;
  const seen = [user.insight?.lastSignInAt, user.insight?.lastActivityAt].filter(Boolean).map((t) => Date.parse(t as string));
  return seen.some((t) => t >= since);
}

export function statusCounts(users: AdminUser[]) {
  const counts = { total: users.length, pending: 0, approved: 0, suspended: 0, admins: 0 };
  for (const u of users) {
    counts[u.status] += 1;
    if (u.role === "admin") counts.admins += 1;
  }
  return counts;
}

/** Accounts created in the last `days` days, counted by instant (not by calendar day). */
export function createdWithin(users: AdminUser[], days: number, now: number = Date.now()) {
  const since = now - days * 24 * 60 * 60 * 1000;
  return users.filter((u) => Date.parse(u.createdAt) >= since).length;
}

export interface WeekBucket {
  /** Monday of the week, "YYYY-MM-DD", in the app's time zone. */
  week: string;
  value: number;
}

/**
 * Registrations in each week. `starts` are week starts ("YYYY-MM-DD", oldest first) and `weekOf` gives the
 * week start of an instant, both in the app's time zone (see weekStarts in src/lib/queries/admin.ts).
 */
export function registrationsByWeek(users: AdminUser[], starts: string[], weekOf: (iso: string) => string): WeekBucket[] {
  const counts = new Map(starts.map((w) => [w, 0]));
  for (const u of users) {
    const week = weekOf(u.createdAt);
    if (counts.has(week)) counts.set(week, (counts.get(week) ?? 0) + 1);
  }
  return starts.map((week) => ({ week, value: counts.get(week) ?? 0 }));
}

/** Total accounts at the end of each week: everyone whose registration week is that week or earlier. */
export function accountsByWeek(users: AdminUser[], starts: string[], weekOf: (iso: string) => string): WeekBucket[] {
  const weeks = users.map((u) => weekOf(u.createdAt));
  return starts.map((week) => ({ week, value: weeks.filter((w) => w <= week).length }));
}

export function initials(name: string | null, email: string | null): string {
  const source = (name ?? "").trim() || (email ?? "").split("@")[0];
  const parts = source.split(/[\s._-]+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[1][0] : source.slice(0, 2);
  return letters.toUpperCase() || "?";
}

export type SortKey = "name" | "registered" | "lastSignIn" | "lastActivity" | "status";

const STATUS_ORDER: Record<AdminStatus, number> = { pending: 0, approved: 1, suspended: 2 };

/** Sorts a copy. Missing dates always go last, whichever the direction. */
export function sortUsers(users: AdminUser[], key: SortKey, direction: "asc" | "desc"): AdminUser[] {
  const sign = direction === "asc" ? 1 : -1;
  const date = (u: AdminUser) =>
    key === "registered" ? u.createdAt : key === "lastSignIn" ? u.insight?.lastSignInAt ?? null : u.insight?.lastActivityAt ?? null;
  return [...users].sort((a, b) => {
    if (key === "name") return sign * (a.fullName || a.email || "").localeCompare(b.fullName || b.email || "");
    if (key === "status") return sign * (STATUS_ORDER[a.status] - STATUS_ORDER[b.status]);
    const da = date(a), db = date(b);
    if (!da && !db) return 0;
    if (!da) return 1;
    if (!db) return -1;
    return sign * (Date.parse(da) - Date.parse(db));
  });
}

export function filterUsers(users: AdminUser[], query: string, status: AdminStatus | "all", role: AdminRole | "all"): AdminUser[] {
  const q = query.trim().toLowerCase();
  return users.filter(
    (u) =>
      (status === "all" || u.status === status) &&
      (role === "all" || u.role === role) &&
      (!q || (u.fullName ?? "").toLowerCase().includes(q) || (u.email ?? "").toLowerCase().includes(q))
  );
}

/** One CSV field: quoted when needed, and never starting with a character a spreadsheet would run as a formula. */
export function csvField(value: string | number | null | undefined): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function usersCsv(users: AdminUser[]): string {
  const header = [
    "id", "name", "email", "role", "status", "email_verified", "registered_at", "approved_at", "last_sign_in_at", "last_activity_at",
    "tasks", "notes", "goals", "habits", "time_entries", "crm_leads", "journal_entries",
  ];
  const rows = users.map((u) => {
    const i = u.insight;
    return [
      u.id, u.fullName, u.email, u.role, u.status, i ? (i.emailConfirmedAt ? "yes" : "no") : "", u.createdAt, u.approvedAt,
      i?.lastSignInAt, i?.lastActivityAt, i?.counts.tasks, i?.counts.notes, i?.counts.goals, i?.counts.habits,
      i?.counts.timeEntries, i?.counts.crmLeads, i?.counts.journalEntries,
    ].map(csvField).join(",");
  });
  return [header.join(","), ...rows].join("\r\n") + "\r\n";
}

/** "just now", "5 min ago", "3 h ago", "4 days ago"; older than 30 days → null (show the date instead). */
export function relativeTime(iso: string | null, now: number = Date.now()): string | null {
  if (!iso) return null;
  const minutes = Math.floor((now - Date.parse(iso)) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days <= 30) return `${days} ${days === 1 ? "day" : "days"} ago`;
  return null;
}

/** The modules the usage figures cover, in display order; keys match the database functions. */
export const MODULES = [
  { key: "tasks", count: "tasks", label: "Tasks" },
  { key: "notes", count: "notes", label: "Notes" },
  { key: "goals", count: "goals", label: "Goals" },
  { key: "habits", count: "habits", label: "Habits" },
  { key: "habit_check_ins", count: null, label: "Habit check-ins" },
  { key: "time_entries", count: "timeEntries", label: "Time entries" },
  { key: "crm_leads", count: "crmLeads", label: "CRM leads" },
  { key: "journal_entries", count: "journalEntries", label: "Journal entries" },
] as const;
