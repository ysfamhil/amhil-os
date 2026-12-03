import { redirect } from "next/navigation";
import { StickyNote } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getNotes } from "@/lib/queries/notes";
import { todayISODate } from "@/lib/dates";
import { AdminBody, AdminHeader, AdminPage } from "@/components/admin/admin-ui";
import { NotesWorkspace } from "@/components/notes/notes-workspace";

export default async function NotesPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/app/login");
  }

  const notes = await getNotes(supabase, user.id);

  return (
    <AdminPage>
      <AdminHeader icon={StickyNote} title="Notes" description="Anything worth keeping. It saves as you type." />
      <AdminBody>
        <NotesWorkspace notes={notes} today={todayISODate()} />
      </AdminBody>
    </AdminPage>
  );
}
