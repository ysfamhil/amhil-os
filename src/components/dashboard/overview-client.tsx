"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { BarChart3, BookOpen, LayoutDashboard, ListTodo, Plus, TrendingUp, Wallet } from "lucide-react";
import { TodayWidget } from "./today-widget";
import { HabitsWidget } from "./habits-widget";
import { GoalsWidget } from "./goals-widget";
import { TimesheetWidget } from "./timesheet-widget";
import { NotesWidget } from "./notes-widget";
import { EmergencyFundWidget } from "./emergency-fund-widget";
import { FinanceWidget } from "./finance-widget";
import { JournalCard } from "./journal-card";
import { KpiCards } from "./kpi-cards";
import { outlineButton } from "./panel";
import { TaskFormModal } from "@/components/tasks/task-form-modal";
import { HabitFormModal, type GoalOption } from "@/components/habits/habit-form-modal";
import { GoalFormModal } from "@/components/goals/goal-form-modal";
import { TimeEntryFormModal, type TaskOption } from "@/components/time/time-entry-form-modal";
import { NoteFormModal } from "@/components/notes/note-form-modal";
import { IncomeFormModal } from "@/components/finance/income-form-modal";
import { ExpenseFormModal } from "@/components/finance/expense-form-modal";
import type { DashboardData } from "@/lib/dashboard";
import type { JournalSummary } from "@/lib/queries/journal";
import { todayView, type TodayView } from "@/lib/shell-nav";

const TABS: { key: TodayView; label: string; icon: typeof BarChart3; sections: readonly string[] | null }[] = [
  { key: "overview", label: "Overview", icon: BarChart3, sections: null },
  { key: "tasks", label: "Tasks", icon: ListTodo, sections: ["priorities", "habits"] },
  { key: "progress", label: "Progress", icon: TrendingUp, sections: ["time", "goals", "notes", "journal"] },
  { key: "money", label: "Money", icon: Wallet, sections: ["money", "fund"] },
];

/** Header, tabs and cards share this width, so they line up on one left edge. */
const frame = "mx-auto w-full max-w-[1440px]";

/** Switch the Today view through the address (?tab=), which the sidebar and breadcrumb also follow. */
function showView(view: TodayView) {
  window.history.pushState(null, "", view === "overview" ? "/app/dashboard" : `/app/dashboard?tab=${view}`);
}

