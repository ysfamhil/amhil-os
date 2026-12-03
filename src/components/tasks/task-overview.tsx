"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Check, CircleCheckBig } from "lucide-react";
import { Panel } from "@/components/dashboard/panel";
import { Tile, financeMotion as styles, order } from "@/components/finance/finance-visuals";
import { setTaskStatus, updateTask } from "@/lib/actions/tasks";
import { tagColor } from "@/lib/tag-color";
import { addDays, daysOverdue, focusList, isClosed, nextWeek, weeklyDone } from "@/lib/task-insights";
import type { Task } from "@/types/database";

const PRIORITY_COLOR: Record<string, string> = { Urgent: "var(--red)", High: "var(--amber)", Medium: "var(--t6)", Low: "var(--t8)" };

/** The four numbers at the top of Tasks. `doneDates` are the local dates tasks were completed on. */
export function TaskTiles({ tasks, doneDates, today }: { tasks: Task[]; doneDates: string[]; today: string }) {
  const open = tasks.filter((t) => !isClosed(t));
  const dueToday = open.filter((t) => t.due_date === today).length;
  const overdue = open.filter((t) => t.due_date !== null && t.due_date < today);
  const oldest = overdue.reduce((m, t) => Math.max(m, daysOverdue(t.due_date, today)), 0);
  const weeks = weeklyDone(doneDates, today, 8);
  const thisWeek = weeks[weeks.length - 1];
  const lastWeek = weeks[weeks.length - 2];
  const noDate = open.filter((t) => !t.due_date).length;
  const doneToday = doneDates.filter((d) => d === today).length;

  return (
    <div className="grid grid-cols-2 gap-3 @3xl:gap-4 @4xl:grid-cols-4">
      <Tile index={0} label="Due today" color="var(--domain-tasks)" spark={[]} note={dueToday ? (doneToday ? `${doneToday} done today already` : "Let's get them done") : doneToday ? `${doneToday} done today` : "Nothing due today"}>
        {dueToday}
      </Tile>
      <Tile index={1} label="Overdue" color="var(--red)" spark={[]} note={overdue.length ? `Oldest is ${oldest} ${oldest === 1 ? "day" : "days"} late` : "You're all caught up"}>
        {overdue.length}
      </Tile>
      <Tile index={2} label="Done this week" color="var(--green)" spark={weeks} note={lastWeek ? `${lastWeek} last week` : thisWeek ? "A good start" : "Tick one off to start"}>
        {thisWeek}
      </Tile>
      <Tile index={3} label="Open" color="var(--domain-goals)" spark={[]} note={noDate ? `${noDate} with no due date` : "All have a due date"}>
        {open.length}
      </Tile>
    </div>
  );
}

/** Today's and overdue tasks, with one-tap rescheduling so the pile can be cleared fast. */
export function TaskFocus({ tasks, today, onDone, onOpen }: { tasks: Task[]; today: string; onDone: (task: Task) => void; onOpen: (task: Task) => void }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  // Changes made here show at once, before the refreshed server list arrives.
  const [local, setLocal] = useState<Map<string, Partial<Task>>>(new Map());
  const patch = (id: string, p: Partial<Task> | null) =>
    setLocal((m) => {
      const n = new Map(m);
      if (p) n.set(id, p);
      else n.delete(id);
      return n;
    });
  const current = tasks.map((t) => (local.has(t.id) ? { ...t, ...local.get(t.id) } : t));
  const list = focusList(current, today);
  const total = current.filter((t) => !isClosed(t) && t.due_date !== null && t.due_date <= today).length;

  async function move(task: Task, due: string) {
    setBusy(task.id);
    patch(task.id, { due_date: due });
    try {
      await updateTask(task.id, { due_date: due });
      router.refresh();
    } catch {
      patch(task.id, null);
    } finally {
      setBusy(null);
    }
  }

  async function complete(task: Task) {
    setBusy(task.id);
    onDone(task);
    patch(task.id, { status: "Done" });
    try {
      await setTaskStatus(task.id, "Done");
      router.refresh();
    } catch {
      patch(task.id, null);
    } finally {
      setBusy(null);
    }
  }

  return (
    <Panel id="task-focus" title="Focus" subtitle={total ? `Due today and overdue · ${total}${total > list.length ? `, showing ${list.length}` : ""}` : "Due today and overdue"}>
      {list.length === 0 ? (
        <div className="flex items-center gap-3 rounded-[14px] bg-surface2 px-4 py-4">
          <CircleCheckBig size={20} aria-hidden="true" className="shrink-0 text-green" />
          <div>
            <p className="text-[13.5px] font-semibold">All clear</p>
            <p className="text-[12.5px] text-t5">Nothing is due today or late. Pick something from the list when you&apos;re ready.</p>
          </div>
        </div>
      ) : (
        <ul className="divide-y divide-line2 overflow-hidden rounded-[14px] border border-line">
          {list.map((t, i) => {
            const late = daysOverdue(t.due_date, today);
            const btn = "h-7 rounded-[8px] px-2 text-[11.5px] font-semibold text-t4 transition-colors hover:bg-surface3 hover:text-foreground disabled:opacity-40";
            return (
              <li key={t.id} style={order(i)} className={clsx(styles.appear, "flex flex-wrap items-center gap-x-3 gap-y-1.5 px-3 py-2.5")}>
                <button
                  type="button"
                  onClick={() => complete(t)}
                  disabled={busy === t.id}
                  aria-label={`Mark "${t.title}" done`}
                  className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[7px] border border-line4 text-transparent transition-colors hover:border-green hover:text-green"
                >
                  <Check size={12} strokeWidth={3} />
                </button>
                <button type="button" onClick={() => onOpen(t)} className="w-[calc(100%-2rem)] min-w-0 text-left @2xl:w-auto @2xl:flex-1">
                  <span className="flex items-center gap-2">
                    <span aria-hidden="true" title={t.priority} className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: PRIORITY_COLOR[t.priority] }} />
                    <span className="truncate text-[13.5px] font-medium">{t.title}</span>
                  </span>
                  <span className="mt-0.5 flex items-center gap-1.5 pl-4 text-[12px]">
                    <span className={late ? "font-medium text-red" : "text-[var(--domain-tasks)]"}>{late ? `${late} ${late === 1 ? "day" : "days"} late` : "Due today"}</span>
                    {t.category && <span style={{ color: tagColor(t.category) }}>· {t.category}</span>}
                  </span>
                </button>
                <span className="ml-8 flex shrink-0 items-center gap-0.5 rounded-[10px] bg-surface2 p-0.5 @2xl:ml-0">
                  {late > 0 && (
                    <button type="button" disabled={busy === t.id} onClick={() => move(t, today)} className={btn}>
                      Today
                    </button>
                  )}
                  <button type="button" disabled={busy === t.id} onClick={() => move(t, addDays(today, 1))} className={btn}>
                    Tomorrow
                  </button>
                  <button type="button" disabled={busy === t.id} onClick={() => move(t, nextWeek(today))} className={btn}>
                    Next week
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
