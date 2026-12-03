import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getGoals } from "@/lib/queries/goals";
import { todayISODate } from "@/lib/dates";
import { GoalsBoard } from "@/components/goals/goals-board";

export default async function GoalsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/app/login");
  }

  const [goals, openTasksRes] = await Promise.all([
    getGoals(supabase, user.id),
    supabase
      .from("tasks")
      .select("goal_id,title,due_date")
      .eq("user_id", user.id)
      .not("goal_id", "is", null)
      .in("status", ["Backlog", "Todo", "In Progress", "Waiting"])
      .order("due_date", { ascending: true, nullsFirst: false }),
  ]);

  // The first open task (earliest due) for each goal.
  const nextTasks: Record<string, string> = {};
  for (const t of (openTasksRes.data ?? []) as { goal_id: string; title: string }[]) nextTasks[t.goal_id] ??= t.title;

  return <GoalsBoard goals={goals} today={todayISODate()} nextTasks={nextTasks} />;
}