type Dialog = "task" | "habit" | "goal" | "time" | "note" | "income" | "expense" | null;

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
  const tab = todayView(useSearchParams().get("tab"));
  const [dialog, setDialog] = useState<Dialog>(null);
  // A card to bring into view once the overview is showing.
  const target = useRef<string | null>(null);
  const reveal = () => {
    if (target.current) document.getElementById(target.current)?.scrollIntoView({ behavior: "smooth", block: "start" });
    target.current = null;
  };

  /** Show the whole screen and bring one card into view. */
  const goTo = (section: string) => {
    target.current = section;
    if (tab === "overview") reveal();
    else showView("overview");
  };

  useEffect(() => {
    if (tab === "overview") reveal();
  }, [tab]);

  // The top bar's New menu talks to this screen through an event.
  useEffect(() => {
    const add = (e: Event) => setDialog((e as CustomEvent<Dialog>).detail);
    window.addEventListener("os-quick-add", add);
    return () => window.removeEventListener("os-quick-add", add);
  }, []);

  const close = () => setDialog(null);
  function closeAndRefresh() {
    setDialog(null);
    router.refresh();
  }

  const sections = TABS.find((t) => t.key === tab)!.sections;
  // Cards stay mounted when a tab hides them, so ticked tasks stay struck through.
  const card = (section: string, order: string) => clsx(order, sections && !sections.includes(section) && "hidden");
  const moneyCard = (
    <FinanceWidget data={data} onAddIncome={() => setDialog("income")} onAddExpense={() => setDialog("expense")} className={card("money", "order-6")} />
  );

  return (
    <div className="@container">
      <div className="-mx-4 -mt-5 border-b border-line bg-surface px-4 py-4 md:-mx-6 md:px-6">
        <div className={clsx(frame, "flex flex-wrap items-center justify-between gap-x-4 gap-y-3")}>
          <div className="min-w-0">
            <h1 className="flex items-center gap-2 text-[19px] font-bold tracking-[-0.02em]">
              <LayoutDashboard size={18} /> Today
            </h1>
            <p className="mt-0.5 text-[13.5px] text-t5">{subtitle}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            {journal && (
              <Link href={`/app/journal?date=${journal.today}`} className={clsx(outlineButton, "min-h-9")}>
                <BookOpen size={15} /> {journal.hasToday ? "Today's entry" : "Write journal"}
              </Link>
            )}
            <button type="button" onClick={() => setDialog("task")} className={clsx(outlineButton, "min-h-9")}>
              <Plus size={15} /> Add task
            </button>
          </div>
        </div>
      </div>

      <div className="-mx-4 border-b border-line bg-surface px-4 md:-mx-6 md:px-6">
        {/* Scrolls sideways on narrow phones only. It overlaps the border by 1px for the underline; overflow-y stays hidden so that never adds a scrollbar. */}
        <div role="tablist" aria-label="Today views" className={clsx(frame, "-mb-px flex gap-5 overflow-x-auto overflow-y-hidden max-[359px]:gap-4 md:gap-7")}>
          {TABS.map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={tab === key}
              onClick={() => key !== tab && showView(key)}
              className={clsx(
                "flex min-h-12 shrink-0 items-center gap-2 border-b-2 text-[13.5px] font-medium",
                tab === key ? "border-foreground text-foreground" : "border-transparent text-t5 hover:text-foreground"
              )}
            >
              <Icon size={15} className="hidden sm:block" />
              {label}
              {key === "tasks" && <span className="-ml-1 hidden sm:inline">& habits</span>}
            </button>
          ))}
        </div>
      </div>

      <div className={clsx(frame, "pt-4 @3xl:pt-5")}>
        <KpiCards data={data} onOpen={goTo} className={clsx("mb-3 @3xl:mb-4", sections && "hidden")} />

        {/* One column in reading order on narrow screens. With room: two independent columns, and on the
            overview the Money card gets a full-width row below them, which keeps the columns about even. */}
        <div className="flex flex-col gap-3 @3xl:grid @3xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] @3xl:items-start @3xl:gap-4">
          <div className="contents @3xl:flex @3xl:min-w-0 @3xl:flex-col @3xl:gap-4">
            <TodayWidget data={data} onAddTask={() => setDialog("task")} className={card("priorities", "order-1")} />
            <TimesheetWidget data={data} onLogTime={() => setDialog("time")} className={card("time", "order-3")} />
            {tab === "money" && moneyCard}
          </div>
          <div className="contents @3xl:flex @3xl:min-w-0 @3xl:flex-col @3xl:gap-4">
            <HabitsWidget data={data} onAddHabit={() => setDialog("habit")} className={card("habits", "order-2")} />
            <GoalsWidget data={data} onAddGoal={() => setDialog("goal")} className={card("goals", "order-4")} />
            <NotesWidget data={data} onAddNote={() => setDialog("note")} className={card("notes", "order-5")} />
            <EmergencyFundWidget data={data} className={card("fund", "order-7")} />
            {journal && <JournalCard summary={journal} className={card("journal", "order-8")} />}
          </div>
          {tab === "overview" && <div className="contents @3xl:col-span-2 @3xl:block">{moneyCard}</div>}
        </div>
      </div>

      <TaskFormModal key="new-task" open={dialog === "task"} onClose={close} task={null} />
      <HabitFormModal key="new-habit" open={dialog === "habit"} onClose={closeAndRefresh} goals={goalOptions} />
      <GoalFormModal key="new-goal" open={dialog === "goal"} onClose={closeAndRefresh} />
      <TimeEntryFormModal key="new-time" open={dialog === "time"} onClose={closeAndRefresh} tasks={taskOptions} />
      <NoteFormModal key="new-note" open={dialog === "note"} onClose={closeAndRefresh} />
      <IncomeFormModal key="new-income" open={dialog === "income"} onClose={closeAndRefresh} />
      <ExpenseFormModal key="new-expense" open={dialog === "expense"} onClose={closeAndRefresh} />
    </div>
  );
}
