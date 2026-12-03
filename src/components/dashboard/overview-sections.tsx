"use client";

import Link from "next/link";
import clsx from "clsx";
import { Check, Flame, Plus, Timer } from "lucide-react";
import { Panel, PanelLink, money, outlineButton } from "@/components/dashboard/panel";
import { CashFlowChart, Tile } from "@/components/finance/finance-visuals";
import { GoalRing, PACE_COLOR } from "@/components/goals/goal-bits";
import { WeekChart } from "@/components/time/time-visuals";
import { formatDuration } from "@/lib/duration";
import { longDate, needsAttention, pace, timeLeft } from "@/lib/goal-insights";
import { frequencyLabel, todayState, weekDone } from "@/lib/habit-insights";
import { tagColor } from "@/lib/tag-color";
import { addDays, daysOverdue, dueLabel, nextWeek } from "@/lib/task-insights";
import { dayLabel, weekDays } from "@/lib/time-insights";
import type { DashboardData, OverviewTask } from "@/lib/dashboard";
import type { HabitWithStats } from "@/lib/queries/habits";
import type { JournalSummary } from "@/lib/queries/journal";

const PRIORITY_COLOR: Record<string, string> = { Urgent: "var(--red)", High: "var(--amber)" };
const rowButton = "h-7 rounded-[8px] px-2 text-[12px] font-semibold text-t5 hover:bg-surface2 hover:text-foreground disabled:opacity-40";

/** Four numbers for the day: tasks, habits, time and journal. */
export function DayStrip({
  tasks,
  habits,
  minutesToday,
  weekMinutes,
  journal,
}: {
  tasks: { done: number; total: number; overdue: number };
  habits: { done: number; total: number; bestStreak: number };
  minutesToday: number;
  weekMinutes: number[];
  journal: JournalSummary | null;
}) {
  const left = Math.max(0, tasks.total - tasks.done);
  return (
    <div className="grid grid-cols-2 gap-3 @3xl:gap-4 @4xl:grid-cols-4">
      <Tile index={0} label="Tasks today" color="var(--domain-tasks)" spark={[]} note={tasks.total === 0 ? "Nothing due today" : left === 0 ? "All done for today" : tasks.overdue ? `${left} left · ${tasks.overdue} overdue` : `${left} left`}>
        {tasks.done}
        <span className="text-t6">/{tasks.total}</span>
      </Tile>
      <Tile index={1} label="Habits today" color="var(--domain-habits)" spark={[]} note={habits.total === 0 ? "No habits yet" : habits.bestStreak ? `Longest streak ${habits.bestStreak} ${habits.bestStreak === 1 ? "day" : "days"}` : "Tick one to start a streak"}>
        {habits.done}
        <span className="text-t6">/{habits.total}</span>
      </Tile>
      <Tile index={2} label="Time today" color="var(--domain-time)" spark={weekMinutes} note={`${formatDuration(weekMinutes.reduce((t, m) => t + m, 0))} this week`}>
        {minutesToday ? formatDuration(minutesToday) : "0m"}
      </Tile>
      <Tile index={3} label="Journal" color="var(--domain-journal)" spark={[]} note={journal ? (journal.streak ? `${journal.streak}-day streak` : `${journal.last30} of the last 30 days`) : "Couldn't load the journal"}>
        {journal?.hasToday ? "Written" : <span className="text-t5">Not yet</span>}
      </Tile>
    </div>
  );
}

function TaskLine({
  task,
  today,
  done,
  onToggle,
  onMove,
}: {
  task: OverviewTask;
  today: string;
  done: boolean;
  onToggle: () => void;
  onMove: (due: string) => void;
}) {
  const late = daysOverdue(task.due_date, today);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2.5">
      <button
        type="button"
        onClick={onToggle}
        aria-pressed={done}
        aria-label={done ? `Mark "${task.title}" not done` : `Mark "${task.title}" done`}
        className={clsx("flex h-5 w-5 shrink-0 items-center justify-center rounded-[7px] border transition-colors", done ? "border-transparent bg-green text-on-accent" : "border-line4 text-transparent hover:border-green hover:text-green")}
      >
        <Check size={12} strokeWidth={3} />
      </button>
      <span className="w-[calc(100%-2rem)] min-w-0 @2xl:w-auto @2xl:flex-1">
        <span className={clsx("block truncate text-[13.5px] font-medium", done && "text-t6 line-through")}>{task.title}</span>
        <span className="flex items-center gap-1.5 text-[12px] text-t6">
          {PRIORITY_COLOR[task.priority] && !done && <span style={{ color: PRIORITY_COLOR[task.priority] }}>{task.priority}</span>}
          {PRIORITY_COLOR[task.priority] && !done && <span aria-hidden="true">·</span>}
          <span className={clsx(late && !done && "text-red")}>{late ? `${late} ${late === 1 ? "day" : "days"} late` : "Today"}</span>
          {task.category && (
            <>
              <span aria-hidden="true">·</span>
              <span style={{ color: tagColor(task.category) }}>{task.category}</span>
            </>
          )}
        </span>
      </span>
      {!done && (
        <span className="ml-8 flex gap-0.5 @2xl:ml-0">
          {task.due_date !== today && (
            <button type="button" onClick={() => onMove(today)} className={rowButton}>
              Today
            </button>
          )}
          <button type="button" onClick={() => onMove(addDays(today, 1))} className={rowButton}>
            Tomorrow
          </button>
          <button type="button" onClick={() => onMove(nextWeek(today))} className={rowButton}>
            Next week
          </button>
        </span>
      )}
    </li>
  );
}

