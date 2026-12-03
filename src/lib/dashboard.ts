import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_TIME_ZONE, addDaysISODate, endOfMonthISODate, startOfMonthISODate, startOfWeekISODate, todayISODate } from "@/lib/dates";
import { taskSummary } from "@/lib/dashboard-rules";
import { getHabits } from "@/lib/queries/habits";
import { getGoals } from "@/lib/queries/goals";
import { getFinanceOverview, getMonthlyFinanceTrend } from "@/lib/queries/finance";
import { getEmergencyFunds } from "@/lib/queries/emergency-fund";
import { getTaskCounts } from "@/lib/queries/tasks";
import type { Database, Task, TaskStatus } from "@/types/database";

const OPEN_TASK_STATUSES: TaskStatus[] = ["Backlog", "Todo", "In Progress", "Waiting"];
/** Overview lists open tasks due up to this many days ahead (overdue ones included). */
const UPCOMING_DAYS = 7;

export type OverviewTask = Pick<Task, "id" | "title" | "status" | "priority" | "due_date" | "category" | "completed_at" | "created_at">;


export interface OverviewTransaction {
  id: string;
  date: string;
  amount: number;
  label: string;
  type: "income" | "expense";
  /** Income only: only Paid income counts in totals. */
  status: string | null;
}

export interface OverviewTimeEntry {
  id: string;
  date: string;
  duration_minutes: number;
  category: string | null;
  label: string;
  start_time: string | null;
  end_time: string | null;
}

/**
 * Everything the Today overview shows. All dates are calendar dates in `timeZone` (default Africa/Casablanca).
 */
export async function getDashboardData(supabase: SupabaseClient<Database>, userId: string, timeZone = DEFAULT_TIME_ZONE) {
  const today = todayISODate(timeZone);
  const monday = startOfWeekISODate(today, timeZone);
  const weekDates = Array.from({ length: 7 }, (_, i) => addDaysISODate(i, monday, timeZone));

  const [tasksRes, counts, habits, goals, timeRes, month, trend, incomeRes, expensesRes, funds] = await Promise.all([
    supabase
      .from("tasks")
      .select("id,title,status,priority,due_date,category,completed_at,created_at")
      .eq("user_id", userId)
      .in("status", OPEN_TASK_STATUSES)
      .not("due_date", "is", null)
      .lte("due_date", addDaysISODate(UPCOMING_DAYS, today, timeZone))
      .order("due_date", { ascending: true })
      .limit(80),
    getTaskCounts(supabase, userId, timeZone),
    getHabits(supabase, userId, { activeOnly: true, weekDates, timeZone }),
    getGoals(supabase, userId),
    supabase
      .from("time_entries")
      .select("id,date,duration_minutes,category,description,start_time,end_time,tasks(title)")
      .eq("user_id", userId)
      .gte("date", monday)
      .lte("date", weekDates[6])
      .order("date", { ascending: false })
      .order("created_at", { ascending: false }),
    getFinanceOverview(supabase, userId, { start: startOfMonthISODate(today, timeZone), end: endOfMonthISODate(today, timeZone) }),
    getMonthlyFinanceTrend(supabase, userId, 6, timeZone),
    supabase.from("income").select("id,amount,date,source,description,status").eq("user_id", userId).order("date", { ascending: false }).limit(5),
    supabase.from("expenses").select("id,amount,date,category,description").eq("user_id", userId).order("date", { ascending: false }).limit(5),
    getEmergencyFunds(supabase, userId),
  ]);

  type IncomeRaw = { id: string; amount: number; date: string; source: string | null; description: string | null; status: string };
  type ExpenseRaw = { id: string; amount: number; date: string; category: string | null; description: string | null };
  const transactions: OverviewTransaction[] = [
    ...((incomeRes.data ?? []) as IncomeRaw[]).map((i) => ({ id: i.id, date: i.date, amount: Number(i.amount), label: i.source ?? i.description ?? "Income", type: "income" as const, status: i.status })),
    ...((expensesRes.data ?? []) as ExpenseRaw[]).map((e) => ({ id: e.id, date: e.date, amount: Number(e.amount), label: e.description ?? e.category ?? "Expense", type: "expense" as const, status: null })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  type TimeRowRaw = Omit<OverviewTimeEntry, "label"> & { description: string | null; tasks: { title: string } | null };
  const entries: OverviewTimeEntry[] = ((timeRes.data ?? []) as unknown as TimeRowRaw[]).map((e) => ({
    id: e.id,
    date: e.date,
    duration_minutes: e.duration_minutes,
    category: e.category,
    label: e.tasks?.title ?? e.description ?? e.category ?? "Time logged",
    start_time: e.start_time,
    end_time: e.end_time,
  }));

  return {
    today,
    timeZone,
    weekDates,
    /** Open tasks that are overdue or due within the next week. */
    tasks: (tasksRes.data ?? []) as OverviewTask[],
    counts: taskSummary(counts),
    habits,
    goals: goals.filter((g) => g.status === "In Progress" || g.status === "Not Started"),
    /** This week's time entries (Monday to Sunday), newest first. */
    time: entries,
    /** Paid income counts; Cancelled, Invoiced and Expected never enter a total. */
    month: { paidIn: month.overview.paidRevenue, spent: month.overview.expenses, net: month.overview.netIncome },
    /** Paid income and expenses for the last 6 months, oldest first. */
    trend,
    transactions,
    funds,
  };
}

export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;
