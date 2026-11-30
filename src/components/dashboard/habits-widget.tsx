"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import clsx from "clsx";
import { Check, Flame, Plus } from "lucide-react";
import { setHabitCompletion } from "@/lib/actions/habits";
import { Panel, PanelLink, outlineButton } from "./panel";
import type { DashboardData } from "@/lib/dashboard";

function DayDot({
  habitId,
  label,
  date,
  completed,
  isToday,
  beforeStart,
}: {
  habitId: string;
  label: string;
  date: string;
  completed: boolean;
  isToday: boolean;
  /** A day before the habit was created: shown muted, not counted and not editable here. */
  beforeStart: boolean;
}) {
  const router = useRouter();
  const [pending, setPending] = useState(false);

  async function toggle() {
    setPending(true);
    try {
      await setHabitCompletion(habitId, date, !completed);
      router.refresh();
    } finally {
      setPending(false);
    }
  }

  if (beforeStart) {
    return (
      <span
        title={`${date}: before this habit was created, not counted`}
        aria-label={`${label}, ${date}: before this habit was created`}
        className="flex min-h-9 items-center justify-center"
      >
        <span className={clsx("flex h-6 w-6 items-center justify-center rounded-[8px] border border-dashed border-line2 opacity-60", completed ? "text-t6" : "text-t7")}>
          {completed ? <Check size={12} strokeWidth={2.5} /> : <span className="h-px w-2 bg-current" />}
        </span>
      </span>
    );
  }

  return (
    <button
      type="button"
      onClick={toggle}
      disabled={pending}
      aria-pressed={completed}
      aria-label={`${label}, ${date}: ${completed ? "done, mark not done" : "mark done"}`}
      className={clsx("group/day flex min-h-9 items-center justify-center disabled:opacity-50", isToday && "bg-surface2")}
    >
      <span
        className={clsx(
          "flex h-6 w-6 items-center justify-center rounded-[8px] border transition-colors",
          completed ? "bg-accent text-on-accent" : isToday ? "border-line5 group-hover/day:bg-a16" : "border-line3 group-hover/day:border-line5"
        )}
        style={completed ? { borderColor: "color-mix(in srgb, var(--accent-ink) 45%, transparent)" } : undefined}
      >
        {completed && <Check size={13} strokeWidth={3} />}
      </span>
    </button>
  );
}

export function HabitsWidget({ data, onAddHabit, className }: { data: DashboardData; onAddHabit: () => void; className?: string }) {
  // The same last 7 days as the time card, today last; the server's date, not the browser's UTC date.
  const today = data.dates.today;
  const { weekDates, list } = data.habitsWeek;

  return (
    <Panel
      id="habits"
      title="Habits"
      subtitle={list.length ? `${data.habitsToday.completed} of ${data.habitsToday.total} done today` : undefined}
      className={className}
      actions={
        <>
          <PanelLink href="/app/habits">All habits</PanelLink>
          <button type="button" onClick={onAddHabit} className={outlineButton}>
            <Plus size={14} /> Habit
          </button>
        </>
      }
    >
      {list.length === 0 ? (
        <div className="flex flex-col items-start gap-2 rounded-[12px] bg-surface2 p-4">
          <p className="text-[13.5px] text-t5">No active habits yet.</p>
          <button type="button" onClick={onAddHabit} className={outlineButton}>
            <Plus size={14} /> Add a habit
          </button>
        </div>
      ) : (
        <div>
          <div aria-hidden="true" className="grid grid-cols-7">
            {weekDates.map((date) => {
              const d = new Date(`${date}T00:00:00`);
              return (
                <span
                  key={date}
                  className={clsx("rounded-t-[10px] py-1 text-center text-[11px] font-semibold leading-tight", date === today ? "bg-surface2 text-foreground" : "text-t6")}
                >
                  {d.toLocaleDateString("en-GB", { weekday: "narrow" })}
                  <span className="block font-normal tabular-nums">{d.getDate()}</span>
                </span>
              );
            })}
          </div>
          <ul>
            {list.map((habit) => (
              <li key={habit.id} className="border-t border-line2 pt-2">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 text-[13.5px] font-medium leading-snug [overflow-wrap:anywhere]">{habit.name}</p>
                  <span
                    title={`Current streak: ${habit.currentStreak} ${habit.currentStreak === 1 ? "day" : "days"} · best: ${habit.bestStreak}`}
                    className="flex shrink-0 items-center gap-1 text-[12px] font-semibold text-t4"
                  >
                    <Flame size={13} className={habit.currentStreak > 0 ? "text-amber" : "text-t7"} />
                    {habit.currentStreak}
                    <span className="font-normal text-t6">· best {habit.bestStreak}</span>
                  </span>
                </div>
                <div className="grid grid-cols-7">
                  {weekDates.map((date) => (
                    <DayDot
                      key={date}
                      habitId={habit.id}
                      label={habit.name}
                      date={date}
                      completed={habit.weekCompletions[date] ?? false}
                      isToday={date === today}
                      beforeStart={date < habit.startDate}
                    />
                  ))}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Panel>
  );
}
