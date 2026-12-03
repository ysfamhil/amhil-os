import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  getDistinctTags,
  getSubtaskProgressMap,
  getTaskTimeLoggedMap,
  getTasks,
  getTaskTabCounts,
  type TaskTab,
} from "@/lib/queries/tasks";
import { getGoals } from "@/lib/queries/goals";
import { TaskBoard } from "@/components/tasks/task-board";
import { addDaysISODate, todayISODate } from "@/lib/dates";
import type { TaskPriority } from "@/types/database";

const VALID_TABS: TaskTab[] = ["today", "upcoming", "overdue", "completed", "all"];

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/app/login");
  }

  const sp = await searchParams;
  const tabParam = typeof sp.tab === "string" ? sp.tab : "all";
  const tab: TaskTab = VALID_TABS.includes(tabParam as TaskTab) ? (tabParam as TaskTab) : "all";
  const priorities = typeof sp.priority === "string" ? (sp.priority.split(",") as TaskPriority[]) : undefined;
  const tags = typeof sp.tag === "string" ? sp.tag.split(",") : undefined;

  const [tasks, counts, allTags, goals, allTasks] = await Promise.all([
    getTasks(supabase, user.id, {
      tab,
      q: typeof sp.q === "string" ? sp.q : undefined,
      priorities,
      tags,
      sort: typeof sp.sort === "string" ? (sp.sort as "due_date" | "created_at" | "priority") : undefined,
    }),
    getTaskTabCounts(supabase, user.id),
    getDistinctTags(supabase, user.id),
    getGoals(supabase, user.id),
    getTasks(supabase, user.id, { tab: "all" }),
  ]);
  // The local date each task was finished on, for "done this week".
  const doneDates = allTasks.filter((t) => t.status === "Done" && t.completed_at).map((t) => addDaysISODate(0, t.completed_at!));

  const [subtaskProgress, timeLogged] = await Promise.all([
    getSubtaskProgressMap(
      supabase,
      user.id,
      tasks.map((t) => t.id)
    ),
    getTaskTimeLoggedMap(
      supabase,
      user.id,
      tasks.map((t) => t.id)
    ),
  ]);

  const goalSuggestions = goals
    .filter((g) => g.linkedTasks === 0 && (g.status === "In Progress" || g.status === "Not Started"))
    .slice(0, 3)
    .map((g) => ({ id: g.id, title: g.title, category: g.category }));

  return (
    <TaskBoard
      tasks={tasks}
      allTasks={allTasks}
      doneDates={doneDates}
      today={todayISODate()}
      counts={counts}
      subtaskProgress={subtaskProgress}
      timeLogged={timeLogged}
      tags={allTags}
      goalSuggestions={goalSuggestions}
    />
  );
}
