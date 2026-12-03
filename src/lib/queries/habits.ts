import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_TIME_ZONE, addDaysISODate, startOfMonthISODate, startOfYearISODate, todayISODate, zonedDate } from "@/lib/dates";
import { habitCheckIns, percentOf } from "@/lib/dashboard-rules";
import type { Database, Habit } from "@/types/database";

/**
 * Streaks and consistency are computed uniformly from completion *dates*
 * regardless of a habit's frequency (daily or weekly) — a streak is "how
 * many days in a row", full stop. This keeps the calculation single-pathed
 * instead of branching into a daily-vs-weekly scheduling engine, which the
 * spec explicitly asks to avoid. `frequency`/`target` still drive validation
 * and are available for a future, more elaborate scheduler if ever needed.
 */
export function computeStreaks(sortedDatesDesc: string[], todayISO = todayISODate()): { current: number; best: number } {
  if (sortedDatesDesc.length === 0) return { current: 0, best: 0 };

  const dates = [...new Set(sortedDatesDesc)].sort().reverse();
  const dayMs = 24 * 60 * 60 * 1000;
  const toDay = (d: string) => Date.parse(`${d}T00:00:00Z`) / dayMs;

  let best = 1;
  let run = 1;
  for (let i = 1; i < dates.length; i++) {
    if (toDay(dates[i - 1]) - toDay(dates[i]) === 1) {
      run += 1;
    } else {
      best = Math.max(best, run);
      run = 1;
    }
  }
  best = Math.max(best, run);

  const today = toDay(todayISO);
  const mostRecent = toDay(dates[0]);
  let current = 0;
  if (mostRecent === today || mostRecent === today - 1) {
    current = 1;
    for (let i = 1; i < dates.length; i++) {
      if (toDay(dates[i - 1]) - toDay(dates[i]) === 1) current += 1;
      else break;
    }
  }

  return { current, best };
}

export interface HabitWithStats extends Habit {
  /** The calendar date the habit was created, in the time zone: nothing before it counts. */
  startDate: string;
  completedToday: boolean;
  currentStreak: number;
  bestStreak: number;
  weeklyConsistency: number;
  monthlyConsistency: number;
  yearlyConsistency: number;
  completionRate: number;
  /** Completion state for each date in `opts.weekDates`, if passed. */
  weekCompletions: Record<string, boolean>;
  /** Counted check-in dates in the last 30 days, including today. */
  recentDates: string[];
  /** Check-ins done and expected over the last 30 days. */
  last30: { done: number; possible: number };
}

export async function getHabits(
  supabase: SupabaseClient<Database>,
  userId: string,
  opts?: { activeOnly?: boolean; weekDates?: string[]; timeZone?: string }
): Promise<HabitWithStats[]> {
  let query = supabase.from("habits").select("*").eq("user_id", userId);
  if (opts?.activeOnly) query = query.eq("is_active", true);
  query = query.order("created_at", { ascending: true });

  const { data: habits, error } = await query;
  if (error) throw new Error(error.message);
  if (!habits || habits.length === 0) return [];

  const habitIds = habits.map((h) => h.id);
  const { data: completions } = await supabase
    .from("habit_completions")
    .select("habit_id,date,is_completed")
    .eq("user_id", userId)
    .eq("is_completed", true)
    .in("habit_id", habitIds);

  const completionList = (completions ?? []) as { habit_id: string; date: string; is_completed: boolean }[];

  const timeZone = opts?.timeZone ?? DEFAULT_TIME_ZONE;
  const today = todayISODate(timeZone);
  const yearStart = startOfYearISODate(today);
  const monthStart = startOfMonthISODate(today);
  const weekStart = addDaysISODate(-6, today); // the last 7 days including today
  const last30Start = addDaysISODate(-29, today);

  return habits.map((habit) => {
    const startDate = zonedDate(new Date(habit.created_at), timeZone);
    const allDates = completionList.filter((c) => c.habit_id === habit.id).map((c) => c.date);
    // Check-ins dated before the habit existed are kept (the grid shows them, muted) but never counted.
    const dates = allDates.filter((date) => date >= startDate);
    const allSet = new Set(allDates);
    const { current, best } = computeStreaks(dates, today);
    const schedule = { frequency: habit.frequency, target: habit.target, startDate };
    const rate = (from: string) => {
      const { done, possible } = habitCheckIns(schedule, dates, from, today);
      return percentOf(done, possible);
    };

    return {
      ...habit,
      startDate,
      completedToday: allSet.has(today),
      currentStreak: current,
      bestStreak: best,
      weeklyConsistency: rate(weekStart),
      monthlyConsistency: rate(monthStart),
      yearlyConsistency: rate(yearStart),
      completionRate: rate(startDate),
      recentDates: dates.filter((date) => date >= last30Start && date <= today),
      last30: (({ done, possible }) => ({ done, possible }))(habitCheckIns(schedule, dates, last30Start, today)),
      weekCompletions: Object.fromEntries((opts?.weekDates ?? []).map((date) => [date, allSet.has(date)])),
    };
  });
}
