import { Users } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getAccountEvents, getAdminUsers } from "@/lib/queries/admin";
import { AdminBody, AdminHeader, AdminPage } from "@/components/admin/admin-ui";
import { AdminUsers } from "@/components/admin/admin-users";
import type { AdminStatus } from "@/lib/admin-metrics";

const STATUSES: AdminStatus[] = ["pending", "approved", "suspended"];

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const { supabase, userId } = await requireAdmin();
  const params = await searchParams;
  const [{ users, insights }, events] = await Promise.all([getAdminUsers(supabase), getAccountEvents(supabase, 500)]);

  const status = typeof params.status === "string" && (STATUSES as string[]).includes(params.status) ? (params.status as AdminStatus) : "all";
  const selected = typeof params.user === "string" && users.some((u) => u.id === params.user) ? params.user : null;

  return (
    <AdminPage>
      <AdminHeader icon={Users} title="Users" description="Every account, its access and how it is used. Click an account for details." />
      <AdminBody>
        <AdminUsers
          users={users}
          events={events.available ? events.data : []}
          eventLog={events.available}
          insightsNote={insights.available ? null : insights.reason}
          currentUserId={userId}
          initialStatus={status}
          initialUserId={selected}
        />
      </AdminBody>
    </AdminPage>
  );
}
