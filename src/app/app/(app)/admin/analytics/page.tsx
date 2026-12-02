import { BarChart3 } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getAdminUsers, getWeeklyUsage, weekOf, weekStarts } from "@/lib/queries/admin";
import { ACTIVE_WINDOW_DAYS, MODULES, accountsByWeek, isActive } from "@/lib/admin-metrics";
import { Panel } from "@/components/dashboard/panel";
import { AdminBody, AdminHeader, AdminPage, AdminRow, CountUp, StatTile, Unavailable, WeekBars, fillPanel, order } from "@/components/admin/admin-ui";
import styles from "@/components/admin/admin.module.css";

const WEEKS = 12;

export default async function AdminAnalyticsPage() {
  const { supabase } = await requireAdmin();
  const [{ users, insights }, usage] = await Promise.all([getAdminUsers(supabase), getWeeklyUsage(supabase, WEEKS)]);

  const starts = weekStarts(WEEKS);
  const growth = accountsByWeek(users, starts, weekOf);
  const active7 = insights.available ? users.filter((u) => isActive(u)).length : null;
  const active30 = insights.available ? users.filter((u) => isActive(u, undefined, 30)).length : null;
  const everUsed = insights.available ? users.filter((u) => u.insight?.lastActivityAt).length : null;

  const weeklyActive = usage.available
    ? starts.map((week) => ({ week, value: usage.data.find((r) => r.module === "any" && r.week_start === week)?.accounts ?? 0 }))
    : null;

  const modules = MODULES.map((m) => {
    const recent = usage.available ? usage.data.filter((r) => r.module === m.key).reduce((n, r) => n + r.items, 0) : null;
    const total = insights.available && m.count ? users.reduce((n, u) => n + (u.insight?.counts[m.count] ?? 0), 0) : null;
    const accounts = insights.available && m.count ? users.filter((u) => (u.insight?.counts[m.count] ?? 0) > 0).length : null;
    return { ...m, recent, total, accounts };
  });

  const topRecent = Math.max(1, ...modules.map((m) => m.recent ?? 0));

  return (
    <AdminPage>
      <AdminHeader icon={BarChart3} title="Analytics" description="Growth and use of AMHIL OS, from what accounts have actually created." />
      <AdminBody>
        <div className="grid grid-cols-2 gap-2.5 @xl:grid-cols-4 @3xl:gap-4">
          <StatTile index={0} label="Accounts" value={users.length} note={`${growth.at(-1)!.value - growth[0].value} added in ${WEEKS} weeks`} />
          <StatTile index={1} live={active7 !== null} label={`Active, ${ACTIVE_WINDOW_DAYS} days`} value={active7 ?? "—"} help={`Signed in, or changed anything in their workspace, in the last ${ACTIVE_WINDOW_DAYS} days`} />
          <StatTile index={2} label="Active, 30 days" value={active30 ?? "—"} help="Signed in, or changed anything in their workspace, in the last 30 days" />
          <StatTile index={3} label="Ever used the app" value={everUsed ?? "—"} note="Created at least one item" />
        </div>
        {!insights.available && <Unavailable>Activity and usage figures need the admin insights migration. {insights.reason}</Unavailable>}

        <AdminRow fill>
          <Panel className={fillPanel} id="growth" title="Accounts" subtitle={`Total accounts at the end of each week, last ${WEEKS} weeks`}>
            <WeekBars data={growth} label="Total accounts per week" unit="accounts" />
          </Panel>
          <Panel className={fillPanel} id="weekly-active" title="Accounts creating something" subtitle="Accounts that added any item that week (tasks, notes, check-ins…)">
            {weeklyActive ? <WeekBars data={weeklyActive} label="Accounts that created something per week" unit="accounts" /> : <Unavailable>{usage.available ? "" : usage.reason}</Unavailable>}
          </Panel>
        </AdminRow>

        <Panel id="modules" title="Module usage" subtitle={`Items across all accounts. Counts only, no content. Weeks start on Monday.`}>
          <div className="-mx-1 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-[13px]">
              <thead>
                <tr className="border-b border-line text-[11px] uppercase tracking-[0.07em] text-t5">
                  <th scope="col" className="px-1 py-2 font-semibold">Module</th>
                  <th scope="col" className="px-1 py-2 text-right font-semibold">All time</th>
                  <th scope="col" className="px-1 py-2 text-right font-semibold">Accounts using it</th>
                  <th scope="col" className="px-1 py-2 text-right font-semibold">Created, last {WEEKS} weeks</th>
                </tr>
              </thead>
              <tbody>
                {modules.map((m, i) => (
                  <tr key={m.key} className="border-b border-line2 last:border-b-0">
                    <td className="px-1 py-2.5">
                      <span className="block font-medium">{m.label}</span>
                      {m.recent !== null && (
                        <span aria-hidden="true" className="mt-1.5 block h-1.5 max-w-[260px] overflow-hidden rounded-full bg-track">
                          <span className={`${styles.fill} block h-full rounded-full`} style={{ ...order(i), width: `${(m.recent / topRecent) * 100}%`, backgroundColor: "var(--accent-solid)" }} />
                        </span>
                      )}
                    </td>
                    <td className="px-1 py-2.5 text-right">{m.total === null ? "—" : <CountUp value={m.total} />}</td>
                    <td className="px-1 py-2.5 text-right">{m.accounts === null ? "—" : <CountUp value={m.accounts} />}</td>
                    <td className="px-1 py-2.5 text-right font-semibold">{m.recent === null ? "—" : <CountUp value={m.recent} />}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-[12px] text-t6">Habit check-ins are counted per week only. Deleted items are not counted.</p>
        </Panel>
      </AdminBody>
    </AdminPage>
  );
}
