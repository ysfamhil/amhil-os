import Link from "next/link";
import { redirect } from "next/navigation";
import { DatabaseBackup, Lock, Settings } from "lucide-react";
import { getSessionProfile } from "@/lib/auth";
import { Panel, outlineButton } from "@/components/dashboard/panel";
import { AdminBody, AdminHeader, AdminPage, AdminRow, RoleBadge, StatusBadge, When, fillPanel, formatDate } from "@/components/admin/admin-ui";
import { ProfileForm } from "@/components/settings/profile-form";
import { AppearancePicker } from "@/components/settings/appearance-picker";
import { ChangePasswordForm } from "@/components/settings/change-password-form";
import { SessionCard } from "@/components/settings/session-card";
import { CopyText } from "@/components/settings/copy-text";

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line2 py-2.5 text-[13.5px] last:border-b-0">
      <dt className="shrink-0 text-t5">{label}</dt>
      <dd className="min-w-0 text-right font-medium [overflow-wrap:anywhere]">{children}</dd>
    </div>
  );
}

/** Settings: Profile, Account, Appearance, Security and Session, from the signed-in account's own records. */
export default async function SettingsPage() {
  const session = await getSessionProfile();
  if (!session) redirect("/app/login");
  const { user, profile } = session;
  const provider = typeof user.app_metadata?.provider === "string" ? user.app_metadata.provider : "email";

  return (
    <AdminPage>
      <AdminHeader
        icon={Settings}
        title="Settings"
        description="Your profile, account, look and sign-in."
        actions={
          <Link href="/app/settings/data" className={`${outlineButton} min-h-9`}>
            <DatabaseBackup size={15} /> Data &amp; Backup
          </Link>
        }
      />
      <AdminBody>
        <AdminRow>
          <Panel className={fillPanel} id="profile" title="Profile" subtitle="How you appear across AMHIL OS">
            <ProfileForm fullName={profile?.full_name ?? null} avatarUrl={profile?.avatar_url ?? null} email={user.email ?? null} />
          </Panel>

          <Panel className={fillPanel} id="account" title="Account" subtitle="From your sign-in record">
            <dl>
              <Row label="Email">
                <span className="block">{user.email ?? "—"}</span>
                <span className="mt-0.5 inline-flex items-center gap-1 text-[11.5px] font-normal text-t6">
                  <Lock size={11} aria-hidden="true" /> Can&apos;t be changed here
                </span>
              </Row>
              <Row label="Member since">{formatDate(user.created_at)}</Row>
              <Row label="Role">{profile ? <RoleBadge role={profile.role} /> : "—"}</Row>
              <Row label="Status">{profile ? <StatusBadge status={profile.status} /> : "—"}</Row>
              <Row label="Last sign-in"><When iso={user.last_sign_in_at ?? null} /></Row>
              <Row label="Sign-in method">{provider === "email" ? "Email and password" : provider.charAt(0).toUpperCase() + provider.slice(1)}</Row>
              <Row label="User ID"><CopyText value={user.id} label="user ID" /></Row>
            </dl>
            <p className="mt-auto pt-3 text-[12px] text-t6">Email changes are switched off for security. Ask the owner if your address needs to change.</p>
          </Panel>
        </AdminRow>

        <Panel id="appearance" title="Appearance" subtitle="Saved in this browser. System follows your device's light or dark setting.">
          <AppearancePicker />
        </Panel>

        <AdminRow fill>
          <Panel className={fillPanel} id="security" title="Security" subtitle="Change your password. You'll need the current one.">
            <ChangePasswordForm />
          </Panel>
          <Panel className={fillPanel} id="session" title="Session" subtitle="Where you're signed in">
            <SessionCard />
          </Panel>
        </AdminRow>
      </AdminBody>
    </AdminPage>
  );
}
