import type { SupabaseClient } from "@supabase/supabase-js";
import type { AdminAccountEvent, AdminSystemStatus, AdminWeeklyUsage, Database, Profile } from "@/types/database";
import type { AdminInsight, AdminUser } from "@/lib/admin-metrics";
import { DEFAULT_TIME_ZONE, shiftISODate, startOfWeekISODate, zonedDate } from "@/lib/dates";

/*
 * Every caller must already be an admin (requireAdmin() on the page). Two layers back that up:
 * - profiles: RLS "profiles: admin select all" is what lets an admin see other rows; a non-admin gets only their own.
 * - the admin_* functions (supabase/migrations/20261202000001_admin_insights.sql) refuse unless is_admin().
 * Where those functions are not installed yet, the loaders below return `available: false` and the pages say so,
 * rather than showing invented numbers.
 */

type DB = SupabaseClient<Database>;

export type Loaded<T> = { available: true; data: T } | { available: false; reason: string };

function unavailable(error: { code?: string; message: string }): { available: false; reason: string } {
  // PostgREST answers PGRST202 when the function does not exist in its schema cache.
  return error.code === "PGRST202"
    ? { available: false, reason: "The admin insights migration (20261202000001_admin_insights.sql) is not applied to this database yet." }
    : { available: false, reason: error.message };
}

export async function getAllUsers(supabase: DB): Promise<Profile[]> {
  const { data, error } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Profile[];
}

export async function getInsights(supabase: DB): Promise<Loaded<Map<string, AdminInsight>>> {
  const { data, error } = await supabase.rpc("admin_account_insights");
  if (error) return unavailable(error);
  const map = new Map<string, AdminInsight>();
  for (const r of data ?? []) {
    map.set(r.user_id, {
      emailConfirmedAt: r.email_confirmed_at,
      lastSignInAt: r.last_sign_in_at,
      provider: r.provider,
      counts: {
        tasks: Number(r.tasks),
        notes: Number(r.notes),
        goals: Number(r.goals),
        habits: Number(r.habits),
        timeEntries: Number(r.time_entries),
        crmLeads: Number(r.crm_leads),
        journalEntries: Number(r.journal_entries),
      },
      lastActivityAt: r.last_activity_at,
    });
  }
  return { available: true, data: map };
}

/** Profiles joined with their sign-in and usage figures, newest registration first. Two queries in all. */
export async function getAdminUsers(supabase: DB): Promise<{ users: AdminUser[]; insights: Loaded<Map<string, AdminInsight>> }> {
  const [profiles, insights] = await Promise.all([getAllUsers(supabase), getInsights(supabase)]);
  const users = profiles.map((p) => ({
    id: p.id,
    email: p.email,
    fullName: p.full_name,
    avatarUrl: p.avatar_url,
    role: p.role,
    status: p.status,
    createdAt: p.created_at,
    approvedAt: p.approved_at,
    approvedBy: p.approved_by,
    insight: insights.available ? insights.data.get(p.id) ?? null : null,
  }));
  return { users, insights };
}

export async function getWeeklyUsage(supabase: DB, weeks: number): Promise<Loaded<AdminWeeklyUsage[]>> {
  const { data, error } = await supabase.rpc("admin_weekly_usage", { p_weeks: weeks });
  if (error) return unavailable(error);
  return {
    available: true,
    data: (data ?? []).map((r) => ({ ...r, week_start: String(r.week_start).slice(0, 10), items: Number(r.items), accounts: Number(r.accounts) })),
  };
}

/**
 * The account event log (registrations confirmed, approvals, declines, suspensions, reinstatements).
 * Unavailable, rather than empty, where the database has no event log installed.
 */
export async function getAccountEvents(supabase: DB, limit = 100): Promise<Loaded<AdminAccountEvent[]>> {
  const [events, status] = await Promise.all([supabase.rpc("admin_account_events", { p_limit: limit }), getSystemStatus(supabase)]);
  if (events.error) return unavailable(events.error);
  if (status.available && !status.data.event_log) {
    return { available: false, reason: "This database has no account event log (it comes with the account email queue)." };
  }
  return { available: true, data: events.data ?? [] };
}

