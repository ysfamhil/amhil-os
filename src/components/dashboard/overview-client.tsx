"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, LayoutDashboard, Plus } from "lucide-react";
import { AdminBody, AdminHeader, AdminPage } from "@/components/admin/admin-ui";
import { DayStrip, DoToday, FinanceCard, FundsCard, GoalsCard, TimeCard } from "./overview-sections";
import { outlineButton } from "./panel";
import { TaskFormModal } from "@/components/tasks/task-form-modal";
import { HabitFormModal, type GoalOption } from "@/components/habits/habit-form-modal";
import { GoalFormModal } from "@/components/goals/goal-form-modal";
import { TimeEntryFormModal, type TaskOption } from "@/components/time/time-entry-form-modal";
import { NoteFormModal } from "@/components/notes/note-form-modal";
import { IncomeFormModal } from "@/components/finance/income-form-modal";
import { ExpenseFormModal } from "@/components/finance/expense-form-modal";
import { setHabitCompletion } from "@/lib/actions/habits";
import { setTaskStatus, updateTask } from "@/lib/actions/tasks";
import { focusList, upcoming } from "@/lib/task-insights";
import type { DashboardData, OverviewTask } from "@/lib/dashboard";
import type { HabitWithStats } from "@/lib/queries/habits";
import type { JournalSummary } from "@/lib/queries/journal";

type Dialog = "task" | "habit" | "goal" | "time" | "note" | "income" | "expense" | null;

const withKey = <K, V>(m: Map<K, V>, k: K, v: V | null) => {
  const n = new Map(m);
  if (v === null) n.delete(k);
  else n.set(k, v);
  return n;
};

