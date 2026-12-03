import { redirect } from "next/navigation";
import { BookOpen } from "lucide-react";
import { AdminBody, AdminHeader, AdminPage } from "@/components/admin/admin-ui";
import { createClient } from "@/lib/supabase/server";
import { getJournalDates, getJournalEntry, getJournalList } from "@/lib/queries/journal";
import { JournalBoard } from "@/components/journal/journal-board";
import { todayISODate } from "@/lib/dates";
import { isValidISODate } from "@/lib/journal";

function param(value: string | string[] | undefined): string | undefined {
  return typeof value === "string" && value ? value : undefined;
}

export default async function JournalPage({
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
  const serverToday = todayISODate();
  const dateParam = param(sp.date);
  const explicitDate = isValidISODate(dateParam);
  const selectedDate = explicitDate ? dateParam : serverToday;

  const q = param(sp.q);
  const from = isValidISODate(param(sp.from)) ? param(sp.from) : undefined;
  const to = isValidISODate(param(sp.to)) ? param(sp.to) : undefined;

  const [entry, items, entryDates] = await Promise.all([
    getJournalEntry(supabase, user.id, selectedDate),
    getJournalList(supabase, user.id, { q, from, to }),
    getJournalDates(supabase, user.id),
  ]);

  return (
    <AdminPage>
      <AdminHeader icon={BookOpen} title="Journal" description="A private place to record your days and what you learn from them." />
      <AdminBody>
      <JournalBoard
        selectedDate={selectedDate}
        serverToday={serverToday}
        explicitDate={explicitDate}
        entry={entry}
        items={items}
        entryDates={entryDates}
        filters={{ q: q ?? "", from: from ?? "", to: to ?? "" }}
      />
      </AdminBody>
    </AdminPage>
  );
}
