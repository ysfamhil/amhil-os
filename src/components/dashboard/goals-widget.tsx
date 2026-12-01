"use client";

import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Plus } from "lucide-react";
import { DragHandle } from "./drag-handle";
import { Panel, PanelLink, Pips, outlineButton } from "./panel";
import { useDragReorder } from "@/lib/hooks/use-drag-reorder";
import { reorderGoals } from "@/lib/actions/goals";
import type { DashboardData } from "@/lib/dashboard";

export function GoalsWidget({ data, onAddGoal, className }: { data: DashboardData; onAddGoal: () => void; className?: string }) {
  const router = useRouter();
  const { list: goals, draggingId, handleDragStart, handleDragOver, handleDragEnd } = useDragReorder(data.goals.activeList, reorderGoals);

  return (
    <Panel
      id="goals"
      title="Goals"
      subtitle={`${data.goals.active} active`}
      className={className}
      actions={
        <>
          <PanelLink href="/app/goals">All goals</PanelLink>
          <button type="button" onClick={onAddGoal} className={outlineButton}>
            <Plus size={14} /> Goal
          </button>
        </>
      }
    >
      {goals.length === 0 ? (
        <p className="rounded-[12px] bg-surface2 p-4 text-[13.5px] text-t5">No active goals yet.</p>
      ) : (
        <ul className="border-t border-line">
          {goals.map((goal) => (
            <li
              key={goal.id}
              onDragOver={(e) => handleDragOver(goal.id, e)}
              className={clsx("group flex items-center gap-1 border-b border-line2 last:border-b-0", draggingId === goal.id && "opacity-40")}
            >
              <DragHandle onDragStart={() => handleDragStart(goal.id)} onDragEnd={handleDragEnd} />
              <button type="button" onClick={() => router.push(`/app/goals/${goal.id}`)} className="flex min-w-0 flex-1 items-center gap-3 py-2.5 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block text-[13.5px] font-medium leading-snug [overflow-wrap:anywhere]">{goal.title}</span>
                  <span className="block text-[12px] text-t6">
                    {goal.status}
                    {goal.category && ` · ${goal.category}`}
                    {goal.target_date && ` · by ${goal.target_date}`}
                  </span>
                </span>
                <Pips value={goal.progress} />
                <span className="w-10 shrink-0 text-right text-[13px] font-semibold tabular-nums">{goal.progress}%</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