function HabitLine({ habit, today, weekDates, isDone, onToggle }: { habit: HabitWithStats; today: string; weekDates: string[]; isDone: (date: string) => boolean; onToggle: () => void }) {
  const week = weekDone(habit, (d) => d <= today && isDone(d), weekDates);
  const state = todayState(habit, isDone(today), week);
  return (
    <li>
      <button type="button" onClick={onToggle} aria-pressed={state === "done"} className="flex w-full items-center gap-3 py-2.5 text-left">
        <span
          className={clsx(
            "flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
            state === "done" ? "border-transparent bg-[var(--domain-habits)] text-on-accent" : state === "met" ? "border-line3 text-t6" : "border-line4 text-transparent hover:border-[var(--domain-habits)]"
          )}
        >
          <Check size={13} strokeWidth={3} />
        </span>
        <span className="min-w-0 flex-1">
          <span className={clsx("block truncate text-[13.5px] font-medium", state !== "todo" && "text-t5")}>{habit.name}</span>
          <span className="block truncate text-[12px] text-t6">
            {state === "met" ? `${frequencyLabel(habit)} · target met this week` : habit.frequency === "daily" ? frequencyLabel(habit) : `${frequencyLabel(habit)} · ${week} of ${Math.max(1, habit.target)} done`}
          </span>
        </span>
        <span className={clsx("inline-flex shrink-0 items-center gap-1 text-[12.5px] font-semibold tabular-nums", habit.currentStreak > 0 ? "text-amber" : "text-t7")} title={`${habit.currentStreak}-day streak`}>
          <Flame size={14} aria-hidden="true" />
          {habit.currentStreak}
        </span>
      </button>
    </li>
  );
}

function SubHead({ children, count, href, linkLabel }: { children: string; count?: string; href?: string; linkLabel?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-3 pt-1">
      <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-t6">
        {children} {count && <span className="font-medium text-t7">· {count}</span>}
      </h3>
      {href && (
        <Link href={href} className="text-[12px] font-semibold text-t5 hover:text-foreground">
          {linkLabel}
        </Link>
      )}
    </div>
  );
}

