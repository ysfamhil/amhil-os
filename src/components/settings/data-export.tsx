"use client";

import { useState } from "react";
import clsx from "clsx";
import {
  Briefcase, CheckSquare, Clock, Download, FileJson, FolderKanban, GraduationCap, Handshake, History, Loader2, NotebookPen,
  Receipt, Repeat, Target, TrendingUp, Users, type LucideIcon,
} from "lucide-react";
import { exportEntityCSV } from "@/lib/actions/export";
import { CSV_ENTITIES, type CSVEntity } from "@/lib/export-entities";
import { WORKSPACE_GROUPS, sumCounts, type WorkspaceCountMap, type WorkspaceTable } from "@/lib/workspace-tables";
import { CountUp, When } from "@/components/admin/admin-ui";
import { primaryButton } from "./settings-ui";
import { rememberBackup, useLastBackup } from "./last-backup";

function downloadText(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

const ENTITIES: Record<CSVEntity, { label: string; table: WorkspaceTable; icon: LucideIcon }> = {
  tasks: { label: "Tasks", table: "tasks", icon: CheckSquare },
  projects: { label: "Projects", table: "projects", icon: FolderKanban },
  goals: { label: "Goals", table: "goals", icon: Target },
  learning: { label: "Learning", table: "learning_topics", icon: GraduationCap },
  habits: { label: "Habits", table: "habits", icon: Repeat },
  time: { label: "Time entries", table: "time_entries", icon: Clock },
  clients: { label: "Clients", table: "clients", icon: Briefcase },
  leads: { label: "Legacy leads", table: "leads", icon: Users },
  crm: { label: "CRM leads", table: "crm_leads", icon: Handshake },
  income: { label: "Income", table: "income", icon: TrendingUp },
  expenses: { label: "Expenses", table: "expenses", icon: Receipt },
  notes: { label: "Notes", table: "notes", icon: NotebookPen },
  timeline: { label: "Timeline", table: "timeline_events", icon: History },
};

type Feedback = { error: boolean; text: string } | null;

/** The full JSON backup: what it holds, the button, and when this browser last downloaded one. */
export function FullBackupCard({ counts, partial }: { counts: WorkspaceCountMap; partial: boolean }) {
  const [pending, setPending] = useState(false);
  const [feedback, setFeedback] = useState<Feedback>(null);
  const last = useLastBackup();
  const total = sumCounts(counts);

  async function handleFullJSON() {
    setFeedback(null);
    setPending(true);
    try {
      const response = await fetch("/app/settings/data/backup", { redirect: "error", cache: "no-store" });
      if (!response.ok) {
        const result = await response.json() as { error?: string };
        setFeedback({ error: true, text: result.error ?? "Could not export the workspace." });
        return;
      }
      const json = await response.text();
      downloadText("amhil-os-export.json", json, "application/json");
      rememberBackup();
      if (response.headers.get("X-Workspace-Backup-Warnings") === "1") {
        setFeedback({ error: false, text: "Some historical links were unavailable. The backup lists those changes." });
      }
    } catch {
      setFeedback({ error: true, text: "Could not export the workspace." });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[13px] bg-accent text-on-accent">
          <FileJson size={20} aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="text-[14px] font-semibold">One file with everything</p>
          <p className="text-[12.5px] text-t5">Every record and the links between them, ready to restore into an empty workspace.</p>
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {WORKSPACE_GROUPS.map((g) => {
          const n = sumCounts(counts, g.tables);
          return (
            <li key={g.key} className="rounded-[12px] border border-line bg-surface2 px-3 py-2">
              <span className="block truncate text-[11.5px] text-t5">{g.label}</span>
              <span className={clsx("block text-[17px] font-semibold tabular-nums", n === 0 && "text-t6")}><CountUp value={n} /></span>
            </li>
          );
        })}
      </ul>

      <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2">
        <button type="button" onClick={handleFullJSON} disabled={pending} className={primaryButton}>
          {pending ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
          {pending ? "Preparing…" : `Download full backup · ${total} records${partial ? "+" : ""}`}
        </button>
        <span className="text-[12.5px] text-t5">
          Last downloaded in this browser:{" "}
          <b className="font-semibold text-foreground">{last === undefined ? "…" : last ? <When iso={last} /> : "never"}</b>
        </span>
      </div>
      {feedback && <p role={feedback.error ? "alert" : "status"} className={clsx("text-[13px]", feedback.error ? "text-red" : "text-amber")}>{feedback.text}</p>}
    </div>
  );
}

/** One card per CSV export, with how many rows it will contain. */
export function CsvExports({ counts }: { counts: WorkspaceCountMap }) {
  const [pending, setPending] = useState<CSVEntity | null>(null);
  const [feedback, setFeedback] = useState<Feedback>(null);

  async function handleCSV(entity: CSVEntity) {
    setFeedback(null);
    setPending(entity);
    try {
      const { filename, csv } = await exportEntityCSV(entity);
      downloadText(filename, csv, "text/csv");
    } catch (err) {
      setFeedback({ error: true, text: err instanceof Error ? err.message : "Could not export the CSV." });
    } finally {
      setPending(null);
    }
  }

  return (
    <>
      <ul className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 @3xl:grid-cols-3 @5xl:grid-cols-4">
        {CSV_ENTITIES.map((entity) => {
          const { label, table, icon: Icon } = ENTITIES[entity];
          const rows = counts[table];
          const empty = rows === 0;
          return (
            <li key={entity} className="flex items-center gap-3 rounded-[14px] border border-line bg-surface p-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-surface3 text-t3">
                <Icon size={16} aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-semibold">{label}</span>
                <span className="block text-[12px] text-t5">{rows === undefined ? "Count unavailable" : empty ? "Nothing to export" : `${rows} ${rows === 1 ? "row" : "rows"}`}</span>
              </span>
              <button
                type="button"
                onClick={() => handleCSV(entity)}
                disabled={pending !== null || empty}
                aria-label={`Download ${label} as CSV`}
                className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[10px] border border-line3 px-2.5 text-[12.5px] font-semibold text-t2 transition-colors hover:bg-surface2 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
              >
                {pending === entity ? <Loader2 size={13} className="animate-spin" /> : <Download size={13} />} CSV
              </button>
            </li>
          );
        })}
      </ul>
      {feedback && <p role="alert" className="mt-3 text-[13px] text-red">{feedback.text}</p>}
    </>
  );
}
