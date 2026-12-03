"use client";

import { useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { Clock, Pencil, Plus, Search, Trash2, X } from "lucide-react";
import { AdminBody, AdminHeader, AdminPage } from "@/components/admin/admin-ui";
import { Panel } from "@/components/dashboard/panel";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { Tile, financeMotion as styles, order } from "@/components/finance/finance-visuals";
import { TimeEntryFormModal, type TaskOption } from "@/components/time/time-entry-form-modal";
import { CategoryBar, WeekChart, categoryColor } from "@/components/time/time-visuals";
import { deleteTimeEntry } from "@/lib/actions/time-entries";
import { DEFAULT_TIME_ZONE } from "@/lib/dates";
import { formatDuration, formatSignedDuration } from "@/lib/duration";
import { addDays, bestDay, byCategory, categoryOf, dailyTotals, dayLabel, groupByDay, inPeriod, usualWeek, weekDays, weekStart, weeklyTotals, type Period } from "@/lib/time-insights";
import type { TimeEntryWithRelations } from "@/lib/queries/time-entries";
import type { TimeEntry } from "@/types/database";

const DEFAULT_CATEGORIES = ["Work", "Learning", "Personal", "Other"];
const PERIODS: { key: Period; label: string }[] = [
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
  { key: "all", label: "All" },
];

const sum = (rows: { duration_minutes: number }[]) => rows.reduce((t, r) => t + r.duration_minutes, 0);
/** "09:30" in the app's time zone, so server and browser render the same text. */
const clock = (t: string | null) => (t ? new Date(t).toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit", timeZone: DEFAULT_TIME_ZONE }) : null);

export function TimeBoard({ entries, tasks, today }: { entries: TimeEntryWithRelations[]; tasks: TaskOption[]; today: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [modalOpen, setModalOpen] = useState(() => searchParams.get("new") === "1");
  const [editing, setEditing] = useState<TimeEntry | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [deleting, setDeleting] = useState<TimeEntryWithRelations | null>(null);
  const [period, setPeriod] = useState<Period>("week");
  const [category, setCategory] = useState("");
  const [query, setQuery] = useState("");

  const categories = useMemo(() => [...new Set([...DEFAULT_CATEGORIES, ...entries.map(categoryOf).filter((c) => c !== "Uncategorized")])], [entries]);

  // Headline numbers
  const todayMin = sum(entries.filter((e) => e.date === today));
  const todayCount = entries.filter((e) => e.date === today).length;
  const weekMin = sum(entries.filter((e) => inPeriod(e.date, "week", today)));
  const usual = usualWeek(entries, today);
  const monthRows = entries.filter((e) => inPeriod(e.date, "month", today));
  const monthMin = sum(monthRows);
  const monthDays = new Set(monthRows.map((e) => e.date)).size;
  const best = bestDay(entries);
  const week = weekDays(entries, today);

  const periodRows = entries.filter((e) => inPeriod(e.date, period, today));
  const cats = byCategory(periodRows);
  const periodLabel = PERIODS.find((p) => p.key === period)!.label;

  const q = query.trim().toLowerCase();
  const shown = periodRows.filter((e) => (!category || categoryOf(e) === category) && (!q || `${e.description ?? ""} ${e.tasks?.title ?? ""} ${e.category ?? ""}`.toLowerCase().includes(q)));
  const days = groupByDay(shown);
  const filtered = Boolean(category || q);

  function openNew() {
    setEditing(null);
    setFormKey((k) => k + 1);
    setModalOpen(true);
  }

  const weekNote =
    usual === null ? (weekMin ? "Your first tracked week" : "Nothing logged yet") : weekMin === usual ? "Right on your usual week" : `${formatSignedDuration(weekMin - usual)} vs your usual ${formatDuration(usual)}`;

  return (
    <AdminPage>
      <AdminHeader
        icon={Clock}
        title="Timesheet"
        description="Where your hours go, day by day."
        actions={
          <button type="button" onClick={openNew} className="inline-flex h-9 items-center gap-1.5 rounded-[11px] bg-accent px-3 text-[13px] font-semibold text-on-accent shadow-card hover:opacity-90">
            <Plus size={15} aria-hidden="true" /> Log time
          </button>
        }
      />
      <AdminBody>
        {entries.length === 0 ? (
          <EmptyState
            icon={Clock}
            title="No time logged yet"
            description="Log what you worked on and for how long. Your week, your categories and your best days will show up here."
            action={
              <button type="button" onClick={openNew} className="inline-flex h-9 items-center gap-1.5 rounded-[11px] bg-accent px-3 text-[13px] font-semibold text-on-accent">
                <Plus size={15} aria-hidden="true" /> Log time
              </button>
            }
          />
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 @3xl:gap-4 @4xl:grid-cols-4">
              <Tile index={0} label="Today" color="var(--domain-time)" spark={dailyTotals(entries, today, 14)} note={todayCount ? `${todayCount} ${todayCount === 1 ? "entry" : "entries"}` : "Nothing logged yet"}>
                {formatDuration(todayMin)}
              </Tile>
              <Tile index={1} label="This week" color="var(--domain-tasks)" spark={weeklyTotals(entries, today, 8)} note={weekNote}>
                {formatDuration(weekMin)}
              </Tile>
              <Tile index={2} label="This month" color="var(--domain-learning)" spark={dailyTotals(entries, today, Number(today.slice(8, 10)))} note={monthDays ? `Across ${monthDays} ${monthDays === 1 ? "day" : "days"}` : "Nothing logged yet"}>
                {formatDuration(monthMin)}
              </Tile>
              <Tile index={3} label="Best day" color="var(--green)" spark={dailyTotals(entries, today, 30)} note={best ? dayLabel(best.date, today) : "Log time to set one"}>
                {best ? formatDuration(best.minutes) : "–"}
              </Tile>
            </div>

            <div className="flex flex-col gap-3 @3xl:gap-4 @4xl:grid @4xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] @4xl:items-stretch">
              <Panel
                id="time-week"
                title="This week"
                subtitle={`${dayLabel(weekStart(today), today)} – ${dayLabel(addDays(weekStart(today), 6), today)} · ${formatDuration(weekMin)}`}
                className="flex h-full flex-col"
              >
                <WeekChart days={week} today={today} />
              </Panel>
              <Panel id="time-categories" title="By category" subtitle={`${periodLabel} · ${formatDuration(sum(periodRows))}`} className="flex h-full flex-col">
                {cats.length === 0 ? (
                  <p className="flex flex-1 items-center justify-center py-6 text-center text-[13px] text-t5">Nothing logged {period === "week" ? "this week" : period === "month" ? "this month" : "yet"}.</p>
                ) : (
                  <div className="flex flex-col gap-3.5">
                    {cats.map((c, i) => (
                      <CategoryBar key={c.category} name={c.category} minutes={c.minutes} share={c.share} index={i} />
                    ))}
                  </div>
                )}
              </Panel>
            </div>

            <Panel
              id="time-entries"
              title="Entries"
              subtitle={`${shown.length} ${shown.length === 1 ? "entry" : "entries"} · ${formatDuration(sum(shown))}`}
              actions={
                <div role="radiogroup" aria-label="Period" className="flex rounded-[10px] bg-surface2 p-0.5">
                  {PERIODS.map((p) => (
                    <button
                      key={p.key}
                      type="button"
                      role="radio"
                      aria-checked={period === p.key}
                      onClick={() => setPeriod(p.key)}
                      className={clsx("h-7 rounded-[8px] px-2.5 text-[12px] font-medium transition-colors", period === p.key ? "bg-surface text-foreground shadow-card" : "text-t5 hover:text-foreground")}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              }
            >
              <div className="mb-3 flex flex-wrap items-center gap-2">
                <label className="relative min-w-[180px] flex-1">
                  <span className="sr-only">Search entries</span>
                  <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-t6" />
                  <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search what you worked on" className="h-9 w-full rounded-[11px] bg-surface2 pl-9 pr-8 text-[13px] placeholder:text-t7" />
                  {query && (
                    <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-t6 hover:text-foreground">
                      <X size={13} />
                    </button>
                  )}
                </label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Filter by category" className="h-9 rounded-[11px] bg-surface2 px-3 text-[13px] font-medium outline-none">
                  <option value="">All categories</option>
                  {[...categories, ...(entries.some((e) => !e.category?.trim()) ? ["Uncategorized"] : [])].map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              {days.length === 0 ? (
                <div className="flex flex-col items-center gap-1.5 rounded-[14px] border border-dashed border-line3 px-4 py-10 text-center">
                  <p className="text-[13.5px] font-semibold">{filtered ? "No entries match" : `Nothing logged ${period === "week" ? "this week" : "this month"}`}</p>
                  {filtered ? (
                    <button type="button" onClick={() => { setQuery(""); setCategory(""); }} className="text-[12.5px] font-semibold text-t4 underline underline-offset-2 hover:text-foreground">
                      Clear search and category
                    </button>
                  ) : (
                    <button type="button" onClick={() => setPeriod("all")} className="text-[12.5px] font-semibold text-t4 underline underline-offset-2 hover:text-foreground">
                      Show all entries
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-4">
                  {days.map((d, gi) => (
                    <section key={d.date} aria-label={dayLabel(d.date, today)} style={order(gi)} className={styles.appear}>
                      <h3 className="mb-1 flex items-center gap-2 px-1 text-[12px] font-semibold text-t4">
                        {dayLabel(d.date, today)}
                        <span className="h-px flex-1 bg-line2" />
                        <span className="tabular-nums text-t3">{formatDuration(d.total)}</span>
                      </h3>
                      <ul className="divide-y divide-line2 overflow-hidden rounded-[14px] border border-line">
                        {d.rows.map((e) => {
                          const cat = categoryOf(e);
                          const from = clock(e.start_time);
                          const to = clock(e.end_time);
                          return (
                            <li key={e.id} className="group flex items-center gap-3 px-3 py-2.5 hover:bg-surface2/60">
                              <span aria-hidden="true" className="h-8 w-1 shrink-0 rounded-full" style={{ backgroundColor: categoryColor(cat) }} />
                              <div className="min-w-0 flex-1">
                                <p className="truncate text-[13.5px] font-medium">{e.description || e.tasks?.title || cat}</p>
                                <p className="mt-0.5 flex min-w-0 items-center gap-1.5 truncate text-[12px] text-t6">
                                  <span>{cat}</span>
                                  {e.tasks && e.description && <span className="truncate">· {e.tasks.title}</span>}
                                  {from && <span className="tabular-nums">· {to ? `${from}–${to}` : from}</span>}
                                </p>
                              </div>
                              <span className="shrink-0 text-[13.5px] font-semibold tabular-nums">{formatDuration(e.duration_minutes)}</span>
                              <span className="flex shrink-0 items-center gap-0.5 @4xl:opacity-0 @4xl:transition-opacity @4xl:group-focus-within:opacity-100 @4xl:group-hover:opacity-100">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditing(e);
                                    setFormKey((k) => k + 1);
                                    setModalOpen(true);
                                  }}
                                  aria-label="Edit entry"
                                  className="rounded-[8px] p-1.5 text-t5 hover:bg-surface2 hover:text-foreground"
                                >
                                  <Pencil size={14} />
                                </button>
                                <button type="button" onClick={() => setDeleting(e)} aria-label="Delete entry" className="rounded-[8px] p-1.5 text-t5 hover:bg-r13 hover:text-red">
                                  <Trash2 size={14} />
                                </button>
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
            </Panel>
          </>
        )}

        <TimeEntryFormModal key={formKey} open={modalOpen} onClose={() => setModalOpen(false)} entry={editing} tasks={tasks} categories={categories} today={today} />

        <ConfirmDialog
          open={Boolean(deleting)}
          onClose={() => setDeleting(null)}
          title="Delete time entry"
          description={`Delete ${deleting ? formatDuration(deleting.duration_minutes) : ""} of ${deleting?.description || (deleting ? categoryOf(deleting) : "")}? This can't be undone.`}
          onConfirm={async () => {
            if (deleting) {
              await deleteTimeEntry(deleting.id);
              router.refresh();
            }
          }}
        />
      </AdminBody>
    </AdminPage>
  );
}
