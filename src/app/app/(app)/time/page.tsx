import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getTimeEntries } from "@/lib/queries/time-entries";
import { todayISODate } from "@/lib/dates";
import { TimeBoard } from "@/components/time/time-board";

export default async function TimePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/app/login");
  }

  const [entries, tasksRes] = await Promise.all([
    getTimeEntries(supabase, user.id, {}),
    supabase.from("tasks").select("id,title").eq("user_id", user.id).order("title"),
  ]);

  return <TimeBoard entries={entries} tasks={tasksRes.data ?? []} today={todayISODate()} />;
}
