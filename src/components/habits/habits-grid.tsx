"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useState, useTransition } from "react";
import clsx from "clsx";
import { Archive, ArchiveRestore, Check, ChevronDown, ChevronLeft, ChevronRight, Flame, MoreHorizontal, Pencil, Plus, Repeat, Target, Trash2 } from "lucide-react";
import { AdminBody, AdminHeader, AdminPage } from "@/components/admin/admin-ui";
import { Panel } from "@/components/dashboard/panel";
import { Tile } from "@/components/finance/finance-visuals";
import { HabitFormModal, type GoalOption } from "@/components/habits/habit-form-modal";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Menu, MenuDivider, MenuItem } from "@/components/ui/menu";
import { deleteHabit, setHabitActive, setHabitCompletion } from "@/lib/actions/habits";
import { addDays, dailyCounts, frequencyLabel, rangeLabel, todayState, weekDone, weekGoal, weekOf, weekPercent, weekStart as mondayOf } from "@/lib/habit-insights";
import type { HabitWithStats } from "@/lib/queries/habits";
import type { Habit } from "@/types/database";

const DAY_LETTERS = ["M", "T", "W", "T", "F", "S", "S"];
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const habitsTint = (pct: number) => `color-mix(in srgb, var(--domain-habits) ${pct}%, transparent)`;

type IsDone = (h: HabitWithStats, date: string) => boolean;
type Toggle = (h: HabitWithStats, date: string) => void;

interface RowActions {
  onEdit: (h: Habit) => void;
  onToggleActive: (h: HabitWithStats) => void;
  onDelete: (h: HabitWithStats) => void;
}

