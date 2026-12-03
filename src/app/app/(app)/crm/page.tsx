import { redirect } from "next/navigation";
import { Handshake } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCrmLeads } from "@/lib/queries/crm-leads";
import { todayISODate } from "@/lib/dates";
import { AdminBody, AdminHeader, AdminPage } from "@/components/admin/admin-ui";
import { CrmBoard } from "@/components/crm/crm-board";

export default async function CrmPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/app/login");
  }

  const leads = await getCrmLeads(supabase, user.id);

  return (
    <AdminPage>
      <AdminHeader icon={Handshake} title="CRM" description="Your outreach, from the first message to a won client." />
      <AdminBody>
        <CrmBoard leads={leads} today={todayISODate()} />
      </AdminBody>
    </AdminPage>
  );
}
