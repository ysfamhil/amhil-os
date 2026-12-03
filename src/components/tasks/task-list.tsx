import { TaskRow } from "./task-row";
import { groupTasks, type TaskGroup } from "@/lib/task-insights";
import type { SubtaskProgress } from "@/lib/queries/tasks";
import type { Task, TaskStatus } from "@/types/database";

const GROUP_COLOR: Record<TaskGroup, string> = {
  Overdue: "var(--red)",
  Today: "var(--domain-tasks)",
  Tomorrow: "var(--domain-goals)",
  "This week": "var(--domain-time)",
  Later: "var(--t5)",
  "No date": "var(--t6)",
  Done: "var(--green)",
};

function GroupHeader({ label, color, count }: { label: string; color: string; count: number }) {
  return (
    <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-line2 bg-surface px-3 py-2">
      <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
      <span className="text-[12px] font-semibold" style={{ color }}>
        {label}
      </span>
      <span className="text-[11.5px] tabular-nums text-t6">{count}</span>
    </div>
  );
}

export function TaskList({
  tasks,
  grouped,
  subtaskProgress,
  timeLogged,
  isDone,
  onToggleComplete,
  onEdit,
  onRequestDelete,
  onStatusChanged,
  today,
}: {
  today: string;
  tasks: Task[];
  grouped: boolean;
  subtaskProgress: Record<string, SubtaskProgress>;
  timeLogged: Record<string, number>;
  isDone: (id: string) => boolean;
  onToggleComplete: (task: Task) => void;
  onEdit: (task: Task) => void;
  onRequestDelete: (task: Task) => void;
  onStatusChanged: (task: Task, status: TaskStatus) => void;
}) {
  function renderRow(task: Task) {
    return (
      <TaskRow
        key={task.id}
        today={today}
        task={task}
        subtaskProgress={subtaskProgress[task.id]}
        minutesLogged={timeLogged[task.id]}
        completed={isDone(task.id)}
        onToggleComplete={() => onToggleComplete(task)}
        onEdit={() => onEdit(task)}
        onRequestDelete={() => onRequestDelete(task)}
        onStatusChanged={(status) => onStatusChanged(task, status)}
      />
    );
  }

  if (!grouped) {
    return (
      <div className="divide-y divide-line2 overflow-hidden rounded-[18px] border border-line bg-surface shadow-card">{tasks.map(renderRow)}</div>
    );
  }

  const groups = groupTasks(tasks, today);

  return (
    <div className="overflow-hidden rounded-[18px] border border-line bg-surface shadow-card">
      {groups.map((group) => (
        <section key={group.group} aria-label={group.group} className="border-b border-line2 last:border-b-0">
          <GroupHeader label={group.group} color={GROUP_COLOR[group.group]} count={group.tasks.length} />
          <div className="divide-y divide-line2">{group.tasks.map(renderRow)}</div>
        </section>
      ))}
    </div>
  );
}
