import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getHabits } from "@/lib/queries/habits";
import { HabitsGrid } from "@/components/habits/habits-grid";
import { addDaysISODate, startOfWeekISODate, todayISODate } from "@/lib/dates";

function weekDatesFrom(mondayISO: string): string[] {
  return Array.from({ length: 7 }, (_, i) => addDaysISODate(i, mondayISO));
}

export default async function HabitsPage({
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
  const weekParam = typeof sp.week === "string" && /^\d{4}-\d{2}-\d{2}$/.test(sp.week) ? startOfWeekISODate(sp.week) : undefined;
  const weekStart = weekParam ?? startOfWeekISODate();
  const weekDates = weekDatesFrom(weekStart);

  const [habits, goalsRes] = await Promise.all([
    getHabits(supabase, user.id, { weekDates }),
    supabase.from("goals").select("id,title").eq("user_id", user.id).order("title"),
  ]);

  return <HabitsGrid habits={habits} goals={goalsRes.data ?? []} weekDates={weekDates} weekStart={weekStart} today={todayISODate()} />;
}
