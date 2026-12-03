"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import clsx from "clsx";
import { ArrowLeft, Check, Pencil, Trash2 } from "lucide-react";
import { Panel, PanelLink } from "@/components/dashboard/panel";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { GoalFormModal } from "@/components/goals/goal-form-modal";
import { GoalRing, PACE_COLOR, PaceBadge, ProgressControl } from "@/components/goals/goal-bits";
import { EntityNotes } from "@/components/notes/entity-notes";
import { deleteGoal } from "@/lib/actions/goals";
import { setTaskStatus } from "@/lib/actions/tasks";
import { tagColor } from "@/lib/tag-color";
import { dueLabel } from "@/lib/task-insights";
import { elapsed, isActive, longDate, pace, timeLeft, startOf } from "@/lib/goal-insights";
import type { GoalDetail } from "@/lib/queries/goals";
import type { Task } from "@/types/database";

export function GoalDetailClient({ goal, today }: { goal: GoalDetail; today: string }) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [editKey, setEditKey] = useState(0);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [done, setDone] = useState<Record<string, boolean>>({});

  const p = pace(goal, today);
  const active = isActive(goal);
  const color = PACE_COLOR[p.pace];
  const e = elapsed(goal, today);
  const isDone = (t: Task) => done[t.id] ?? t.status === "Done";
  const tasks = [...goal.tasks].sort((a, b) => Number(isDone(a)) - Number(isDone(b)) || (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999"));
  const openCount = tasks.filter((t) => !isDone(t) && t.status !== "Cancelled").length;

  async function toggle(task: Task) {
    const next = !isDone(task);
    setDone((d) => ({ ...d, [task.id]: next }));
    try {
      await setTaskStatus(task.id, next ? "Done" : "Todo");
      router.refresh();
    } catch {
      setDone((d) => ({ ...d, [task.id]: !next }));
    }
  }

  const paceText: Record<string, string> = {
    Ahead: `You're ahead: about ${p.expected}% of the time has passed and you're at ${goal.progress}%.`,
    "On track": `Right on pace: about ${p.expected}% of the time has passed.`,
    Behind: `A little behind: about ${p.expected}% of the time has passed and you're at ${goal.progress}%.`,
    Overdue: "The target date has passed. Finish it, move the date, or close the goal.",
    "No target": "Add a target date to see if you're on track.",
    Done: "Finished. Nice work.",
    Cancelled: "This goal was cancelled.",
  };

  return (
    <div className="@container mx-auto flex w-full max-w-[1440px] flex-col gap-3 @3xl:gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/app/goals" className="inline-flex h-8 items-center gap-1.5 rounded-[9px] px-2 text-[12.5px] font-semibold text-t5 hover:bg-surface2 hover:text-foreground">
          <ArrowLeft size={14} aria-hidden="true" /> Goals
        </Link>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => {
              setEditKey((k) => k + 1);
              setEditOpen(true);
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-[11px] bg-surface2 px-3 text-[13px] font-semibold text-t3 hover:text-foreground"
          >
            <Pencil size={14} aria-hidden="true" /> Edit
          </button>
          <button type="button" onClick={() => setDeleteOpen(true)} aria-label="Delete goal" className="inline-flex h-9 w-9 items-center justify-center rounded-[11px] bg-surface2 text-t5 hover:bg-r13 hover:text-red">
            <Trash2 size={15} />
          </button>
        </div>
      </div>

      <section className="rounded-[20px] border border-line bg-surface p-5 shadow-card @3xl:p-6" style={{ boxShadow: `inset 0 3px 0 0 ${color}` }}>
        <div className="flex flex-col gap-5 @3xl:flex-row @3xl:items-center">
          <GoalRing value={goal.progress} color={color} size={112} stroke={10} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <PaceBadge pace={p.pace} expected={p.expected} />
              {goal.category && (
                <span className="text-[12.5px] font-medium" style={{ color: tagColor(goal.category) }}>
                  {goal.category}
                </span>
              )}
              <span className="text-[12.5px] text-t6">· {goal.status}</span>
            </div>
            <h1 className="mt-2 text-[24px] font-bold leading-tight tracking-[-0.025em] @3xl:text-[28px]">{goal.title}</h1>
            {goal.description && <p className="mt-1.5 max-w-[70ch] text-[13.5px] leading-relaxed text-t4">{goal.description}</p>}
            <p className="mt-2 text-[13px] text-t5">{paceText[p.pace]}</p>
          </div>
        </div>

        {goal.target_date && (
          <div className="mt-5">
            <div className="relative h-2 rounded-full bg-track">
              <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${goal.progress}%`, backgroundColor: color }} />
              {e !== null && active && (
                <span aria-hidden="true" className="absolute -top-1 h-4 w-0.5 rounded-full bg-foreground" style={{ left: `calc(${e * 100}% - 1px)` }} title="Today" />
              )}
            </div>
            <div className="mt-2 flex items-center justify-between gap-3 text-[12px] text-t6">
              <span>
                Started <span className="text-t4">{longDate(startOf(goal))}</span>
              </span>
              {e !== null && active && <span className="hidden text-t5 @xl:inline">Today · {Math.round(e * 100)}% of the time</span>}
              <span className="text-right">
                Target <span className="text-t4">{longDate(goal.target_date)}</span>
                {active && <span className={p.pace === "Overdue" ? "text-red" : ""}> · {timeLeft(goal.target_date, today)}</span>}
              </span>
            </div>
          </div>
        )}

        <div className="mt-5 border-t border-line2 pt-4">
          {goal.source === "manual" ? (
            active ? (
              <div className="flex flex-col gap-2 @3xl:flex-row @3xl:items-center @3xl:gap-4">
                <span className="shrink-0 text-[12.5px] font-medium text-t4">Update progress</span>
                <ProgressControl key={goal.progress} goalId={goal.id} value={goal.progress} />
              </div>
            ) : (
              <p className="text-[12.5px] text-t5">Ended at {goal.progress}%.</p>
            )
          ) : (
            <p className="text-[12.5px] text-t5">
              Progress comes from linked tasks: {goal.tasks.filter((t) => t.status === "Done").length} of {goal.tasks.length} done.
            </p>
          )}
        </div>
      </section>

      <div className="flex flex-col gap-3 @3xl:gap-4 @4xl:grid @4xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] @4xl:items-start">
        <Panel id="goal-tasks" title="Tasks" subtitle={goal.tasks.length ? `${openCount} open · ${goal.tasks.length - openCount} done` : "Link tasks to this goal from the task form"} actions={<PanelLink href="/app/tasks">All tasks</PanelLink>}>
          {tasks.length === 0 ? (
            <p className="rounded-[14px] bg-surface2 px-4 py-5 text-center text-[13px] text-t5">No tasks linked yet. Linked tasks drive the progress automatically.</p>
          ) : (
            <ul className="divide-y divide-line2 overflow-hidden rounded-[14px] border border-line">
              {tasks.map((t) => {
                const finished = isDone(t);
                const late = !finished && t.due_date !== null && t.due_date < today;
                return (
                  <li key={t.id} className="flex items-center gap-3 px-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => toggle(t)}
                      aria-pressed={finished}
                      aria-label={finished ? `Mark "${t.title}" not done` : `Mark "${t.title}" done`}
                      className={clsx("flex h-5 w-5 shrink-0 items-center justify-center rounded-[7px] border transition-colors", finished ? "border-transparent bg-green text-on-accent" : "border-line4 text-transparent hover:border-green hover:text-green")}
                    >
                      <Check size={12} strokeWidth={3} />
                    </button>
                    <span className={clsx("min-w-0 flex-1 truncate text-[13.5px]", finished && "text-t6 line-through")}>{t.title}</span>
                    {t.due_date && <span className={clsx("shrink-0 text-[12px] tabular-nums", late ? "text-red" : "text-t6")}>{dueLabel(t.due_date, today)}</span>}
                  </li>
                );
              })}
            </ul>
          )}
        </Panel>

        <Panel id="goal-habits" title="Habits" subtitle={goal.habits.length ? `${goal.habits.length} linked` : "Habits that build toward this goal"} actions={<PanelLink href="/app/habits">All habits</PanelLink>}>
          {goal.habits.length === 0 ? (
            <p className="rounded-[14px] bg-surface2 px-4 py-5 text-center text-[13px] text-t5">No habits linked yet.</p>
          ) : (
            <ul className="divide-y divide-line2 overflow-hidden rounded-[14px] border border-line">
              {goal.habits.map((h) => (
                <li key={h.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-[13.5px]">
                  <span className={clsx("min-w-0 truncate", !h.is_active && "text-t6")}>{h.name}</span>
                  <span className="shrink-0 text-[12px] text-t6">
                    {h.target}× {h.frequency.toLowerCase()}
                    {!h.is_active && " · paused"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <section className="rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5">
        <EntityNotes goalId={goal.id} goalLabel={goal.title} />
      </section>

      <GoalFormModal key={editKey} open={editOpen} onClose={() => setEditOpen(false)} goal={goal} />

      <ConfirmDialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        title="Delete goal"
        description={`Delete "${goal.title}"? Linked tasks and habits stay and just become unlinked.`}
        onConfirm={async () => {
          await deleteGoal(goal.id);
          router.push("/app/goals");
          router.refresh();
        }}
      />
    </div>
  );
}
