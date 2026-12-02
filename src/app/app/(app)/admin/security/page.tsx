import Link from "next/link";
import { Check, Lock } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getAdminUsers } from "@/lib/queries/admin";
import type { AdminUser } from "@/lib/admin-metrics";
import { Panel } from "@/components/dashboard/panel";
import { AdminBody, AdminHeader, AdminPage, AdminRow, RoleBadge, StatTile, StatusBadge, Unavailable, UserAvatar, When, fillPanel } from "@/components/admin/admin-ui";

const WEEK = 7 * 24 * 60 * 60 * 1000;

/** The rules this app enforces, each with where it is enforced. Facts about the code, not live settings. */
const RULES = [
  ["New accounts start as pending users", "Database trigger on sign-up; nobody can set their own role or status"],
  ["Admin powers need an approved admin signed in with a password", "is_admin() in the database, and every admin action checks it again"],
  ["Admins can't change their own access", "Checked by every approve/suspend action"],
  ["Each workspace is visible only to its owner", "Row-level security on every workspace table"],
  ["Pending and suspended accounts can't reach the app", "Checked on every request, and again in the database"],
  ["Users can't change their own email address", "Blocked in the app and in the database"],
] as const;

function AccountList({ users, empty, detail }: { users: AdminUser[]; empty: string; detail: (u: AdminUser) => React.ReactNode }) {
  if (users.length === 0) return <p className="text-[13.5px] text-t5">{empty}</p>;
  return (
    <ul>
      {users.map((u) => (
        <li key={u.id} className="border-b border-line2 last:border-b-0">
          <Link href={`/app/admin/users?user=${u.id}`} className="-mx-2 flex items-center gap-3 rounded-[10px] px-2 py-2.5 hover:bg-surface2">
            <UserAvatar name={u.fullName} email={u.email} avatarUrl={u.avatarUrl} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13.5px] font-medium">{u.fullName || u.email || "No name"}</span>
              <span className="block truncate text-[12px] text-t6">{detail(u)}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

export default async function AdminSecurityPage() {
  const { supabase } = await requireAdmin();
  const { users, insights } = await getAdminUsers(supabase);

  const admins = users.filter((u) => u.role === "admin");
  const suspended = users.filter((u) => u.status === "suspended");
  const staleCutoff = new Date(new Date().setHours(0, 0, 0, 0)).getTime() - WEEK;
  const stalePending = users.filter((u) => u.status === "pending" && Date.parse(u.createdAt) < staleCutoff);
  const unverified = insights.available ? users.filter((u) => !u.insight?.emailConfirmedAt) : null;
  const neverSignedIn = insights.available ? users.filter((u) => !u.insight?.lastSignInAt) : null;
  const providers = insights.available
    ? Object.entries(users.reduce<Record<string, number>>((acc, u) => ({ ...acc, [u.insight?.provider ?? "unknown"]: (acc[u.insight?.provider ?? "unknown"] ?? 0) + 1 }), {}))
    : null;

  return (
    <AdminPage>
      <AdminHeader icon={Lock} title="Security" description="Who holds admin powers, who is locked out, and the rules that protect accounts." />
      <AdminBody>
        <div className="grid grid-cols-2 gap-2.5 @xl:grid-cols-3 @3xl:gap-4 @5xl:grid-cols-5">
          <StatTile index={0} label="Admins" value={admins.length} note={`${admins.filter((a) => a.status === "approved").length} active`} />
          <StatTile index={1} label="Suspended" value={suspended.length} tone={suspended.length ? "danger" : "neutral"} href="/app/admin/users?status=suspended" />
          <StatTile index={2} label="Pending over a week" value={stalePending.length} tone={stalePending.length ? "warning" : "neutral"} href="/app/admin/users?status=pending" />
          <StatTile index={3} label="Email not verified" value={unverified?.length ?? "—"} tone={unverified?.length ? "warning" : "neutral"} />
          <StatTile index={4} label="Never signed in" value={neverSignedIn?.length ?? "—"} />
        </div>
        {!insights.available && <Unavailable>Verification and sign-in figures need the admin insights migration. {insights.reason}</Unavailable>}

        <AdminRow>
          <Panel className={fillPanel} id="admins" title="Admin accounts" subtitle="Can approve, decline, suspend and reinstate">
            <AccountList
              users={admins}
              empty="No admins."
              detail={(u) => (
                <>
                  {u.email} · {u.status === "approved" ? "active" : u.status} · last sign-in {u.insight ? <When iso={u.insight.lastSignInAt} /> : "unavailable"}
                </>
              )}
            />
          </Panel>
          <Panel className={fillPanel} id="suspended" title="Suspended accounts" subtitle="No access until reinstated">
            <AccountList users={suspended} empty="Nobody is suspended." detail={(u) => <>{u.email} · joined <When iso={u.createdAt} /></>} />
          </Panel>
        </AdminRow>
        <AdminRow>
          <Panel className={fillPanel} id="verification" title="Email verification" subtitle={unverified ? `${users.length - unverified.length} of ${users.length} verified` : "Unavailable"}>
            {unverified ? (
              <AccountList users={unverified} empty="Every account has verified its email." detail={(u) => <>{u.email} · <StatusBadge status={u.status} /> <RoleBadge role={u.role} /></>} />
            ) : (
              <Unavailable>Needs the admin insights migration.</Unavailable>
            )}
          </Panel>
          <Panel className={fillPanel} id="methods" title="Sign-in methods" subtitle="How accounts sign in">
            {providers ? (
              <ul>
                {providers.map(([p, n]) => (
                  <li key={p} className="flex justify-between border-b border-line2 py-2.5 text-[13.5px] last:border-b-0">
                    <span>{p === "email" ? "Email and password" : p}</span>
                    <span className="tabular-nums font-semibold">{n}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Unavailable>Needs the admin insights migration.</Unavailable>
            )}
          </Panel>
        </AdminRow>

        <Panel id="rules" className="lg:flex-1" title="Built-in protections" subtitle="Enforced by the app and the database; not settings that can be switched off here">
          <ul>
            {RULES.map(([rule, where]) => (
              <li key={rule} className="flex items-start gap-3 border-b border-line2 py-2.5 last:border-b-0">
                <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-g12 text-green">
                  <Check size={12} strokeWidth={3} />
                </span>
                <span className="min-w-0">
                  <span className="block text-[13.5px] font-medium">{rule}</span>
                  <span className="block text-[12px] text-t6">{where}</span>
                </span>
              </li>
            ))}
          </ul>
        </Panel>
      </AdminBody>
    </AdminPage>
  );
}
