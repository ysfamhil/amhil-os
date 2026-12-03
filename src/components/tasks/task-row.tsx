"use client";

import { useState } from "react";
import { Check, Pencil, MoreHorizontal } from "lucide-react";
import clsx from "clsx";
import { Menu, MenuItem, MenuDivider } from "@/components/ui/menu";
import { setTaskStatus } from "@/lib/actions/tasks";
import { tagColor } from "@/lib/tag-color";
import { dueLabel } from "@/lib/task-insights";
import type { Task, TaskStatus } from "@/types/database";

const STATUS_OPTIONS: TaskStatus[] = ["Backlog", "Todo", "In Progress", "Waiting", "Done", "Cancelled"];

const PRIORITY_COLOR: Record<Task["priority"], string> = { Urgent: "var(--red)", High: "var(--amber)", Medium: "var(--t6)", Low: "var(--t8)" };

function durationLabel(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function TaskRow({
  task,
  subtaskProgress,
  minutesLogged,
  completed,
  onToggleComplete,
  onEdit,
  onRequestDelete,
  onStatusChanged,
  today,
}: {
  today: string;
  task: Task;
  subtaskProgress?: { completed: number; total: number };
  minutesLogged?: number;
  completed: boolean;
  onToggleComplete: () => void;
  onEdit: () => void;
  onRequestDelete: () => void;
  onStatusChanged: (status: TaskStatus) => void;
}) {
  const [pending, setPending] = useState(false);
  const isDone = completed || task.status === "Done";
  const isOverdue = !isDone && task.due_date !== null && task.due_date < today && task.status !== "Cancelled";


  async function handleCheckboxClick() {
    if (isDone || pending) return;
    setPending(true);
    onToggleComplete();
    try {
      await setTaskStatus(task.id, "Done");
    } finally {
      setPending(false);
    }
  }

  async function handleStatusPick(status: TaskStatus, close: () => void) {
    close();
    onStatusChanged(status);
    await setTaskStatus(task.id, status);
  }

  return (
    <div className="group flex min-h-[56px] items-center gap-3 px-3 py-2 transition-colors hover:bg-surface2/70">
      <button
        type="button"
        onClick={handleCheckboxClick}
        disabled={isDone || pending}
        aria-label={isDone ? "Task done" : "Mark task done"}
        className={clsx(
          "flex h-5 w-5 shrink-0 items-center justify-center rounded-[7px] border transition-colors disabled:cursor-default",
          isDone ? "border-transparent bg-green" : "border-line4 hover:border-green"
        )}
      >
        {isDone && <Check size={13} strokeWidth={3} className="text-on-accent" />}
      </button>

      <button type="button" onClick={onEdit} className="flex min-w-0 flex-1 flex-col items-start justify-center text-left">
        <span className="flex w-full min-w-0 items-center gap-2">
          <span aria-hidden="true" title={`${task.priority} priority`} className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: PRIORITY_COLOR[task.priority] }} />
          <span className={clsx("truncate text-[13.5px] font-medium", isDone && "text-t6 line-through")}>{task.title}</span>
          {subtaskProgress && subtaskProgress.total > 0 && (
            <span className="flex shrink-0 items-center gap-1.5">
              <span className="h-1 w-[34px] overflow-hidden rounded-full bg-track">
                <span
                  className="block h-full rounded-full bg-[var(--domain-tasks)]"
                  style={{ width: `${Math.round((subtaskProgress.completed / subtaskProgress.total) * 100)}%` }}
                />
              </span>
              <span className="text-[11px] tabular-nums text-t6">
                {subtaskProgress.completed}/{subtaskProgress.total}
              </span>
            </span>
          )}
        </span>
        <span className="mt-0.5 flex w-full min-w-0 items-center gap-1.5 pl-4 text-[12px] text-t6">
          {task.category && (
            <span className="shrink-0 font-medium" style={{ color: tagColor(task.category) }}>
              {task.category}
            </span>
          )}
          {(task.priority === "Urgent" || task.priority === "High") && (
            <span className="shrink-0" style={{ color: PRIORITY_COLOR[task.priority] }}>
              {task.category && "· "}
              {task.priority}
            </span>
          )}
          {minutesLogged !== undefined && minutesLogged > 0 && <span className="shrink-0 tabular-nums">· {durationLabel(minutesLogged)} logged</span>}
          {task.notes && <span className="truncate text-t7">· {task.notes}</span>}
        </span>
      </button>

      {/* Hidden until hover only where there is a mouse; always shown on touch screens and phones. */}
      <div className="flex shrink-0 items-center gap-0.5 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100 has-[[aria-expanded=true]]:opacity-100 sm:[@media(hover:hover)]:opacity-0">
        <button
          type="button"
          onClick={onEdit}
          aria-label="Edit task"
          className="hidden h-7 w-7 sm:flex items-center justify-center rounded-[8px] text-t6 hover:bg-surface3 hover:text-foreground"
        >
          <Pencil size={13} />
        </button>
        <Menu
          align="right"
          floating
          trigger={({ open, toggle }) => (
            <button
              type="button"
              onClick={toggle}
              aria-haspopup="menu"
              aria-expanded={open}
              aria-label="More actions"
              className="flex h-7 w-7 items-center justify-center rounded-[8px] text-t6 hover:bg-surface3 hover:text-foreground"
            >
              <MoreHorizontal size={14} />
            </button>
          )}
        >
          {(close) => (
            <>
              {STATUS_OPTIONS.filter((s) => s !== task.status).map((s) => (
                <MenuItem key={s} onClick={() => handleStatusPick(s, close)}>
                  Mark as {s}
                </MenuItem>
              ))}
              <MenuDivider />
              <MenuItem
                danger
                onClick={() => {
                  close();
                  onRequestDelete();
                }}
              >
                Delete
              </MenuItem>
            </>
          )}
        </Menu>
      </div>

      {task.due_date && (
        <span className={clsx("w-[72px] shrink-0 text-right text-[12px] font-medium tabular-nums", isDone ? "text-t7" : isOverdue ? "text-red" : task.due_date === today ? "text-[var(--domain-tasks)]" : "text-t5")}>
          {dueLabel(task.due_date, today)}
        </span>
      )}
    </div>
  );
}
