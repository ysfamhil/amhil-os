import { AppShell } from "@/components/shell/app-shell";
import { createClient } from "@/lib/supabase/server";
import { getNotifications, getUnreadNotificationCount } from "@/lib/queries/notifications";
import { isActiveAdmin } from "@/lib/auth";
import { getTaskCounts } from "@/lib/queries/tasks";
import { taskSummary } from "@/lib/dashboard-rules";
import { DEFAULT_TIME_ZONE } from "@/lib/dates";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const [notifications, unreadCount, profileRes, taskCounts] = user
    ? await Promise.all([
        getNotifications(supabase, user.id),
        getUnreadNotificationCount(supabase, user.id),
        supabase.from("profiles").select("full_name,avatar_url,role,status").eq("id", user.id).maybeSingle(),
        // Counts only, for the sidebar's progress card: done today of (due now + done today).
        getTaskCounts(supabase, user.id, DEFAULT_TIME_ZONE),
      ])
    : [[], 0, { data: null }, { open: 0, overdue: 0, dueToday: 0, doneToday: 0 }];
  const tasks = taskSummary(taskCounts);

  return (
    <AppShell
      fullName={profileRes.data?.full_name ?? null}
      email={user?.email ?? null}
      avatarUrl={profileRes.data?.avatar_url ?? null}
      notifications={notifications}
      unreadCount={unreadCount}
      isAdmin={isActiveAdmin(profileRes.data)}
      today={{ done: tasks.doneToday, total: tasks.dayTotal, overdue: tasks.overdue, dueToday: tasks.dueToday }}
    >
      {children}
    </AppShell>
  );
}
