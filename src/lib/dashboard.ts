import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_TIME_ZONE, addDaysISODate, endOfMonthISODate, startOfMonthISODate, todayISODate, tomorrowISODate, zonedDayStartInstant } from "@/lib/dates";
import { habitCheckIns, lastDays, percentOf, shiftDate, streakSummary, taskSummary } from "@/lib/dashboard-rules";
import { getHabits } from "@/lib/queries/habits";
import { getGoals } from "@/lib/queries/goals";
import { getTimeStats } from "@/lib/queries/time-entries";
import { getFinanceOverview, getMonthlyFinanceTrend } from "@/lib/queries/finance";
import { resolveDateRange } from "@/lib/date-ranges";
import { getEmergencyFundSummary } from "@/lib/queries/emergency-fund";
import { getSubtaskProgressMap, getTaskCounts } from "@/lib/queries/tasks";
import type { Database, Task, TaskStatus } from "@/types/database";

const OPEN_TASK_STATUSES: TaskStatus[] = ["Backlog", "Todo", "In Progress", "Waiting"];
const DEADLINE_HORIZON_DAYS = 14;

function sumMinutes(rows: { duration_minutes?: number | null }[]) {
  return rows.reduce((total, row) => total + (row.duration_minutes ?? 0), 0);
}

type TaskRow = Pick<Task, "id" | "title" | "status" | "priority" | "due_date" | "category" | "position">;

/**
 * Everything the Today screen shows. All dates are calendar dates in `timeZone` (default Africa/Casablanca);
 * pass a user's own zone here once profiles store one.
 */
