"use client";

import { useState } from "react";
import clsx from "clsx";
import { Check } from "lucide-react";
import { setTaskStatus } from "@/lib/actions/tasks";

export function DashboardTaskCheckbox({
  taskId,
  completed,
  onToggle,
}: {
  taskId: string;
  completed: boolean;
  onToggle: () => void;
}) {
  const [pending, setPending] = useState(false);

  async function markDone() {
    if (completed || pending) return;
    onToggle();
    setPending(true);
    try {
      await setTaskStatus(taskId, "Done");
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      type="button"
      onClick={markDone}
      disabled={pending || completed}
      aria-label={completed ? "Task done" : "Mark task done"}
      className="group/check flex h-7 w-7 shrink-0 items-center justify-center rounded-lg"
    >
      <span
        className={clsx(
          "flex h-[18px] w-[18px] items-center justify-center rounded-[6px] border transition-colors",
          completed ? "border-accent-ink bg-accent" : "border-line5 group-hover/check:border-accent-ink group-hover/check:bg-a16"
        )}
        style={completed ? { borderColor: "var(--accent-ink)" } : undefined}
      >
        {completed && <Check size={12} strokeWidth={3} className="text-on-accent" />}
      </span>
    </button>
  );
}
