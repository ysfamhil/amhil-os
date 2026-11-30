import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { getDashboardData } from "@/lib/dashboard";
import { OverviewClient } from "@/components/dashboard/overview-client";
import { runAutomationChecks } from "@/lib/automation";
import { getJournalSummary } from "@/lib/queries/journal";
import { orNull } from "@/lib/safe-query";
import { DEFAULT_TIME_ZONE, todayISODate, zonedHour } from "@/lib/dates";

// One time zone for every date on this screen (a per-user preference would be read here).
const timeZone = DEFAULT_TIME_ZONE;

function greeting() {
  const hour = zonedHour(new Date(), timeZone);
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function fullDate() {
  return new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", timeZone });
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/app/login");
  }

  const [data, , profileRes, goalsRes, tasksRes, journal] = await Promise.all([
    getDashboardData(supabase, user.id, timeZone),
    runAutomationChecks(supabase, user.id),
    supabase.from("profiles").select("full_name").eq("id", user.id).maybeSingle(),
    supabase.from("goals").select("id,title").eq("user_id", user.id).order("title"),
    supabase.from("tasks").select("id,title").eq("user_id", user.id).order("title"),
    // Optional strip: a Journal failure must never take down the Overview page.
    orNull("journal summary", () => getJournalSummary(supabase, user.id, todayISODate(timeZone))),
  ]);

  const firstName = profileRes.data?.full_name?.trim().split(" ")[0];

  return (
    <OverviewClient
      data={data}
      goalOptions={goalsRes.data ?? []}
      taskOptions={tasksRes.data ?? []}
      journal={journal}
      subtitle={`${greeting()}${firstName ? `, ${firstName}` : ""} · ${fullDate()}`}
    />
  );
}
