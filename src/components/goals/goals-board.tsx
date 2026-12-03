"use client";

import { useState } from "react";
import { useSearchParams } from "next/navigation";
import clsx from "clsx";
import { Plus, Target } from "lucide-react";
import { AdminBody, AdminHeader, AdminPage } from "@/components/admin/admin-ui";
import { Tile } from "@/components/finance/finance-visuals";
import { GoalCard } from "@/components/goals/goal-card";
import { GoalFormModal } from "@/components/goals/goal-form-modal";
import { EmptyState } from "@/components/ui/empty-state";
import { isActive, pace } from "@/lib/goal-insights";
import type { GoalWithProgress } from "@/lib/queries/goals";

type Filter = "active" | "completed" | "all";

export function GoalsBoard({ goals, today, nextTasks }: { goals: GoalWithProgress[]; today: string; nextTasks: Record<string, string> }) {
  const searchParams = useSearchParams();
  const [modalOpen, setModalOpen] = useState(() => searchParams.get("new") === "1");
  const [formKey, setFormKey] = useState(0);
  const [filter, setFilter] = useState<Filter>("active");

  const active = goals.filter(isActive);
  const paces = active.map((g) => pace(g, today).pace);
  const onTrack = paces.filter((p) => p === "On track" || p === "Ahead").length;
  const behind = paces.filter((p) => p === "Behind" || p === "Overdue").length;
  const completed = goals.filter((g) => g.status === "Completed");
  const avg = active.length ? Math.round(active.reduce((t, g) => t + g.progress, 0) / active.length) : 0;

  const shown = filter === "active" ? active : filter === "completed" ? goals.filter((g) => !isActive(g)) : goals;
  // Behind and overdue goals first, then the nearest target.
  const rank = (g: GoalWithProgress) => ({ Overdue: 0, Behind: 1, "On track": 2, Ahead: 3, "No target": 4, Done: 5, Cancelled: 6 })[pace(g, today).pace];
  const sorted = [...shown].sort((a, b) => rank(a) - rank(b) || (a.target_date ?? "9999").localeCompare(b.target_date ?? "9999"));

  function openNew() {
    setFormKey((k) => k + 1);
    setModalOpen(true);
  }

  return (
    <AdminPage>
      <AdminHeader
        icon={Target}
        title="Goals"
        description="Measurable outcomes, connected to the work behind them."
        actions={
          <button type="button" onClick={openNew} className="inline-flex h-9 items-center gap-1.5 rounded-[11px] bg-accent px-3 text-[13px] font-semibold text-on-accent shadow-card hover:opacity-90">
            <Plus size={15} aria-hidden="true" /> New goal
          </button>
        }
      />
      <AdminBody>
        {goals.length === 0 ? (
          <EmptyState
            icon={Target}
            title="No goals yet"
            description="Set a goal with a target date and connect it to the tasks that move it forward. You'll see if you're on track."
            action={
              <button type="button" onClick={openNew} className="inline-flex h-9 items-center gap-1.5 rounded-[11px] bg-accent px-3 text-[13px] font-semibold text-on-accent">
                <Plus size={15} aria-hidden="true" /> New goal
              </button>
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 @3xl:gap-4 @4xl:grid-cols-4">
              <Tile index={0} label="Active" color="var(--domain-goals)" spark={[]} note={active.length ? `Average ${avg}% done` : "Nothing in progress"}>
                {active.length}
              </Tile>
              <Tile index={1} label="On track" color="var(--green)" spark={[]} note={active.length ? `${onTrack} of ${active.length} keeping pace` : "–"}>
                {onTrack}
              </Tile>
              <Tile index={2} label="Behind" color="var(--amber)" spark={[]} note={behind ? "Worth a look this week" : "Nothing falling behind"}>
                {behind}
              </Tile>
              <Tile index={3} label="Completed" color="var(--domain-tasks)" spark={[]} note={completed.length ? "Goals you finished" : "Your first is coming"}>
                {completed.length}
              </Tile>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div role="radiogroup" aria-label="Show" className="flex rounded-[11px] bg-surface2 p-0.5">
                {(
                  [
                    { key: "active", label: "Active", count: active.length },
                    { key: "completed", label: "Finished", count: goals.length - active.length },
                    { key: "all", label: "All", count: goals.length },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.key}
                    type="button"
                    role="radio"
                    aria-checked={filter === f.key}
                    onClick={() => setFilter(f.key)}
                    className={clsx("inline-flex h-8 items-center gap-1.5 rounded-[9px] px-3 text-[12.5px] font-medium transition-colors", filter === f.key ? "bg-surface text-foreground shadow-card" : "text-t5 hover:text-foreground")}
                  >
                    {f.label} <span className="tabular-nums text-[11px] text-t6">{f.count}</span>
                  </button>
                ))}
              </div>
              <p className="text-[12px] text-t6">Behind and late goals come first.</p>
            </div>

            {sorted.length === 0 ? (
              <p className="rounded-[16px] border border-dashed border-line3 py-10 text-center text-[13px] text-t5">{filter === "active" ? "No active goals. Start one, or reopen a finished goal." : "Nothing finished yet."}</p>
            ) : (
              <div className="grid grid-cols-1 gap-3 @3xl:grid-cols-2 @3xl:gap-4 @6xl:grid-cols-3">
                {sorted.map((goal, i) => (
                  <GoalCard key={goal.id} goal={goal} today={today} nextTask={nextTasks[goal.id]} index={i} />
                ))}
              </div>
            )}
          </>
        )}

        <GoalFormModal key={formKey} open={modalOpen} onClose={() => setModalOpen(false)} />
      </AdminBody>
    </AdminPage>
  );
}
