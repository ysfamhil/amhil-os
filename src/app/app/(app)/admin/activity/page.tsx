import Link from "next/link";
import clsx from "clsx";
import { ScrollText } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getAccountEvents, getAdminUsers, getSystemStatus } from "@/lib/queries/admin";
import { Badge } from "@/components/ui/badge";
import { AdminBody, AdminHeader, AdminPage, EVENT_LABEL, EVENT_TONE, Unavailable, formatDate, formatDateTime, order } from "@/components/admin/admin-ui";
import styles from "@/components/admin/admin.module.css";

const TYPES = [
  { key: "all", label: "All" },
  { key: "admin_new_registration", label: "Registrations" },
  { key: "account_approved", label: "Approvals" },
  { key: "account_declined", label: "Declines" },
  { key: "account_suspended", label: "Suspensions" },
  { key: "account_restored", label: "Reinstatements" },
] as const;

const LIMIT = 200;

export default async function AdminActivityPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase } = await requireAdmin();
  const params = await searchParams;
  const type = TYPES.find((t) => t.key === params.type)?.key ?? "all";
  const [{ users }, events, status] = await Promise.all([getAdminUsers(supabase), getAccountEvents(supabase, 500), getSystemStatus(supabase)]);
  const byId = new Map(users.map((u) => [u.id, u]));

  // Logged events first. Each profile also records its own registration and latest approval: those fill in
  // what the log has no entry for (before it existed, or an unverified email), marked as profile records.
  const logged = events.available ? events.data : [];
  const loggedKinds = new Set(logged.map((e) => `${e.kind}:${e.user_id}`));
  const rows = [
    ...logged.map((e) => ({
      key: `log-${e.kind}-${e.user_id}-${e.created_at}`,
      kind: e.kind as string,
      userId: e.user_id,
      at: e.created_at,
      source: "Event log",
      email: e.failed ? "Failed" : e.sent ? "Sent" : "Waiting",
    })),
    ...users
      .filter((u) => !loggedKinds.has(`admin_new_registration:${u.id}`))
      .map((u) => ({ key: `reg-${u.id}`, kind: "admin_new_registration", userId: u.id, at: u.createdAt, source: "Profile record", email: null })),
    ...users
      .filter((u) => u.approvedAt && !loggedKinds.has(`account_approved:${u.id}`) && !loggedKinds.has(`account_restored:${u.id}`))
      .map((u) => ({ key: `app-${u.id}`, kind: "account_approved", userId: u.id, at: u.approvedAt!, source: "Profile record", email: null })),
  ]
    .filter((r) => type === "all" || r.kind === type)
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  const shown = rows.slice(0, LIMIT);
  const since = status.available ? status.data.event_log_since : null;

  return (
    <AdminPage>
      <AdminHeader icon={ScrollText} title="Activity logs" description="Registrations and every access decision, newest first." />
      <AdminBody>
        {events.available ? (
          <Unavailable>
            The event log {since ? <>starts on <b className="font-semibold">{formatDate(since)}</b></> : "has no entries yet"}. Declines, suspensions and reinstatements before then were not recorded. Rows marked
            “Profile record” come from the account itself: its registration date and its latest approval.
          </Unavailable>
        ) : (
          <Unavailable>
            Only registrations and approvals can be shown: they come from each account&apos;s profile record. Declines, suspensions and reinstatements are not available here. {events.reason}
          </Unavailable>
        )}

        <nav aria-label="Event type" className="flex flex-wrap gap-1.5">
          {TYPES.map((t) => (
            <Link
              key={t.key}
              href={t.key === "all" ? "/app/admin/activity" : `/app/admin/activity?type=${t.key}`}
              aria-current={type === t.key ? "page" : undefined}
              className={clsx(
                "inline-flex h-8 items-center rounded-full border px-3 text-[12.5px] font-semibold transition-colors",
                type === t.key ? "border-transparent bg-accent text-on-accent" : "border-line3 text-t3 hover:bg-surface2"
              )}
            >
              {t.label}
            </Link>
          ))}
        </nav>

        {/* On desktop the log card runs to the bottom of the screen. */}
        <div className="overflow-hidden rounded-[18px] border border-line bg-surface shadow-card lg:flex-1">
          {shown.length === 0 ? (
            <p className="px-4 py-10 text-center text-[13.5px] text-t5">No events of this type.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[620px] text-left text-[13px]">
                <thead>
                  <tr className="border-b border-line text-[11px] uppercase tracking-[0.07em] text-t5">
                    <th scope="col" className="px-4 py-2.5 font-semibold">When</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Event</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Account</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Email</th>
                    <th scope="col" className="px-3 py-2.5 font-semibold">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((r, i) => {
                    const u = byId.get(r.userId);
                    return (
                      <tr key={r.key} className={`${styles.rise} border-b border-line2 last:border-b-0`} style={order(Math.min(i, 12))}>
                        <td className="whitespace-nowrap px-4 py-2.5 text-t4">{formatDateTime(r.at)}</td>
                        <td className="px-3 py-2.5"><Badge tone={EVENT_TONE[r.kind] ?? "neutral"}>{EVENT_LABEL[r.kind] ?? r.kind}</Badge></td>
                        <td className="px-3 py-2.5">
                          {u ? (
                            <Link href={`/app/admin/users?user=${u.id}`} className="hover:underline">
                              <span className="font-medium">{u.fullName || "No name"}</span> <span className="text-t6">{u.email}</span>
                            </Link>
                          ) : (
                            <span className="text-t6">Deleted account</span>
                          )}
                        </td>
                        <td className={clsx("px-3 py-2.5 text-[12.5px]", r.email === "Failed" ? "text-red" : "text-t5")}>{r.email ?? "—"}</td>
                        <td className="px-3 py-2.5 text-[12.5px] text-t5">{r.source}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          {rows.length > LIMIT && <p className="border-t border-line px-4 py-2.5 text-[12.5px] text-t5">Showing the latest {LIMIT} of {rows.length}.</p>}
        </div>
      </AdminBody>
    </AdminPage>
  );
}
