/*
 * The 24 workspace tables (everything a backup holds and a reset clears), with readable labels and the
 * group each belongs to on the Data & Backup page. Plain constants: no imports, so client components and
 * Node's test runner can load it.
 */

export const WORKSPACE_GROUPS = [
  { key: "planning", label: "Planning", tables: ["tasks", "subtasks", "tags", "task_tags", "projects", "project_milestones", "goals"] },
  { key: "habits", label: "Habits", tables: ["habits", "habit_completions"] },
  { key: "time", label: "Time", tables: ["time_entries"] },
  { key: "learning", label: "Learning", tables: ["learning_areas", "learning_topics", "learning_sessions"] },
  { key: "writing", label: "Notes & journal", tables: ["notes", "journal_entries"] },
  { key: "money", label: "Money", tables: ["income", "expenses", "emergency_fund", "emergency_fund_transactions"] },
  { key: "clients", label: "Clients & CRM", tables: ["clients", "leads", "crm_leads"] },
  { key: "activity", label: "Activity", tables: ["timeline_events", "notifications"] },
] as const;

export type WorkspaceTable = (typeof WORKSPACE_GROUPS)[number]["tables"][number];

export const WORKSPACE_TABLES: WorkspaceTable[] = WORKSPACE_GROUPS.flatMap((g) => [...g.tables]);

export const TABLE_LABEL: Record<WorkspaceTable, string> = {
  tasks: "Tasks",
  subtasks: "Subtasks",
  tags: "Tags",
  task_tags: "Task tags",
  projects: "Projects",
  project_milestones: "Project milestones",
  goals: "Goals",
  habits: "Habits",
  habit_completions: "Habit check-ins",
  time_entries: "Time entries",
  learning_areas: "Learning areas",
  learning_topics: "Learning topics",
  learning_sessions: "Learning sessions",
  notes: "Notes",
  journal_entries: "Journal entries",
  income: "Income",
  expenses: "Expenses",
  emergency_fund: "Emergency funds",
  emergency_fund_transactions: "Fund transactions",
  clients: "Clients",
  leads: "Legacy leads",
  crm_leads: "CRM leads",
  timeline_events: "Timeline events",
  notifications: "Notifications",
};

/** A readable name for any table a backup or a reset reports, including ones this list does not know. */
export function tableLabel(table: string): string {
  return (TABLE_LABEL as Record<string, string>)[table] ?? table.replaceAll("_", " ").replace(/^\w/, (c) => c.toUpperCase());
}

export type WorkspaceCountMap = Partial<Record<WorkspaceTable, number>>;

export function sumCounts(counts: Record<string, number | undefined>, tables?: readonly string[]): number {
  return (tables ?? Object.keys(counts)).reduce((total, t) => total + (counts[t] ?? 0), 0);
}

/** "Last full backup" is remembered in this browser only (localStorage), under this key. */
export const LAST_BACKUP_KEY = "amhil-last-full-backup";
