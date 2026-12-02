import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, ShieldCheck } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getAccountEvents, getAdminUsers, weekOf, weekStarts } from "@/lib/queries/admin";
import { ACTIVE_WINDOW_DAYS, createdWithin, isActive, registrationsByWeek, statusCounts } from "@/lib/admin-metrics";
import { Panel, outlineButton } from "@/components/dashboard/panel";
import { Badge } from "@/components/ui/badge";
import {
  AdminBody, AdminHeader, AdminPage, AdminRow, CountUp, EVENT_LABEL, EVENT_TONE, ShareBar, StatTile, StatusBadge, Unavailable, UserAvatar,
  WeekBars, When, fillPanel,
} from "@/components/admin/admin-ui";

const WEEKS = 12;

export default async function AdminOverviewPage() {
  const { supabase } = await requireAdmin();
  const [{ users, insights }, events] = await Promise.all([getAdminUsers(supabase), getAccountEvents(supabase, 50)]);

  const counts = statusCounts(users);
  const newThisWeek = createdWithin(users, 7);
  const active = insights.available ? users.filter((u) => isActive(u)).length : null;
  const growth = registrationsByWeek(users, weekStarts(WEEKS), weekOf);
  const byId = new Map(users.map((u) => [u.id, u]));
  const recent = users.slice(0, 6);

  // Administrative actions: the event log where it exists; otherwise the approval stamp each profile keeps.
  const adminEvents = events.available
    ? events.data.filter((e) => e.kind !== "admin_new_registration").slice(0, 8).map((e) => ({ key: `${e.kind}-${e.user_id}-${e.created_at}`, kind: e.kind, userId: e.user_id, at: e.created_at }))
    : users
        .filter((u) => u.approvedAt && u.approvedBy)
        .sort((a, b) => Date.parse(b.approvedAt!) - Date.parse(a.approvedAt!))
        .slice(0, 8)
        .map((u) => ({ key: `approved-${u.id}`, kind: "account_approved", userId: u.id, at: u.approvedAt! }));

  const segments = [
    { key: "approved", label: "Approved", value: counts.approved, color: "var(--green)" },
    { key: "pending", label: "Pending", value: counts.pending, color: "var(--amber)" },
    { key: "suspended", label: "Suspended", value: counts.suspended, color: "var(--red)" },
  ];
  const verified = insights.available ? users.filter((u) => u.insight?.emailConfirmedAt).length : null;

  return (
    <AdminPage>
      <AdminHeader
        icon={ShieldCheck}
        title="Admin"
        description="Who has access to AMHIL OS, and what needs your attention."
        actions={
          counts.pending > 0 && (
            <Link href="/app/admin/users?status=pending" className={clsx(outlineButton, "min-h-9")}>
              Review {counts.pending} pending <ArrowRight size={14} />
            </Link>
          )
        }
      />
      <AdminBody>
        <div className="grid grid-cols-2 gap-2.5 @xl:grid-cols-3 @3xl:gap-4 @6xl:grid-cols-6">
          <StatTile index={0} label="Total users" value={counts.total} note={`${counts.admins} admin${counts.admins === 1 ? "" : "s"}`} href="/app/admin/users" />
          <StatTile index={1} label="New this week" value={newThisWeek} note="Registered in the last 7 days" help="Accounts created in the last 7 days" />
          <StatTile
            index={2}
            live={active !== null}
            label="Active"
            value={active ?? "—"}
            note={active === null ? "Needs the admin insights migration" : `In the last ${ACTIVE_WINDOW_DAYS} days`}
            help={`Signed in, or changed anything in their workspace, in the last ${ACTIVE_WINDOW_DAYS} days`}
          />
          <StatTile index={3} label="Pending approval" value={counts.pending} tone={counts.pending ? "warning" : "neutral"} note={counts.pending ? "Waiting for you" : "Nothing waiting"} href="/app/admin/users?status=pending" />
          <StatTile index={4} label="Approved" value={counts.approved} note="Can use AMHIL OS" href="/app/admin/users?status=approved" />
          <StatTile index={5} label="Suspended" value={counts.suspended} tone={counts.suspended ? "danger" : "neutral"} note="No access" href="/app/admin/users?status=suspended" />
        </div>

        <AdminRow columns="@4xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]" fill>
          <Panel className={fillPanel} id="growth" title="Registrations" subtitle={`New accounts per week, last ${WEEKS} weeks · ${growth.reduce((a, b) => a + b.value, 0)} in all`}>
            <WeekBars data={growth} label="New accounts per week" unit="accounts" />
          </Panel>

          <Panel className={fillPanel} id="distribution" title="Account status" subtitle={`${counts.total} accounts`}>
            <ShareBar parts={segments.map((s) => ({ key: s.key, value: s.value, color: s.color }))} label={segments.map((s) => `${s.label} ${s.value}`).join(", ")} />
            <ul className="mt-4 flex flex-col">
              {segments.map((s) => (
                <li key={s.key} className="flex items-center justify-between gap-3 border-b border-line2 py-2.5 text-[13.5px] last:border-b-0">
                  <Link href={`/app/admin/users?status=${s.key}`} className="flex items-center gap-2 hover:underline">
                    <span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: s.color }} />
                    {s.label}
                  </Link>
                  <span className="tabular-nums text-t4">
                    <b className="font-semibold text-foreground"><CountUp value={s.value} /></b> · <CountUp value={counts.total ? Math.round((s.value / counts.total) * 100) : 0} suffix="%" />
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-auto pt-3 text-[12.5px] text-t5">
              {verified === null ? "Email verification needs the admin insights migration." : `${verified} of ${counts.total} verified their email.`}
            </p>
          </Panel>
        </AdminRow>

        <AdminRow>
          <Panel className={fillPanel} id="recent" title="Recent registrations" subtitle="Newest accounts first" actions={<Link href="/app/admin/users" className="inline-flex min-h-8 items-center rounded-[10px] px-2 text-[12.5px] font-semibold text-t5 hover:bg-surface2 hover:text-foreground">All users</Link>}>
            {recent.length === 0 ? (
              <p className="text-[13.5px] text-t5">No accounts yet.</p>
            ) : (
              <ul>
                {recent.map((u) => (
                  <li key={u.id} className="border-b border-line2 last:border-b-0">
                    <Link href={`/app/admin/users?user=${u.id}`} className="-mx-2 flex items-center gap-3 rounded-[10px] px-2 py-2.5 hover:bg-surface2">
                      <UserAvatar name={u.fullName} email={u.email} avatarUrl={u.avatarUrl} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13.5px] font-medium">{u.fullName || u.email || "No name"}</span>
                        <span className="block truncate text-[12px] text-t6">
                          {u.email} · <When iso={u.createdAt} />
                        </span>
                      </span>
                      <StatusBadge status={u.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel
            className={fillPanel}
            id="admin-activity"
            title="Recent administrative activity"
            subtitle={events.available ? "Approvals, declines, suspensions and reinstatements" : "Approvals, from each account's approval record"}
            actions={<Link href="/app/admin/activity" className="inline-flex min-h-8 items-center rounded-[10px] px-2 text-[12.5px] font-semibold text-t5 hover:bg-surface2 hover:text-foreground">Activity log</Link>}
          >
            {!events.available && (
              <div className="mb-3">
                <Unavailable>Showing approvals from each account&apos;s record; declines and suspensions are not available here. {events.reason}</Unavailable>
              </div>
            )}
            {adminEvents.length === 0 ? (
              <p className="text-[13.5px] text-t5">No administrative actions recorded yet.</p>
            ) : (
              <ul>
                {adminEvents.map((e) => {
                  const u = byId.get(e.userId);
                  return (
                    <li key={e.key} className="flex items-center justify-between gap-3 border-b border-line2 py-2.5 last:border-b-0">
                      <span className="min-w-0">
                        <Link href={`/app/admin/users?user=${e.userId}`} className="block truncate text-[13.5px] font-medium hover:underline">
                          {u?.fullName || u?.email || "Deleted account"}
                        </Link>
                        <span className="block text-[12px] text-t6">
                          <When iso={e.at} />
                        </span>
                      </span>
                      <Badge tone={EVENT_TONE[e.kind] ?? "neutral"}>{EVENT_LABEL[e.kind] ?? e.kind}</Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Panel>
        </AdminRow>
      </AdminBody>
    </AdminPage>
  );
}
