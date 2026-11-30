"use client";

import { useState, type DragEvent, type ReactNode } from "react";
import clsx from "clsx";
import { Plus } from "lucide-react";
import { Badge, priorityTone } from "@/components/ui/badge";
import { DashboardTaskCheckbox } from "./dashboard-task-checkbox";
import { DragHandle } from "./drag-handle";
import { Panel, PanelLink, outlineButton } from "./panel";
import { useCompletedTasks } from "@/lib/hooks/use-completed-tasks";
import { useDragReorder } from "@/lib/hooks/use-drag-reorder";
import { reorderTasks } from "@/lib/actions/tasks";
import type { DashboardData } from "@/lib/dashboard";
import type { TaskPriority } from "@/types/database";

interface TodayTask {
  id: string;
  title: string;
  priority: TaskPriority;
  due_date: string | null;
  category: string | null;
}

const COLLAPSED_COUNT = 8;

function formatDue(date: string | null, today: string) {
  if (!date) return null;
  if (date === today) return "Due today";
  const label = new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", { month: "short", day: "numeric" });
  return date < today ? `Was due ${label}` : `Due ${label}`;
}

function Row({
  task,
  done,
  onDone,
  handle,
  today,
  dragging,
  onDragOver,
}: {
  task: TodayTask;
  done: boolean;
  onDone: () => void;
  handle?: ReactNode;
  today: string;
  dragging?: boolean;
  onDragOver?: (e: DragEvent) => void;
}) {
  const due = formatDue(task.due_date, today);
  const late = !done && !!task.due_date && task.due_date < today;
  return (
    <li onDragOver={onDragOver} className={clsx("group flex items-start gap-1.5 border-b border-line2 py-2 last:border-b-0", dragging && "opacity-40")}>
      {handle ?? <span className="hidden w-4 shrink-0 lg:block" />}
      <DashboardTaskCheckbox taskId={task.id} completed={done} onToggle={onDone} />
      <div className="min-w-0 flex-1 pt-1">
        <p className={clsx("text-[14px] font-medium leading-snug [overflow-wrap:anywhere]", done && "text-t6 line-through")}>{task.title}</p>
        {(due || task.category) && (
          <p className="mt-0.5 text-[12px] text-t6">
            {due && <span className={clsx(late && "font-semibold text-red")}>{due}</span>}
            {due && task.category && " · "}
            {task.category}
          </p>
        )}
      </div>
      <span className="shrink-0 pt-1">
        <Badge tone={priorityTone(task.priority)}>{task.priority}</Badge>
      </span>
    </li>
  );
}

function GroupLabel({ children, tone }: { children: ReactNode; tone?: "danger" }) {
  return (
    <p className={clsx("mb-0.5 text-[11px] font-semibold uppercase tracking-[0.08em]", tone === "danger" ? "text-red" : "text-t5")}>{children}</p>
  );
}

export function TodayWidget({ data, onAddTask, className }: { data: DashboardData; onAddTask: () => void; className?: string }) {
  const { merge, markDone, isDone } = useCompletedTasks<TodayTask>();
  const [showAll, setShowAll] = useState(false);
  const today = data.dates.today; // the server's calendar date in the app's time zone

  const overdueIds = new Set(data.today.overdueTasks.map((t) => t.id));
  const overdue = merge(data.today.overdueTasks).filter((t) => overdueIds.has(t.id));
  const priorityIds = new Set(data.today.priorities.map((t) => t.id));
  const priorities = merge(data.today.priorities).filter((t) => priorityIds.has(t.id) && !overdueIds.has(t.id));

  const { list, draggingId, handleDragStart, handleDragOver, handleDragEnd } = useDragReorder(
    merge(data.today.tasks).filter((t) => !overdueIds.has(t.id)),
    reorderTasks
  );
  // Each task appears once; the full list above still drives the saved order.
  const others = list.filter((t) => !priorityIds.has(t.id));
  const shown = showAll ? others : others.slice(0, COLLAPSED_COUNT);
  const empty = overdue.length + priorities.length + others.length === 0;
  const openCount = new Set([...data.today.tasks, ...data.today.overdueTasks].map((t) => t.id)).size;

  const row = (task: TodayTask) => <Row key={task.id} task={task} today={today} done={isDone(task.id)} onDone={() => markDone(task)} />;

  return (
    <Panel
      id="priorities"
      title="Priorities & tasks"
      subtitle={`${openCount} open${data.today.completedToday ? ` · ${data.today.completedToday} done today` : ""}`}
      className={className}
      actions={
        <>
          <PanelLink href="/app/tasks">All tasks</PanelLink>
          <button type="button" onClick={onAddTask} className={outlineButton}>
            <Plus size={14} /> Task
          </button>
        </>
      }
    >
      {empty ? (
        <div className="flex flex-col items-start gap-2 rounded-[12px] bg-surface2 p-4">
          <p className="text-[13.5px] text-t5">Nothing open. Add the next thing you want to do.</p>
          <button type="button" onClick={onAddTask} className={outlineButton}>
            <Plus size={14} /> Add a task
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-5">
          {overdue.length > 0 && (
            <div>
              <GroupLabel tone="danger">Overdue · {overdue.length}</GroupLabel>
              <ul>{overdue.map(row)}</ul>
            </div>
          )}
          {priorities.length > 0 && (
            <div>
              <GroupLabel>Priorities · {priorities.length}</GroupLabel>
              <ul>{priorities.map(row)}</ul>
            </div>
          )}
          {others.length > 0 && (
            <div>
              <GroupLabel>Everything else · {others.length}</GroupLabel>
              <ul>
                {shown.map((task) => (
                  <Row
                    key={task.id}
                    task={task}
                    today={today}
                    done={isDone(task.id)}
                    onDone={() => markDone(task)}
                    dragging={draggingId === task.id}
                    onDragOver={(e) => handleDragOver(task.id, e)}
                    handle={<DragHandle onDragStart={() => handleDragStart(task.id)} onDragEnd={handleDragEnd} />}
                  />
                ))}
              </ul>
              {others.length > COLLAPSED_COUNT && (
                <button type="button" onClick={() => setShowAll((v) => !v)} aria-expanded={showAll} className={clsx(outlineButton, "mt-2")}>
                  {showAll ? "Show fewer" : `Show all ${others.length}`}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}