export async function getDashboardData(supabase: SupabaseClient<Database>, userId: string, timeZone = DEFAULT_TIME_ZONE) {
  const today = todayISODate(timeZone);
  const dayStart = (iso: string) => zonedDayStartInstant(iso, timeZone);
  // "Last 7 days" = today and the six days before; compared with the 7 days before that.
  const windowDates = lastDays(today, 7);
  const windowStart = windowDates[0];
  const previousStart = shiftDate(windowStart, -7);
  const monthStart = startOfMonthISODate(today);
  const monthEnd = endOfMonthISODate(today);
  const deadlineHorizon = addDaysISODate(DEADLINE_HORIZON_DAYS, today);

  const [
    openTasksRes,
    overdueTasksRes,
    prioritiesRes,
    taskCounts,
    tasksDoneWindowRes,
    tasksDonePreviousRes,
    timeEntriesRes,
    habits,
    goals,
    timeStats,
    financeWindow,
    financeThisMonth,
    financeAllTime,
    financeTrend,
    recentTimeEntriesRes,
    recentIncomeRes,
    recentExpensesRes,
    recentNotesRes,
    emergencyFund,
  ] = await Promise.all([
    supabase
      .from("tasks")
      .select("id,title,status,priority,due_date,category,position")
      .eq("user_id", userId)
      .in("status", OPEN_TASK_STATUSES)
      .order("position", { ascending: true })
      .limit(50),
    supabase
      .from("tasks")
      .select("id,title,status,priority,due_date,category,position")
      .eq("user_id", userId)
      .lt("due_date", today)
      .in("status", OPEN_TASK_STATUSES)
      .order("due_date", { ascending: true }),
    supabase
      .from("tasks")
      .select("id,title,status,priority,due_date,category,position")
      .eq("user_id", userId)
      .in("status", OPEN_TASK_STATUSES)
      .in("priority", ["High", "Urgent"])
      .order("due_date", { ascending: true, nullsFirst: false })
      .limit(5),
    getTaskCounts(supabase, userId, timeZone),
    // Tasks marked Done in each window, by local-midnight boundaries.
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "Done")
      .gte("completed_at", dayStart(windowStart))
      .lt("completed_at", dayStart(tomorrowISODate(timeZone))),
    supabase
      .from("tasks")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("status", "Done")
      .gte("completed_at", dayStart(previousStart))
      .lt("completed_at", dayStart(windowStart)),
    // Time entries by their own date, for both windows.
    supabase
      .from("time_entries")
      .select("date,duration_minutes")
      .eq("user_id", userId)
      .gte("date", previousStart)
      .lte("date", today),
    getHabits(supabase, userId, { activeOnly: true, weekDates: windowDates, timeZone }),
    getGoals(supabase, userId),
    getTimeStats(supabase, userId, timeZone),
    getFinanceOverview(supabase, userId, { start: windowStart, end: today }),
    getFinanceOverview(supabase, userId, { start: monthStart, end: monthEnd }),
    getFinanceOverview(supabase, userId, resolveDateRange("all_time")),
    getMonthlyFinanceTrend(supabase, userId, 6, timeZone),
    supabase
      .from("time_entries")
      .select("id,date,duration_minutes,category,description,start_time,end_time,tasks(title)")
      .eq("user_id", userId)
      .order("date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(5),
    supabase
      .from("income")
      .select("id,amount,date,source,status")
      .eq("user_id", userId)
      .order("date", { ascending: false })
      .limit(4),
    supabase
      .from("expenses")
      .select("id,amount,date,category,description")
      .eq("user_id", userId)
      .order("date", { ascending: false })
      .limit(4),
    supabase
      .from("notes")
      .select("id,title,content,tags,created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(5),
    getEmergencyFundSummary(supabase, userId),
  ]);

  const activeGoals = goals.filter((g) => g.status === "In Progress" || g.status === "Not Started");
  const goalsNearingDeadline = activeGoals
    .filter((g) => g.target_date && g.target_date <= deadlineHorizon && g.target_date >= today)
    .sort((a, b) => (a.target_date! < b.target_date! ? -1 : 1));
  const activeGoalsSorted = [...activeGoals].sort((a, b) => a.position - b.position);

  const openTasks = (openTasksRes.data ?? []) as TaskRow[];
  const subtaskProgress = await getSubtaskProgressMap(supabase, userId, openTasks.map((t) => t.id));

  const enrichTask = (task: TaskRow) => ({
    ...task,
    subtasks: subtaskProgress[task.id] ?? null,
  });

  const timeEntries = (timeEntriesRes.data ?? []) as { date: string; duration_minutes: number }[];
  const windowEntries = timeEntries.filter((e) => e.date >= windowStart);
  const minutesByDay = windowDates.map((date) => sumMinutes(windowEntries.filter((e) => e.date === date)));
  const windowMinutes = sumMinutes(windowEntries);
  const previousMinutes = sumMinutes(timeEntries.filter((e) => e.date < windowStart));

  // Habit check-ins in the window, per habit from the day it was created and by its schedule (see habitCheckIns).
  const habitWindow = habits.map((h) =>
    habitCheckIns({ frequency: h.frequency, target: h.target, startDate: h.startDate }, windowDates.filter((d) => h.weekCompletions[d]), windowStart, today)
  );
  const habitCompletions = habitWindow.reduce((total, w) => total + w.done, 0);
  const habitPossible = habitWindow.reduce((total, w) => total + w.possible, 0);

  const tasksDone = tasksDoneWindowRes.count ?? 0;
  const latestEntry = (recentTimeEntriesRes.data ?? [])[0] as { date: string } | undefined;

  type RecentTimeEntry = {
    id: string;
    date: string;
    duration_minutes: number;
    category: string | null;
    description: string | null;
    start_time: string | null;
    end_time: string | null;
    tasks: { title: string } | null;
  };
  const recentTimeEntries = ((recentTimeEntriesRes.data ?? []) as unknown as RecentTimeEntry[]).map((entry) => ({
    id: entry.id,
    date: entry.date,
    durationMinutes: entry.duration_minutes,
    category: entry.category,
    label: entry.tasks?.title ?? entry.description ?? entry.category ?? "Time logged",
    startTime: entry.start_time,
    endTime: entry.end_time,
  }));

  type RecentTransaction = {
    id: string;
    date: string;
    amount: number;
    label: string;
    type: "income" | "expense";
    /** Income only: Paid, Invoiced, Expected or Cancelled. Only Paid income counts in totals. */
    status: string | null;
  };
  const recentIncome: RecentTransaction[] = ((recentIncomeRes.data ?? []) as { id: string; amount: number; date: string; source: string | null; status: string }[]).map(
    (i) => ({ id: i.id, date: i.date, amount: i.amount, label: i.source ?? i.status, type: "income", status: i.status })
  );
  const recentExpenses: RecentTransaction[] = ((recentExpensesRes.data ?? []) as { id: string; amount: number; date: string; category: string | null; description: string | null }[]).map(
    (e) => ({ id: e.id, date: e.date, amount: e.amount, label: e.description ?? e.category ?? "Expense", type: "expense", status: null })
  );
  const recentTransactions = [...recentIncome, ...recentExpenses].sort((a, b) => (a.date < b.date ? 1 : -1)).slice(0, 5);

  type RecentNote = { id: string; title: string; content: string | null; tags: string[]; created_at: string };
  const recentNotes = (recentNotesRes.data ?? []) as RecentNote[];

  return {
    /** The server's local calendar date and the 7-day window, so every card uses the same days. */
    dates: { today, window: windowDates, timeZone },
    tasks: taskSummary(taskCounts),
    today: {
      tasks: openTasks.map(enrichTask),
      overdueTasks: ((overdueTasksRes.data ?? []) as TaskRow[]).map(enrichTask),
      priorities: (prioritiesRes.data ?? []) as TaskRow[],
      completedToday: taskCounts.doneToday,
    },
    /** The last 7 days including today, each figure compared with the 7 days before. */
    last7Days: {
      tasksCompleted: tasksDone,
      tasksCompletedDelta: tasksDone - (tasksDonePreviousRes.count ?? 0),
      minutesByDay,
      minutes: windowMinutes,
      minutesDelta: windowMinutes - previousMinutes,
      habitCompletions,
      habitPossible,
      habitConsistency: percentOf(habitCompletions, habitPossible),
      /** Paid income minus expenses dated in the window. */
      netIncome: financeWindow.overview.netIncome,
    },
    goals: {
      active: activeGoals.length,
      nearingDeadline: goalsNearingDeadline.slice(0, 4),
      activeList: activeGoalsSorted.slice(0, 6),
    },
    time: {
      todayMinutes: timeStats.todayMinutes,
      last7DaysMinutes: windowMinutes,
      lastEntryDate: latestEntry?.date ?? null,
      recentEntries: recentTimeEntries,
    },
    habitsToday: {
      total: habits.length,
      completed: habits.filter((h) => h.completedToday).length,
      ...streakSummary(habits),
    },
    habitsWeek: {
      weekDates: windowDates,
      list: habits,
    },
    /** Income counts only when Paid; Cancelled, Invoiced and Expected never enter a total. Expenses all count. */
    finance: {
      monthRevenue: financeThisMonth.overview.paidRevenue,
      monthExpenses: financeThisMonth.overview.expenses,
      netIncome: financeThisMonth.overview.netIncome,
      recentTransactions,
      allTime: {
        revenue: financeAllTime.overview.paidRevenue,
        expenses: financeAllTime.overview.expenses,
        netIncome: financeAllTime.overview.netIncome,
      },
    },
    notes: {
      recent: recentNotes,
    },
    emergencyFund,
    financeTrend,
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;