export async function getSystemStatus(supabase: DB): Promise<Loaded<AdminSystemStatus>> {
  const { data, error } = await supabase.rpc("admin_system_status");
  if (error) return unavailable(error);
  return { available: true, data: data as AdminSystemStatus };
}

/* Weeks for the Admin charts: Monday starts in the app's time zone. */
export const ADMIN_TIME_ZONE = DEFAULT_TIME_ZONE;

export function weekStarts(weeks: number, now: Date = new Date()): string[] {
  const current = startOfWeekISODate(zonedDate(now, ADMIN_TIME_ZONE));
  return Array.from({ length: weeks }, (_, i) => shiftISODate(current, (i - weeks + 1) * 7));
}

export function weekOf(iso: string): string {
  return startOfWeekISODate(zonedDate(new Date(iso), ADMIN_TIME_ZONE));
}

export interface HealthCheck {
  name: string;
  state: "ok" | "warning" | "error" | "unknown";
  detail: string;
}

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: ADMIN_TIME_ZONE });

async function timed<T>(fn: () => PromiseLike<T>): Promise<{ result: T; ms: number }> {
  const start = performance.now();
  const result = await fn();
  return { result, ms: Math.round(performance.now() - start) };
}

/**
 * Checks that can be made safely from this server, at request time: one small query, one auth call and one
 * read-only status function. Nothing is written, and no external monitoring is involved.
 */
export async function runHealthChecks(
  supabase: DB
): Promise<{ checks: HealthCheck[]; status: Loaded<AdminSystemStatus>; timings: { databaseMs: number | null; authMs: number | null } }> {
  const [db, auth, status] = await Promise.all([
    timed(() => supabase.from("profiles").select("id", { count: "exact", head: true })),
    timed(() => supabase.auth.getUser()),
    getSystemStatus(supabase),
  ]);

  const checks: HealthCheck[] = [
    db.result.error
      ? { name: "Database", state: "error", detail: db.result.error.message }
      : { name: "Database", state: "ok", detail: `Answered in ${db.ms} ms (${db.result.count ?? 0} accounts)` },
    auth.result.error || !auth.result.data.user
      ? { name: "Authentication", state: "error", detail: auth.result.error?.message ?? "No session" }
      : { name: "Authentication", state: "ok", detail: `Session verified in ${auth.ms} ms` },
    status.available
      ? { name: "Admin insights functions", state: "ok", detail: "Installed" }
      : { name: "Admin insights functions", state: "warning", detail: status.reason },
  ];

  if (status.available) {
    const s = status.data;
    checks.push(
      s.event_log
        ? {
            name: "Account email queue",
            state: (s.email_failed ?? 0) > 0 ? "warning" : "ok",
            detail: `${s.email_waiting ?? 0} waiting · ${s.email_failed ?? 0} failed${s.email_last_sent ? ` · last sent ${when(s.email_last_sent)}` : " · none sent yet"}`,
          }
        : { name: "Account email queue", state: "unknown", detail: "Not installed in this database" },
      s.email_dispatch_job
        ? {
            name: "Email dispatch job",
            state: !s.email_dispatch_active ? "warning" : s.email_dispatch_last_status && s.email_dispatch_last_status !== "succeeded" ? "warning" : "ok",
            detail: `${s.email_dispatch_active ? "Scheduled" : "Paused"}${s.email_dispatch_last_status ? ` · last run ${s.email_dispatch_last_status}${s.email_dispatch_last_run ? ` at ${when(s.email_dispatch_last_run)}` : ""}` : " · no runs recorded"}`,
          }
        : { name: "Email dispatch job", state: "unknown", detail: "Not scheduled in this database" }
    );
  }

  // Whether this server has what account emails need; only presence is checked, never the values.
  const emailEnv = ["RESEND_API_KEY", "ACCOUNT_EMAIL_SECRET", "ADMIN_NOTIFY_EMAIL"].filter((k) => !process.env[k]);
  checks.push(
    emailEnv.length === 0
      ? { name: "Email delivery settings", state: "ok", detail: "Present on this server" }
      : { name: "Email delivery settings", state: "warning", detail: `Missing on this server: ${emailEnv.join(", ")}` }
  );

  return {
    checks,
    status,
    timings: { databaseMs: db.result.error ? null : db.ms, authMs: auth.result.error ? null : auth.ms },
  };
}
