"use client";

import Link from "next/link";
import clsx from "clsx";
import { CalendarClock, ListTodo, Repeat } from "lucide-react";
import { GoalRing, PACE_COLOR, PaceBadge, ProgressControl } from "@/components/goals/goal-bits";
import { financeMotion as styles, order } from "@/components/finance/finance-visuals";
import { tagColor } from "@/lib/tag-color";
import { isActive, longDate, pace, timeLeft } from "@/lib/goal-insights";
import type { GoalWithProgress } from "@/lib/queries/goals";

export function GoalCard({ goal, today, nextTask, index = 0 }: { goal: GoalWithProgress; today: string; nextTask?: string; index?: number }) {
  const p = pace(goal, today);
  const active = isActive(goal);
  return (
    <article style={order(index)} className={clsx(styles.rise, "flex min-w-0 flex-col gap-3 rounded-[18px] border border-line bg-surface p-4 shadow-card transition-colors hover:border-line4", !active && "opacity-80")}>
      <Link href={`/app/goals/${goal.id}`} className="flex items-start gap-3.5">
        <GoalRing value={goal.progress} color={PACE_COLOR[p.pace]} />
        <div className="min-w-0 flex-1">
          <h3 className="line-clamp-2 text-[15px] font-semibold leading-snug tracking-[-0.01em]">{goal.title}</h3>
          {goal.description && <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-t5">{goal.description}</p>}
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <PaceBadge pace={p.pace} expected={p.expected} />
            {goal.category && (
              <span className="text-[12px] font-medium" style={{ color: tagColor(goal.category) }}>
                {goal.category}
              </span>
            )}
          </div>
        </div>
      </Link>

      <dl className="grid gap-1.5 text-[12.5px]">
        <div className="flex items-center gap-2 text-t5">
          <CalendarClock size={14} aria-hidden="true" className="shrink-0 text-t6" />
          <dt className="sr-only">Target</dt>
          <dd className="min-w-0 truncate">
            {goal.target_date ? (
              <>
                <span className={clsx(p.pace === "Overdue" ? "text-red" : "text-t3")}>{active ? timeLeft(goal.target_date, today) : longDate(goal.target_date)}</span>
                {active && <span className="text-t6"> · {longDate(goal.target_date)}</span>}
              </>
            ) : (
              "No target date"
            )}
          </dd>
        </div>
        <div className="flex items-center gap-2 text-t5">
          <ListTodo size={14} aria-hidden="true" className="shrink-0 text-t6" />
          <dt className="sr-only">Next step</dt>
          <dd className="min-w-0 truncate">
            {nextTask ? (
              <>
                <span className="text-t6">Next: </span>
                <span className="text-t3">{nextTask}</span>
              </>
            ) : goal.linkedTasks ? (
              "All linked tasks done"
            ) : (
              "No linked tasks"
            )}
          </dd>
        </div>
        {goal.linkedHabits > 0 && (
          <div className="flex items-center gap-2 text-t5">
            <Repeat size={14} aria-hidden="true" className="shrink-0 text-t6" />
            <dt className="sr-only">Habits</dt>
            <dd>
              {goal.linkedHabits} linked {goal.linkedHabits === 1 ? "habit" : "habits"}
            </dd>
          </div>
        )}
      </dl>

      <div className="mt-auto border-t border-line2 pt-3">
        {goal.source === "manual" && active ? (
          <ProgressControl key={goal.progress} goalId={goal.id} value={goal.progress} />
        ) : (
          <p className="text-[12px] text-t6">{goal.source === "tasks" ? `${goal.progress}% from ${goal.linkedTasks} linked ${goal.linkedTasks === 1 ? "task" : "tasks"}` : `Ended at ${goal.progress}%`}</p>
        )}
      </div>
    </article>
  );
}