export function OverviewClient({
  data,
  goalOptions,
  taskOptions,
  journal,
  subtitle,
}: {
  data: DashboardData;
  goalOptions: GoalOption[];
  taskOptions: TaskOption[];
  journal: JournalSummary | null;
  subtitle: string;
}) {
  const router = useRouter();
  const [dialog, setDialog] = useState<Dialog>(null);
  const { today } = data;

  // Changes show at once and the server catches up behind them. Ticked tasks are kept here so they stay
  // on the list, struck through, after the refreshed data no longer has them.
  const [ticked, setTicked] = useState<Map<string, OverviewTask>>(new Map());
  const [moved, setMoved] = useState<Map<string, string>>(new Map());
  const [habitLocal, setHabitLocal] = useState<Map<string, boolean>>(new Map());

  // The top bar's New menu talks to this screen through an event.
  useEffect(() => {
    const add = (e: Event) => setDialog((e as CustomEvent<Dialog>).detail);
    window.addEventListener("os-quick-add", add);
    return () => window.removeEventListener("os-quick-add", add);
  }, []);

  const serverIds = new Set(data.tasks.map((t) => t.id));
  const tasks = data.tasks.map((t) => (moved.has(t.id) ? { ...t, due_date: moved.get(t.id)! } : t));
  const isTaskDone = (t: OverviewTask) => ticked.has(t.id);
  const focusOpen = focusList(tasks, today, 100);
  const focus = [...focusOpen.filter((t) => !ticked.has(t.id)), ...focusOpen.filter((t) => ticked.has(t.id)), ...[...ticked.values()].filter((t) => !serverIds.has(t.id))];
  const coming = upcoming(tasks, today);

  // The day's task count: done today (server, plus ticks it hasn't seen yet) of everything due by today.
  const pendingTicks = [...ticked.keys()].filter((id) => serverIds.has(id)).length;
  const movedAway = data.tasks.filter((t) => t.due_date! <= today && (moved.get(t.id) ?? t.due_date!) > today && !ticked.has(t.id)).length;
  const dayDone = data.counts.doneToday + pendingTicks;
  const dayTotal = Math.max(dayDone, data.counts.dayTotal - movedAway);

  const isHabitDone = (h: HabitWithStats, date: string) => habitLocal.get(`${h.id}|${date}`) ?? h.weekCompletions[date] ?? false;
  const minutesByDay = data.weekDates.map((d) => data.time.filter((e) => e.date === d).reduce((t, e) => t + e.duration_minutes, 0));

  async function toggleTask(task: OverviewTask) {
    const done = ticked.has(task.id);
    setTicked((m) => withKey(m, task.id, done ? null : task));
    try {
      await setTaskStatus(task.id, done ? "Todo" : "Done");
      router.refresh();
    } catch {
      setTicked((m) => withKey(m, task.id, done ? task : null));
    }
  }

  async function moveTask(task: OverviewTask, due: string) {
    const before = moved.get(task.id) ?? null;
    setMoved((m) => withKey(m, task.id, due));
    try {
      await updateTask(task.id, { due_date: due });
      router.refresh();
    } catch {
      setMoved((m) => withKey(m, task.id, before));
    }
  }

  async function toggleHabit(h: HabitWithStats) {
    const key = `${h.id}|${today}`;
    const next = !isHabitDone(h, today);
    setHabitLocal((m) => withKey(m, key, next));
    try {
      await setHabitCompletion(h.id, today, next);
      router.refresh();
    } catch {
      setHabitLocal((m) => withKey(m, key, !next));
    }
  }

  function closeAndRefresh() {
    setDialog(null);
    router.refresh();
  }

  return (
    <AdminPage>
      <AdminHeader
        icon={LayoutDashboard}
        title="Today"
        description={subtitle}
        actions={
          <>
            {journal && (
              <Link href={`/app/journal?date=${journal.today}`} className={`${outlineButton} min-h-9`}>
                <BookOpen size={15} aria-hidden="true" /> {journal.hasToday ? "Today's entry" : "Write journal"}
              </Link>
            )}
            <button type="button" onClick={() => setDialog("task")} className="inline-flex h-9 items-center gap-1.5 rounded-[11px] bg-accent px-3 text-[13px] font-semibold text-on-accent shadow-card hover:opacity-90">
              <Plus size={15} aria-hidden="true" /> Add task
            </button>
          </>
        }
      />
      <AdminBody>
        <DayStrip
          tasks={{ done: dayDone, total: dayTotal, overdue: focusOpen.filter((t) => t.due_date! < today && !ticked.has(t.id)).length }}
          habits={{ done: data.habits.filter((h) => isHabitDone(h, today)).length, total: data.habits.length, bestStreak: Math.max(0, ...data.habits.map((h) => h.currentStreak)) }}
          minutesToday={minutesByDay[data.weekDates.indexOf(today)] ?? 0}
          weekMinutes={minutesByDay.slice(0, data.weekDates.indexOf(today) + 1)}
          journal={journal}
        />

        {/* Today's list and the week's time side by side, the same height. */}
        <div className="grid gap-3 @3xl:gap-4 @4xl:grid-cols-2">
          <DoToday
            className="h-full"
            focus={focus}
            coming={coming}
            habits={data.habits}
            today={today}
            weekDates={data.weekDates}
            isTaskDone={isTaskDone}
            isHabitDone={isHabitDone}
            onToggleTask={toggleTask}
            onMoveTask={moveTask}
            onToggleHabit={toggleHabit}
            onAddTask={() => setDialog("task")}
          />
          <TimeCard className="h-full" entries={data.time} today={today} timeZone={data.timeZone} onLogTime={() => setDialog("time")} />
        </div>

        <FinanceCard month={data.month} trend={data.trend} transactions={data.transactions} today={today} />

        <div className="grid gap-3 @3xl:gap-4 @4xl:grid-cols-2">
          <FundsCard className="h-full" funds={data.funds} />
          <GoalsCard className="h-full" goals={data.goals} today={today} />
        </div>
      </AdminBody>

      <TaskFormModal key="new-task" open={dialog === "task"} onClose={closeAndRefresh} task={null} />
      <HabitFormModal key="new-habit" open={dialog === "habit"} onClose={closeAndRefresh} goals={goalOptions} />
      <GoalFormModal key="new-goal" open={dialog === "goal"} onClose={closeAndRefresh} />
      <TimeEntryFormModal key="new-time" open={dialog === "time"} onClose={closeAndRefresh} tasks={taskOptions} />
      <NoteFormModal key="new-note" open={dialog === "note"} onClose={closeAndRefresh} />
      <IncomeFormModal key="new-income" open={dialog === "income"} onClose={closeAndRefresh} />
      <ExpenseFormModal key="new-expense" open={dialog === "expense"} onClose={closeAndRefresh} />
    </AdminPage>
  );
}
