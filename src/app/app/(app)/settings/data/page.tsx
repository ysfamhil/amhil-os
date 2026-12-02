import Link from "next/link";
import { redirect } from "next/navigation";
import { DatabaseBackup, Settings } from "lucide-react";
import { getSessionProfile } from "@/lib/auth";
import { getWorkspaceCounts } from "@/lib/queries/workspace";
import { WORKSPACE_GROUPS, sumCounts } from "@/lib/workspace-tables";
import { Panel, outlineButton } from "@/components/dashboard/panel";
import { AdminBody, AdminHeader, AdminPage, AdminRow, StatTile, Unavailable, fillPanel } from "@/components/admin/admin-ui";
import { CsvExports, FullBackupCard } from "@/components/settings/data-export";
import { DataImport } from "@/components/settings/data-import";
import { BackupChecklist } from "@/components/settings/backup-checklist";
import { DangerZone } from "@/components/settings/danger-zone";

/** Data & Backup: what is in this workspace, how to take it out, put it back, or clear it. */
export default async function DataSettingsPage() {
  const session = await getSessionProfile();
  if (!session) redirect("/app/login");
  const { counts, missing } = await getWorkspaceCounts(session.supabase);
  const total = sumCounts(counts);
  const partial = missing.length > 0;
  const tiles = ["planning", "habits", "writing", "money", "clients"].map((key) => WORKSPACE_GROUPS.find((g) => g.key === key)!);

  return (
    <AdminPage>
      <AdminHeader
        icon={DatabaseBackup}
        title="Data & Backup"
        description="You should always be able to take your data somewhere else."
        actions={
          <Link href="/app/settings" className={`${outlineButton} min-h-9`}>
            <Settings size={15} /> Settings
          </Link>
        }
      />
      <AdminBody>
        <div className="grid grid-cols-2 gap-2.5 @xl:grid-cols-3 @3xl:gap-4 @5xl:grid-cols-6">
          <StatTile index={0} label="Records in your workspace" value={total} note={partial ? "Some tables could not be counted" : "Across all 24 tables"} />
          {tiles.map((g, i) => (
            <StatTile key={g.key} index={i + 1} label={g.label} value={sumCounts(counts, g.tables)} note={`${g.tables.length} ${g.tables.length === 1 ? "table" : "tables"}`} />
          ))}
        </div>
        {partial && <Unavailable>These could not be counted just now: {missing.join(", ")}. Totals shown are at least this much.</Unavailable>}

        <AdminRow columns="@4xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]" fill>
          <Panel className={fillPanel} id="full-backup" title="Full backup" subtitle="JSON · everything, including links between records">
            <FullBackupCard counts={counts} partial={partial} />
          </Panel>
          <Panel className={fillPanel} id="restore" title="Restore" subtitle="From a full backup, into an empty workspace">
            <DataImport />
          </Panel>
        </AdminRow>

        <Panel id="csv" title="Spreadsheets" subtitle="One CSV per module, for Excel, Numbers or Google Sheets. Not for restoring.">
          <CsvExports counts={counts} />
        </Panel>

        <AdminRow>
          <Panel className={fillPanel} id="strategy" title="Backup checklist" subtitle="What keeps your data safe">
            <BackupChecklist />
          </Panel>
          <Panel className={fillPanel} id="danger" title="Danger zone" subtitle="Permanent, for this workspace only">
            <DangerZone total={total} partial={partial} />
          </Panel>
        </AdminRow>
      </AdminBody>
    </AdminPage>
  );
}