/** Today's tasks and habits in one list, then what's coming up this week. */
export function DoToday({
  focus,
  coming,
  habits,
  today,
  weekDates,
  isTaskDone,
  isHabitDone,
  onToggleTask,
  onMoveTask,
  onToggleHabit,
  onAddTask,
  className,
}: {
  focus: OverviewTask[];
  coming: OverviewTask[];
  habits: HabitWithStats[];
  today: string;
  weekDates: string[];
  isTaskDone: (t: OverviewTask) => boolean;
  isHabitDone: (h: HabitWithStats, date: string) => boolean;
  onToggleTask: (t: OverviewTask) => void;
  onMoveTask: (t: OverviewTask, due: string) => void;
  onToggleHabit: (h: HabitWithStats) => void;
  onAddTask: () => void;
  className?: string;
}) {
  const tasksLeft = focus.filter((t) => !isTaskDone(t)).length;
  const habitsLeft = habits.filter((h) => !isHabitDone(h, today)).length;
  const left = tasksLeft + habitsLeft;
  const shown = coming.slice(0, 6);

  return (
    <Panel
      id="do-today"
      className={className}
      title="Do today"
      subtitle={left ? `${left} ${left === 1 ? "thing" : "things"} left` : "Everything for today is done"}
      actions={
        <button type="button" onClick={onAddTask} className={outlineButton}>
          <Plus size={14} aria-hidden="true" /> Task
        </button>
      }
    >
      <div className="flex flex-col gap-4">
        <section>
          <SubHead count={focus.length ? `${tasksLeft} left` : undefined} href="/app/tasks" linkLabel="All tasks">
            Tasks
          </SubHead>
          {focus.length ? (
            <ul className="divide-y divide-line2">
              {focus.map((t) => (
                <TaskLine key={t.id} task={t} today={today} done={isTaskDone(t)} onToggle={() => onToggleTask(t)} onMove={(due) => onMoveTask(t, due)} />
              ))}
            </ul>
          ) : (
            <p className="mt-2 rounded-[12px] bg-surface2 px-3 py-3 text-[13px] text-t5">Nothing due today.</p>
          )}
        </section>

        {habits.length > 0 && (
          <section className="border-t border-line2 pt-3">
            <SubHead count={`${habitsLeft} left`} href="/app/habits" linkLabel="All habits">
              Habits
            </SubHead>
            <ul className="divide-y divide-line2">
              {habits.map((h) => (
                <HabitLine key={h.id} habit={h} today={today} weekDates={weekDates} isDone={(d) => isHabitDone(h, d)} onToggle={() => onToggleHabit(h)} />
              ))}
            </ul>
          </section>
        )}

        <section className="border-t border-line2 pt-3">
          <SubHead count={coming.length ? String(coming.length) : undefined} href={coming.length > shown.length ? "/app/tasks" : undefined} linkLabel={`+${coming.length - shown.length} more`}>
            Coming up
          </SubHead>
          {shown.length ? (
            <ul className="mt-1 flex flex-col">
              {shown.map((t) => (
                <li key={t.id} className="flex items-center gap-3 py-1.5 text-[13px]">
                  <span className="w-[74px] shrink-0 text-[12px] font-medium tabular-nums text-t5">{dueLabel(t.due_date, today)}</span>
                  <span className="min-w-0 flex-1 truncate">{t.title}</span>
                  {t.category && (
                    <span className="hidden shrink-0 text-[12px] @2xl:inline" style={{ color: tagColor(t.category) }}>
                      {t.category}
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-[13px] text-t6">Nothing else due in the next 7 days.</p>
          )}
        </section>
      </div>
    </Panel>
  );
}

/** Active goals, the ones that need a look first, each with a bar coloured by its pace. */
export function GoalsCard({ goals, today, className }: { goals: DashboardData["goals"]; today: string; className?: string }) {
  const attention = needsAttention(goals, today);
  const rest = goals.filter((g) => !attention.includes(g)).sort((a, b) => (a.target_date ?? "9999").localeCompare(b.target_date ?? "9999"));
  const list = [...attention, ...rest].slice(0, 4);
  const avg = goals.length ? Math.round(goals.reduce((t, g) => t + g.progress, 0) / goals.length) : 0;
  return (
    <Panel
      id="goals"
      className={className}
      title="Goals"
      subtitle={goals.length === 0 ? "No active goals" : `${goals.length} active · ${avg}% on average · ${attention.length ? `${attention.length} need${attention.length === 1 ? "s" : ""} attention` : "all on pace"}`}
      actions={<PanelLink href="/app/goals">All goals</PanelLink>}
    >
      {list.length === 0 ? (
        <p className="rounded-[12px] bg-surface2 px-3 py-3 text-[13px] text-t5">
          Set a goal with a target date to see if you&apos;re on track.{" "}
          <Link href="/app/goals?new=1" className="font-semibold text-foreground underline underline-offset-2">
            New goal
          </Link>
        </p>
      ) : (
        <ul className="flex flex-col gap-1">
          {list.map((g) => {
            const p = pace(g, today);
            const color = PACE_COLOR[p.pace];
            return (
              <li key={g.id}>
                <Link href={`/app/goals/${g.id}`} className="block rounded-[10px] px-2 py-2.5 hover:bg-surface2">
                  <span className="flex items-center justify-between gap-3">
                    <span className="truncate text-[13.5px] font-medium">{g.title}</span>
                    <span className="shrink-0 text-[13px] font-semibold tabular-nums">{g.progress}%</span>
                  </span>
                  <span className="relative mt-2 block h-1.5 rounded-full bg-track">
                    <span className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${g.progress}%`, backgroundColor: color }} />
                    {p.expected !== null && (
                      <span aria-hidden="true" title={`Expected by now: ${p.expected}%`} className="absolute -top-0.5 h-2.5 w-0.5 rounded-full bg-t4" style={{ left: `calc(${p.expected}% - 1px)` }} />
                    )}
                  </span>
                  <span className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[12px] text-t6">
                    <span className="font-medium" style={{ color }}>
                      {p.pace}
                    </span>
                    {g.target_date && <span aria-hidden="true">·</span>}
                    {g.target_date && <span className={clsx(p.pace === "Overdue" && "text-red")}>{p.pace === "Overdue" ? `Was due ${longDate(g.target_date)}` : `${timeLeft(g.target_date, today)} · ${longDate(g.target_date)}`}</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function clock(iso: string, timeZone: string) {
  return new Date(iso).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone });
}

/** This week's hours by day, and the latest entries. */
export function TimeCard({ entries, today, timeZone, onLogTime, className }: { entries: DashboardData["time"]; today: string; timeZone: string; onLogTime: () => void; className?: string }) {
  const days = weekDays(entries, today);
  const total = days.reduce((t, d) => t + d.total, 0);
  const todayMinutes = days.find((d) => d.date === today)?.total ?? 0;
  return (
    <Panel
      id="time"
      className={className}
      title="This week"
      subtitle={total ? `${formatDuration(total)} logged · ${formatDuration(todayMinutes)} today` : "Nothing logged yet this week"}
      actions={
        <span className="flex items-center gap-1">
          <PanelLink href="/app/time">Timesheet</PanelLink>
          <button type="button" onClick={onLogTime} className={outlineButton}>
            <Timer size={14} aria-hidden="true" /> Log time
          </button>
        </span>
      }
    >
      <WeekChart days={days} today={today} />
      {entries.length > 0 && (
        <ul className="mt-3 divide-y divide-line2 border-t border-line2">
          {entries.slice(0, 5).map((e) => (
            <li key={e.id} className="flex items-center gap-3 py-2 text-[13px]">
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{e.label}</span>
                <span className="block truncate text-[12px] text-t6">
                  {dayLabel(e.date, today)}
                  {e.start_time && e.end_time && ` · ${clock(e.start_time, timeZone)}–${clock(e.end_time, timeZone)}`}
                  {e.category && ` · ${e.category}`}
                </span>
              </span>
              <span className="shrink-0 text-[12.5px] font-semibold tabular-nums">{formatDuration(e.duration_minutes)}</span>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

/** The month's money, six months of earned and spent, and the latest entries. */
export function FinanceCard({ month, trend, transactions, today }: { month: DashboardData["month"]; trend: DashboardData["trend"]; transactions: DashboardData["transactions"]; today: string }) {
  const monthName = new Date(`${today}T12:00:00Z`).toLocaleDateString("en-GB", { month: "long", timeZone: "UTC" });
  const series = trend.map((p) => ({ month: p.key, earned: p.revenue, spent: p.expenses, net: p.revenue - p.expenses }));
  return (
    <Panel
      id="money"
      title="Money"
      subtitle={`${monthName} so far · paid income and spending`}
      actions={
        <span className="flex items-center gap-1">
          <PanelLink href="/app/finance?tab=expenses">Expenses</PanelLink>
          <PanelLink href="/app/finance">Finance</PanelLink>
        </span>
      }
    >
      <dl className="grid grid-cols-3 gap-2 @4xl:gap-3">
        {[
          { label: "Spent", value: money(month.spent), color: "text-foreground" },
          { label: "Paid in", value: money(month.paidIn), color: "text-foreground" },
          { label: "Net", value: `${month.net > 0 ? "+" : ""}${money(month.net)}`, color: month.net < 0 ? "text-red" : month.net > 0 ? "text-green" : "text-foreground" },
        ].map((x) => (
          <div key={x.label} className="min-w-0 rounded-[12px] bg-surface2 px-3 py-2.5 @4xl:px-4 @4xl:py-3">
            <dt className="text-[11.5px] text-t6">{x.label}</dt>
            <dd className={clsx("mt-0.5 truncate text-[16px] font-semibold tabular-nums @4xl:text-[19px]", x.color)}>
              {x.value} <span className="text-[11px] font-medium text-t6">MAD</span>
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-5 flex flex-col gap-5 @4xl:grid @4xl:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)] @4xl:gap-0">
        <section className="min-w-0 @4xl:pr-6">
          <h3 className="mb-1 text-[11px] font-semibold uppercase tracking-[0.08em] text-t6">Latest entries</h3>
          {transactions.length > 0 ? (
            <ul className="divide-y divide-line2">
              {transactions.map((t) => {
                const counted = t.type === "expense" || t.status === "Paid";
                return (
                  <li key={`${t.type}-${t.id}`} className="flex items-center gap-3 py-2 text-[13px]">
                    <span
                      aria-hidden="true"
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: !counted ? "var(--t7)" : t.type === "income" ? "var(--green)" : "var(--red)" }}
                    />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{t.label}</span>
                      <span className="block text-[12px] text-t6">
                        {dueLabel(t.date, today) || t.date}
                        {t.type === "income" && t.status !== "Paid" && ` · ${t.status}, not counted yet`}
                      </span>
                    </span>
                    <span className={clsx("shrink-0 text-[13px] font-semibold tabular-nums", !counted ? "text-t6" : t.type === "income" ? "text-green" : "text-foreground")}>
                      {t.type === "income" ? "+" : "−"}
                      {money(t.amount)}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-[13px] text-t6">No income or expenses yet.</p>
          )}
        </section>
        <section className="flex min-w-0 flex-col border-t border-line2 pt-4 @4xl:border-l @4xl:border-t-0 @4xl:pl-6 @4xl:pt-0">
          <h3 className="mb-3 flex items-center justify-between gap-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-t6">
            Last 6 months
            <span className="flex items-center gap-3 font-medium normal-case tracking-normal">
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-green" /> Earned
              </span>
              <span className="flex items-center gap-1.5">
                <span aria-hidden="true" className="h-2 w-2 rounded-full bg-red" /> Spent
              </span>
            </span>
          </h3>
          <div className="flex flex-1">
            <CashFlowChart data={series} current={today.slice(0, 7)} />
          </div>
        </section>
      </div>
    </Panel>
  );
}

/** All funds together as one ring, then each fund with its own bar. */
export function FundsCard({ funds, className }: { funds: DashboardData["funds"]; className?: string }) {
  const saved = funds.reduce((t, f) => t + f.balance, 0);
  const target = funds.reduce((t, f) => t + f.targetAmount, 0);
  const pct = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
  return (
    <Panel id="funds" className={className} title="Funds" subtitle={funds.length ? `${funds.length} ${funds.length === 1 ? "fund" : "funds"}` : "Save toward something"} actions={<PanelLink href="/app/finance?tab=funds">All funds</PanelLink>}>
      {funds.length === 0 ? (
        <p className="rounded-[12px] bg-surface2 px-3 py-3 text-[13px] text-t5">No funds yet. Start one for emergencies or a big purchase.</p>
      ) : (
        <>
          <div className="flex items-center gap-5">
            <GoalRing value={pct} color={pct >= 100 ? "var(--green)" : "var(--domain-savings)"} size={112} stroke={10} label={`${pct}% saved`} />
            <dl className="grid min-w-0 flex-1 gap-2.5">
              {[
                { label: "Saved", value: money(saved), strong: true },
                { label: "Target", value: money(target), strong: false },
                { label: target > saved ? "To go" : "Reached", value: money(Math.max(0, target - saved)), strong: false },
              ].map((x) => (
                <div key={x.label} className="flex items-baseline justify-between gap-3 border-b border-line2 pb-2 last:border-b-0 last:pb-0">
                  <dt className="text-[12.5px] text-t5">{x.label}</dt>
                  <dd className={clsx("truncate tabular-nums", x.strong ? "text-[18px] font-semibold" : "text-[14px] font-medium text-t3")}>
                    {x.value} <span className="text-[11px] font-medium text-t6">MAD</span>
                  </dd>
                </div>
              ))}
            </dl>
          </div>
          <ul className="mt-4 flex flex-col gap-1 border-t border-line2 pt-3">
            {funds.map((f) => {
              const p = f.targetAmount > 0 ? Math.min(100, Math.round((f.balance / f.targetAmount) * 100)) : 0;
              return (
                <li key={f.id}>
                  <Link href={`/app/finance/funds/${f.id}`} className="block rounded-[10px] px-2 py-2 hover:bg-surface2">
                    <span className="flex items-baseline justify-between gap-3 text-[13px]">
                      <span className="truncate font-medium">{f.name}</span>
                      <span className="shrink-0 text-[12px] tabular-nums text-t5">
                        {money(f.balance)} / {money(f.targetAmount)}
                      </span>
                    </span>
                    <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-track">
                      <span className="block h-full rounded-full" style={{ width: `${p}%`, backgroundColor: p >= 100 ? "var(--green)" : "var(--domain-savings)" }} />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </Panel>
  );
}
