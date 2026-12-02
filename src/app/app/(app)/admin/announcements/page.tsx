import { Megaphone } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { Panel } from "@/components/dashboard/panel";
import { AdminBody, AdminHeader, AdminPage } from "@/components/admin/admin-ui";

/** No storage for announcements exists yet, so this page saves nothing and offers no controls that would pretend to. */
export default async function AdminAnnouncementsPage() {
  await requireAdmin();
  return (
    <AdminPage>
      <AdminHeader icon={Megaphone} title="Announcements" description="Messages to everyone who uses AMHIL OS." />
      <AdminBody>
        <Panel id="announcements" title="Not set up yet" className="flex flex-col lg:flex-1">
          <div className="flex flex-col items-start gap-3 sm:flex-row lg:my-auto lg:self-center">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-surface3 text-t3">
              <Megaphone size={20} />
            </span>
            <div className="max-w-[60ch] text-[13.5px] leading-relaxed text-t4">
              <p>
                Announcements need two things AMHIL OS doesn&apos;t have yet: a table that stores them (with who may read and write them), and a place in the
                app where users see them. Until both exist, nothing can be created here, so there are no fields or buttons on this page.
              </p>
              <p className="mt-2">
                To reach users today, use their email addresses from <a href="/app/admin/users" className="font-semibold text-foreground hover:underline">Users</a> (the CSV export includes them).
              </p>
            </div>
          </div>
        </Panel>
      </AdminBody>
    </AdminPage>
  );
}
