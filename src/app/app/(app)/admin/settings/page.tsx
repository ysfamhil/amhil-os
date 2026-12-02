import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { Panel } from "@/components/dashboard/panel";
import { AdminBody, AdminHeader, AdminPage, AdminRow, RoleBadge, StatusBadge, Unavailable, fillPanel } from "@/components/admin/admin-ui";

/** What is configured where. Read-only: production configuration is never changed from inside the app. */
const ELSEWHERE = [
  ["Who may sign up, email confirmation, sign-in rate limits", "Supabase → Authentication"],
  ["Account email delivery (sending key, alert address)", "Vercel → Environment variables"],
  ["Email dispatch schedule", "Supabase → Database → Cron"],
  ["Backups of the production database", "Supabase → Database → Backups"],
] as const;

export default async function AdminSettingsPage() {
  const { profile, email } = await requireAdmin();
  return (
    <AdminPage>
      <AdminHeader icon={SlidersHorizontal} title="Admin settings" description="What can be set from here, and where everything else lives." />
      <AdminBody>
        <Unavailable>
          AMHIL OS has no admin preferences of its own yet, so there is nothing to switch on this page. Access rules are built in (see Security), and
          production configuration stays in the Supabase and Vercel dashboards, where it is protected by your sign-in there.
        </Unavailable>

        <AdminRow fill>
          <Panel className={fillPanel} id="me" title="Your admin account">
            <dl>
              <div className="flex justify-between gap-4 border-b border-line2 py-2.5 text-[13px]">
                <dt className="text-t5">Email</dt>
                <dd className="font-medium [overflow-wrap:anywhere]">{email}</dd>
              </div>
              <div className="flex justify-between gap-4 border-b border-line2 py-2.5 text-[13px]">
                <dt className="text-t5">Role</dt>
                <dd>{profile && <RoleBadge role={profile.role} />}</dd>
              </div>
              <div className="flex justify-between gap-4 py-2.5 text-[13px]">
                <dt className="text-t5">Status</dt>
                <dd>{profile && <StatusBadge status={profile.status} />}</dd>
              </div>
            </dl>
            <p className="mt-auto flex flex-wrap gap-x-4 gap-y-1 pt-3 text-[12.5px]">
              <Link href="/app/settings" className="font-semibold hover:underline">Profile settings</Link>
              <Link href="/app/settings/data" className="font-semibold hover:underline">Data &amp; Backup</Link>
            </p>
          </Panel>

          <Panel className={fillPanel} id="elsewhere" title="Configured outside the app" subtitle="Change these in the service's own dashboard">
            <ul>
              {ELSEWHERE.map(([what, where]) => (
                <li key={what} className="flex items-start justify-between gap-4 border-b border-line2 py-2.5 text-[13px] last:border-b-0">
                  <span className="min-w-0">{what}</span>
                  <span className="max-w-[45%] text-right text-[12.5px] text-t5">{where}</span>
                </li>
              ))}
            </ul>
          </Panel>
        </AdminRow>
      </AdminBody>
    </AdminPage>
  );
}
