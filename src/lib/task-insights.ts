/* Tasks helpers: pure functions, no imports, so they run anywhere and in tests. Dates are YYYY-MM-DD. */

export interface TaskLike {
  id: string;
  status: string;
  priority: string;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
}

export type TaskGroup = "Overdue" | "Today" | "Tomorrow" | "This week" | "Later" | "No date" | "Done";
export const GROUP_ORDER: TaskGroup[] = ["Overdue", "Today", "Tomorrow", "This week", "Later", "No date", "Done"];

const DAY = 86_400_000;
const RANK: Record<string, number> = { Urgent: 0, High: 1, Medium: 2, Low: 3 };

export function addDays(iso: string, n: number): string {
  return new Date(Date.parse(`${iso}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
}

export function weekStart(iso: string): string {
  const dow = new Date(`${iso}T00:00:00Z`).getUTCDay();
  return addDays(iso, -((dow + 6) % 7));
}

/** Monday of next week. */
export function nextWeek(today: string): string {
  return addDays(weekStart(today), 7);
}

export const isClosed = (t: { status: string }) => t.status === "Done" || t.status === "Cancelled";

/** Where a task sits in the list: closed tasks go to Done; open ones by due date (the week ends on Sunday). */
export function groupOf(t: TaskLike, today: string): TaskGroup {
  if (isClosed(t)) return "Done";
  if (!t.due_date) return "No date";
  if (t.due_date < today) return "Overdue";
  if (t.due_date === today) return "Today";
  if (t.due_date === addDays(today, 1)) return "Tomorrow";
  if (t.due_date <= addDays(weekStart(today), 6)) return "This week";
  return "Later";
}

/** Tasks in list groups, in GROUP_ORDER, empty groups left out. Order inside a group is kept. */
export function groupTasks<T extends TaskLike>(tasks: T[], today: string): { group: TaskGroup; tasks: T[] }[] {
  const map = new Map<TaskGroup, T[]>();
  for (const t of tasks) map.set(groupOf(t, today), [...(map.get(groupOf(t, today)) ?? []), t]);
  return GROUP_ORDER.filter((g) => map.has(g)).map((g) => ({ group: g, tasks: map.get(g)! }));
}

/** A short due label: Today, Tomorrow, Yesterday, a weekday within the next week, or "27 Nov" (with the year when it differs). */
export function dueLabel(due: string | null, today: string): string {
  if (!due) return "";
  if (due === today) return "Today";
  if (due === addDays(today, 1)) return "Tomorrow";
  if (due === addDays(today, -1)) return "Yesterday";
  const d = new Date(`${due}T12:00:00Z`);
  if (due > today && due <= addDays(today, 6)) return d.toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
  const label = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  return due.slice(0, 4) === today.slice(0, 4) ? label : `${label} ${due.slice(0, 4)}`;
}

/** Whole days a task is overdue (0 when it isn't). */
export function daysOverdue(due: string | null, today: string): number {
  if (!due || due >= today) return 0;
  return Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${due}T00:00:00Z`)) / DAY);
}

/** What to look at now: open tasks due today (by priority), then overdue ones, oldest first. */
export function focusList<T extends TaskLike>(tasks: T[], today: string, limit = 5): T[] {
  const due = (t: T) => (t.due_date === today ? "0" : `1${t.due_date}`);
  return tasks
    .filter((t) => !isClosed(t) && t.due_date !== null && t.due_date <= today)
    .sort((a, b) => due(a).localeCompare(due(b)) || (RANK[a.priority] ?? 9) - (RANK[b.priority] ?? 9) || a.created_at.localeCompare(b.created_at))
    .slice(0, limit);
}

/** Tasks completed per week for the `n` weeks ending with the current one, oldest first. `doneDates` are local YYYY-MM-DD. */
export function weeklyDone(doneDates: string[], today: string, n: number): number[] {
  const first = addDays(weekStart(today), -7 * (n - 1));
  const out = Array<number>(n).fill(0);
  for (const d of doneDates) {
    if (d < first || d > addDays(weekStart(today), 6)) continue;
    out[Math.floor((Date.parse(`${d}T00:00:00Z`) - Date.parse(`${first}T00:00:00Z`)) / (7 * DAY))] += 1;
  }
  return out;
}

/** Open tasks due after today and within the next `days` days, soonest first, then by priority. */
export function upcoming<T extends TaskLike>(tasks: T[], today: string, days = 7): T[] {
  const end = addDays(today, days);
  return tasks
    .filter((t) => !isClosed(t) && t.due_date !== null && t.due_date > today && t.due_date <= end)
    .sort((a, b) => a.due_date!.localeCompare(b.due_date!) || (RANK[a.priority] ?? 9) - (RANK[b.priority] ?? 9));
}