export function HabitsGrid({
  habits,
  goals = [],
  weekDates,
  weekStart,
  today,
}: {
  habits: HabitWithStats[];
  goals?: GoalOption[];
  weekDates: string[];
  weekStart: string;
  today: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const [modalOpen, setModalOpen] = useState(() => searchParams.get("new") === "1");
  const [editing, setEditing] = useState<Habit | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [deleting, setDeleting] = useState<HabitWithStats | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  // Ticks show at once; the server catches up behind them. Keyed by "habitId|date".
  const [local, setLocal] = useState<Map<string, boolean>>(new Map());

  const set = (key: string, v: boolean | null) =>
    setLocal((m) => {
      const n = new Map(m);
      if (v === null) n.delete(key);
      else n.set(key, v);
      return n;
    });

  const isDone: IsDone = (h, date) => local.get(`${h.id}|${date}`) ?? (date === today ? h.completedToday : (h.weekCompletions[date] ?? h.recentDates.includes(date)));

  const toggle: Toggle = async (h, date) => {
    const key = `${h.id}|${date}`;
    const next = !isDone(h, date);
    set(key, next);
    try {
      await setHabitCompletion(h.id, date, next);
      router.refresh();
    } catch {
      set(key, !next);
    }
  };

  const active = habits.filter((h) => h.is_active);
  const archived = habits.filter((h) => !h.is_active);
  const goalTitle = new Map(goals.map((g) => [g.id, g.title]));
  const thisMonday = mondayOf(today);
  const thisWeek = weekOf(thisMonday);

  function openForm(h: Habit | null) {
    setEditing(h);
    setFormKey((k) => k + 1);
    setModalOpen(true);
  }

  function goToWeek(monday: string) {
    startTransition(() => router.push(monday === thisMonday ? pathname : `${pathname}?week=${monday}`));
  }

  const actions: RowActions = {
    onEdit: openForm,
    onToggleActive: async (h) => {
      await setHabitActive(h.id, !h.is_active);
      router.refresh();
    },
    onDelete: setDeleting,
  };

  const newButton = (
    <button type="button" onClick={() => openForm(null)} className="inline-flex h-9 items-center gap-1.5 rounded-[11px] bg-accent px-3 text-[13px] font-semibold text-on-accent shadow-card hover:opacity-90">
      <Plus size={15} aria-hidden="true" /> New habit
    </button>
  );

  return (
    <AdminPage>
      <AdminHeader icon={Repeat} title="Habits" description="Tick off today and keep your streaks going." actions={newButton} />
      <AdminBody>
        {habits.length === 0 ? (
          <EmptyState icon={Repeat} title="No habits yet" description="Add something small you want to do every day or a few times a week, and watch the streak build." action={newButton} />
        ) : (
          <>
            {active.length > 0 && <HabitTiles habits={active} today={today} isDone={isDone} />}

            {active.length > 0 && (
              <TodayList
                habits={active}
                today={today}
                isDone={isDone}
                toggle={toggle}
                doneThisWeek={(h) => weekDone(h, (d) => d <= today && isDone(h, d), thisWeek)}
              />
            )}

            <Panel
              id="habits-week"
              title="Week"
              subtitle={rangeLabel(weekDates)}
              actions={
                <div className="flex items-center gap-1">
                  {weekStart !== thisMonday && (
                    <button type="button" onClick={() => goToWeek(thisMonday)} className="h-8 rounded-[9px] px-2.5 text-[12.5px] font-semibold text-t4 hover:bg-surface2 hover:text-foreground">
                      This week
                    </button>
                  )}
                  <button type="button" onClick={() => goToWeek(addDays(weekStart, -7))} aria-label="Previous week" className="flex h-8 w-8 items-center justify-center rounded-[9px] text-t5 hover:bg-surface2 hover:text-foreground">
                    <ChevronLeft size={16} />
                  </button>
                  <button type="button" onClick={() => goToWeek(addDays(weekStart, 7))} aria-label="Next week" className="flex h-8 w-8 items-center justify-center rounded-[9px] text-t5 hover:bg-surface2 hover:text-foreground">
                    <ChevronRight size={16} />
                  </button>
                </div>
              }
            >
              {active.length ? (
                <WeekRows habits={active} weekDates={weekDates} today={today} isDone={isDone} toggle={toggle} goalTitle={goalTitle} actions={actions} />
              ) : (
                <p className="rounded-[14px] bg-surface2 px-4 py-5 text-center text-[13px] text-t5">All your habits are archived. Bring one back or add a new one.</p>
              )}
            </Panel>

            {archived.length > 0 && (
              <section className="flex flex-col gap-3">
                <button
                  type="button"
                  onClick={() => setShowArchived((v) => !v)}
                  aria-expanded={showArchived}
                  className="inline-flex w-fit items-center gap-1.5 rounded-[9px] px-2 py-1 text-[12.5px] font-semibold text-t5 hover:bg-surface2 hover:text-foreground"
                >
                  <ChevronDown size={14} className={clsx("transition-transform", !showArchived && "-rotate-90")} aria-hidden="true" />
                  Archived habits <span className="font-normal text-t6">{archived.length}</span>
                </button>
                {showArchived && (
                  <div className="opacity-75">
                    <WeekRows habits={archived} weekDates={weekDates} today={today} isDone={isDone} toggle={toggle} goalTitle={goalTitle} actions={actions} />
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </AdminBody>

      <HabitFormModal key={formKey} open={modalOpen} onClose={() => setModalOpen(false)} habit={editing} goals={goals} />

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete habit"
        description={`Delete "${deleting?.name}"? This also removes its whole check-in history and can't be undone. Archive it instead to keep the history.`}
        onConfirm={async () => {
          if (deleting) {
            await deleteHabit(deleting.id);
            router.refresh();
          }
        }}
      />
    </AdminPage>
  );
}

function HabitTiles({ habits, today, isDone }: { habits: HabitWithStats[]; today: string; isDone: IsDone }) {
  const doneToday = habits.filter((h) => isDone(h, today)).length;
  const left = habits.length - doneToday;
  const top = habits.reduce<HabitWithStats | null>((b, h) => (!b || h.currentStreak > b.currentStreak ? h : b), null);
  const week = weekPercent(
    habits.map((h) => ({ habit: h, dates: [...h.recentDates.filter((d) => d !== today), ...(isDone(h, today) ? [today] : [])] })),
    today
  );
  const done30 = habits.reduce((t, h) => t + h.last30.done, 0);
  const possible30 = habits.reduce((t, h) => t + h.last30.possible, 0);
  const spark = dailyCounts(habits.flatMap((h) => h.recentDates), today, 14);

  return (
    <div className="grid grid-cols-2 gap-3 @3xl:gap-4 @4xl:grid-cols-4">
      <Tile index={0} label="Done today" color="var(--domain-habits)" spark={[]} note={left === 0 ? "All done for today" : `${left} still to do`}>
        {doneToday}
        <span className="text-t6">/{habits.length}</span>
      </Tile>
      <Tile index={1} label="Longest streak" color="var(--amber)" spark={[]} note={top && top.currentStreak > 0 ? `${top.name} · best ${top.bestStreak}` : "Tick today to start one"}>
        {top?.currentStreak ?? 0}
        <span className="text-t6"> {top?.currentStreak === 1 ? "day" : "days"}</span>
      </Tile>
      <Tile index={2} label="This week" color="var(--green)" spark={[]} note={week === null ? "The week has just begun" : "Of check-ins due so far"}>
        {week === null ? "–" : `${week}%`}
      </Tile>
      <Tile index={3} label="Last 30 days" color="var(--domain-goals)" spark={spark} note={possible30 ? `${done30} of ${possible30} check-ins` : "Nothing due yet"}>
        {possible30 ? `${Math.round((done30 / possible30) * 100)}%` : "–"}
      </Tile>
    </div>
  );
}

function TodayList({ habits, today, isDone, toggle, doneThisWeek }: { habits: HabitWithStats[]; today: string; isDone: IsDone; toggle: Toggle; doneThisWeek: (h: HabitWithStats) => number }) {
  const done = habits.filter((h) => isDone(h, today)).length;
  const label = new Date(`${today}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });

  return (
    <Panel id="habits-today" title="Today" subtitle={`${label} · ${done} of ${habits.length} done`}>
      <ul className="grid gap-2 @3xl:grid-cols-2">
        {habits.map((h) => {
          const week = doneThisWeek(h);
          const state = todayState(h, isDone(h, today), week);
          const started = h.startDate <= today;
          return (
            <li key={h.id}>
              <button
                type="button"
                onClick={() => toggle(h, today)}
                disabled={!started}
                aria-pressed={state === "done"}
                className={clsx(
                  "flex w-full items-center gap-3 rounded-[14px] border px-3 py-3 text-left transition-colors disabled:opacity-50",
                  state === "done" ? "border-transparent bg-[var(--tint)]" : "border-line hover:border-line4 hover:bg-surface2"
                )}
                style={{ ["--tint" as string]: habitsTint(12) }}
              >
                <span
                  className={clsx(
                    "flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                    state === "done" ? "border-transparent bg-[var(--domain-habits)] text-on-accent" : state === "met" ? "border-line3 text-t6" : "border-line4 text-transparent"
                  )}
                >
                  <Check size={16} strokeWidth={3} />
                </span>
                <span className="min-w-0 flex-1">
                  <span className={clsx("block truncate text-[14px] font-semibold", state !== "todo" && "text-t4")}>{h.name}</span>
                  <span className="block truncate text-[12px] text-t6">
                    {state === "met" ? `${frequencyLabel(h)} · target met this week` : h.frequency === "daily" ? frequencyLabel(h) : `${frequencyLabel(h)} · ${week} of ${Math.max(1, h.target)} done`}
                  </span>
                </span>
                <Streak value={h.currentStreak} />
              </button>
            </li>
          );
        })}
      </ul>
    </Panel>
  );
}

function Streak({ value }: { value: number }) {
  return (
    <span className={clsx("inline-flex shrink-0 items-center gap-1 text-[12.5px] font-semibold tabular-nums", value > 0 ? "text-amber" : "text-t7")} title={`${value}-day streak`}>
      <Flame size={14} aria-hidden="true" />
      {value}
    </span>
  );
}

function DayDot({ habit, date, today, isDone, toggle, size = "md" }: { habit: HabitWithStats; date: string; today: string; isDone: IsDone; toggle: Toggle; size?: "sm" | "md" }) {
  const done = isDone(habit, date);
  const future = date > today;
  const beforeStart = date < habit.startDate;
  const day = new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });
  return (
    <button
      type="button"
      onClick={() => toggle(habit, date)}
      disabled={future}
      aria-pressed={done}
      aria-label={`${habit.name}, ${day}: ${done ? "done" : "not done"}`}
      title={beforeStart ? "Before this habit started, so it doesn't count" : undefined}
      className={clsx(
        "mx-auto flex items-center justify-center rounded-full border-2 transition-colors",
        size === "md" ? "h-8 w-8" : "h-7 w-7",
        done ? "border-transparent bg-[var(--domain-habits)] text-on-accent" : "border-line3 text-transparent hover:border-[var(--domain-habits)]",
        date === today && !done && "border-[var(--domain-habits)]",
        future && "border-dashed opacity-40 hover:border-line3",
        beforeStart && !future && "opacity-40"
      )}
    >
      <Check size={size === "md" ? 15 : 13} strokeWidth={3} />
    </button>
  );
}

function HabitMenu({ habit, actions }: { habit: HabitWithStats; actions: RowActions }) {
  return (
    <Menu
      align="right"
      floating
      trigger={({ open, toggle }) => (
        <button type="button" onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label={`More actions for ${habit.name}`} className="flex h-8 w-8 items-center justify-center rounded-[9px] text-t6 hover:bg-surface2 hover:text-foreground">
          <MoreHorizontal size={16} />
        </button>
      )}
    >
      {(close) => (
        <>
          <MenuItem onClick={() => (close(), actions.onEdit(habit))}>
            <Pencil size={13} aria-hidden="true" /> Edit
          </MenuItem>
          <MenuItem onClick={() => (close(), actions.onToggleActive(habit))}>
            {habit.is_active ? <Archive size={13} aria-hidden="true" /> : <ArchiveRestore size={13} aria-hidden="true" />}
            {habit.is_active ? "Archive" : "Bring back"}
          </MenuItem>
          <MenuDivider />
          <MenuItem danger onClick={() => (close(), actions.onDelete(habit))}>
            <Trash2 size={13} aria-hidden="true" /> Delete
          </MenuItem>
        </>
      )}
    </Menu>
  );
}

function HabitName({ habit, goalTitle }: { habit: HabitWithStats; goalTitle: Map<string, string> }) {
  const goal = habit.goal_id ? goalTitle.get(habit.goal_id) : undefined;
  return (
    <div className="min-w-0">
      <p className="truncate text-[13.5px] font-semibold">{habit.name}</p>
      <p className="flex min-w-0 items-center gap-1.5 text-[12px] text-t6">
        <span className="shrink-0">{frequencyLabel(habit)}</span>
        {goal && habit.goal_id && (
          <>
            <span aria-hidden="true">·</span>
            <Link href={`/app/goals/${habit.goal_id}`} className="inline-flex min-w-0 items-center gap-1 font-medium text-[var(--domain-goals)] hover:underline">
              <Target size={11} aria-hidden="true" className="shrink-0" />
              <span className="truncate">{goal}</span>
            </Link>
          </>
        )}
      </p>
    </div>
  );
}

function WeekCount({ habit, weekDates, isDone }: { habit: HabitWithStats; weekDates: string[]; isDone: IsDone }) {
  const done = weekDone(habit, (d) => isDone(habit, d), weekDates);
  const goal = weekGoal(habit, weekDates);
  const pct = goal ? Math.min(100, Math.round((done / goal) * 100)) : 0;
  return (
    <div className="flex min-w-[64px] flex-col items-end gap-1">
      <span className="text-[12.5px] font-semibold tabular-nums">
        {done}
        <span className="font-normal text-t6">/{goal}</span>
      </span>
      <span className="h-1 w-14 overflow-hidden rounded-full bg-track">
        <span className="block h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: pct >= 100 ? "var(--green)" : "var(--domain-habits)" }} />
      </span>
    </div>
  );
}

function WeekRows({
  habits,
  weekDates,
  today,
  isDone,
  toggle,
  goalTitle,
  actions,
}: {
  habits: HabitWithStats[];
  weekDates: string[];
  today: string;
  isDone: IsDone;
  toggle: Toggle;
  goalTitle: Map<string, string>;
  actions: RowActions;
}) {
  return (
    <>
      {/* Wide screens: one row per habit. */}
      <div className="hidden overflow-hidden rounded-[14px] border border-line @3xl:block">
        <div className="grid grid-cols-[minmax(0,1fr)_repeat(7,44px)_80px_56px_40px] items-center gap-x-1 border-b border-line bg-surface2 px-3 py-2 text-[11px] font-medium text-t6">
          <span>Habit</span>
          {weekDates.map((d, i) => (
            <span key={d} className={clsx("text-center leading-tight", d === today && "font-semibold text-foreground")}>
              {DAY_NAMES[i]}
              <span className="block tabular-nums text-t7">{Number(d.slice(8))}</span>
            </span>
          ))}
          <span className="text-right">Week</span>
          <span className="text-right">Streak</span>
          <span />
        </div>
        <ul className="divide-y divide-line2">
          {habits.map((h) => (
            <li key={h.id} className="grid grid-cols-[minmax(0,1fr)_repeat(7,44px)_80px_56px_40px] items-center gap-x-1 px-3 py-2">
              <HabitName habit={h} goalTitle={goalTitle} />
              {weekDates.map((d) => (
                <span key={d} className={clsx("flex h-11 items-center rounded-[10px]", d === today && "bg-[var(--tint)]")} style={{ ["--tint" as string]: habitsTint(7) }}>
                  <DayDot habit={h} date={d} today={today} isDone={isDone} toggle={toggle} />
                </span>
              ))}
              <span className="flex justify-end">
                <WeekCount habit={h} weekDates={weekDates} isDone={isDone} />
              </span>
              <span className="flex justify-end">
                <Streak value={h.currentStreak} />
              </span>
              <span className="flex justify-end">
                <HabitMenu habit={h} actions={actions} />
              </span>
            </li>
          ))}
        </ul>
      </div>

      {/* Narrow screens: one card per habit with seven dots. */}
      <ul className="flex flex-col gap-2 @3xl:hidden">
        {habits.map((h) => (
          <li key={h.id} className="rounded-[14px] border border-line p-3">
            <div className="flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <HabitName habit={h} goalTitle={goalTitle} />
              </div>
              <Streak value={h.currentStreak} />
              <HabitMenu habit={h} actions={actions} />
            </div>
            <div className="mt-3 grid grid-cols-7 gap-1">
              {weekDates.map((d, i) => (
                <div key={d} className="flex flex-col items-center gap-1">
                  <span className={clsx("text-[10.5px] font-medium", d === today ? "font-semibold text-foreground" : "text-t7")}>{DAY_LETTERS[i]}</span>
                  <DayDot habit={h} date={d} today={today} isDone={isDone} toggle={toggle} size="sm" />
                </div>
              ))}
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-line2 pt-2 text-[12px] text-t6">
              <span>This week</span>
              <WeekCount habit={h} weekDates={weekDates} isDone={isDone} />
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
