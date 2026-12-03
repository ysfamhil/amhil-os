"use client";

import { useMemo, useState } from "react";
import clsx from "clsx";
import { ArrowDownWideNarrow, Search, X } from "lucide-react";
import { STAGES, daysInStage, host, isStale, weekStart } from "@/lib/crm-insights";
import { dayLabel } from "@/components/finance/finance-format";
import { financeMotion as styles, order } from "@/components/finance/finance-visuals";
import type { CrmLead, CrmLeadStatus } from "@/types/database";
import { LeadAvatar, STAGE_COLOR, StageAge, FollowDots } from "./crm-bits";

type Sort = "newest" | "oldest" | "waiting";
const PAGE = 60;

/**
 * Every lead as a list: search, stage chips with counts, sorting, and the leads grouped by the week they were
 * added, each week its own card. Tap a lead to open it; change its stage right from the row.
 */
export function CrmList({
  leads,
  today,
  filter,
  onFilter,
  onOpen,
  onStatusChange,
  selectedIds,
  onSetSelected,
}: {
  leads: CrmLead[];
  today: string;
  filter: string;
  onFilter: (key: string) => void;
  onOpen: (lead: CrmLead) => void;
  onStatusChange: (lead: CrmLead, status: CrmLeadStatus) => Promise<void>;
  selectedIds: Set<string>;
  onSetSelected: (ids: string[], on: boolean) => void;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("newest");
  const [limit, setLimit] = useState(PAGE);

  const chips = [
    { key: "all", label: "All", count: leads.length },
    ...STAGES.map((s) => ({ key: s as string, label: s as string, count: leads.filter((l) => l.status === s).length, color: STAGE_COLOR[s] })),
    { key: "quiet", label: "Going quiet", count: leads.filter((l) => isStale(l, today)).length, color: "var(--amber)" },
  ];

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = leads.filter(
      (l) =>
        (filter === "all" || (filter === "quiet" ? isStale(l, today) : l.status === filter)) &&
        (!q || `${l.name} ${l.website_url ?? ""} ${l.contact ?? ""} ${l.notes ?? ""}`.toLowerCase().includes(q))
    );
    return list.sort((a, b) =>
      sort === "waiting" ? daysInStage(b, today) - daysInStage(a, today) : sort === "oldest" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date) || b.created_at.localeCompare(a.created_at)
    );
  }, [leads, filter, query, sort, today]);

  const visible = shown.slice(0, limit);
  const groups = useMemo(() => {
    if (sort === "waiting") return [{ key: "all", label: "Longest in their stage first", rows: visible, count: shown.length }];
    const counts = new Map<string, number>();
    for (const l of shown) counts.set(weekStart(l.date), (counts.get(weekStart(l.date)) ?? 0) + 1);
    const out: { key: string; label: string; rows: CrmLead[]; count: number }[] = [];
    for (const l of visible) {
      const w = weekStart(l.date);
      let g = out[out.length - 1];
      if (!g || g.key !== w) {
        g = { key: w, label: w === weekStart(today) ? "This week" : `Week of ${dayLabel(w, w.slice(0, 4) !== today.slice(0, 4))}`, rows: [], count: counts.get(w) ?? 0 };
        out.push(g);
      }
      g.rows.push(l);
    }
    return out;
  }, [visible, shown, sort, today]);

  const allShownSelected = shown.length > 0 && shown.every((l) => selectedIds.has(l.id));
  let index = 0;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2.5 rounded-[18px] border border-line bg-surface p-3 shadow-card sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-[200px] flex-1">
            <span className="sr-only">Search leads</span>
            <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-t6" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(PAGE);
              }}
              placeholder="Search name, website, contact or notes…"
              className="h-9 w-full rounded-[11px] border border-line3 bg-background pl-9 pr-8 text-[13px] placeholder:text-t7 focus:border-[var(--accent-ink)]"
            />
            {query && (
              <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-t6 hover:text-foreground">
                <X size={13} />
              </button>
            )}
          </label>
          <label className="flex items-center gap-1.5 text-[12.5px] text-t5">
            <ArrowDownWideNarrow size={15} aria-hidden="true" />
            <span className="sr-only">Sort</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="h-9 rounded-[11px] border border-line3 bg-surface px-2.5 text-[13px] font-medium text-foreground">
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="waiting">Waiting longest</option>
            </select>
          </label>
          <label className="flex h-9 items-center gap-2 rounded-[11px] border border-line3 px-2.5 text-[12.5px] font-medium text-t3">
            <input type="checkbox" checked={allShownSelected} onChange={() => onSetSelected(shown.map((l) => l.id), !allShownSelected)} className="h-3.5 w-3.5 accent-[var(--domain-crm)]" />
            Select all
          </label>
        </div>

        <div role="radiogroup" aria-label="Filter by stage" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              role="radio"
              aria-checked={filter === c.key}
              onClick={() => {
                onFilter(c.key);
                setLimit(PAGE);
              }}
              className={clsx("inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors", filter === c.key ? "border-transparent bg-foreground text-background" : "border-line3 text-t3 hover:bg-surface2")}
            >
              {"color" in c && c.color && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: c.color }} />}
              {c.label}
              <span className={clsx("tabular-nums", filter === c.key ? "opacity-70" : "text-t6")}>{c.count}</span>
            </button>
          ))}
        </div>
        {shown.length === 0 && <p className="py-8 text-center text-[13px] text-t5">No leads match. Try another search or stage.</p>}
      </div>

      {groups.map((g) => (
        <section key={g.key} aria-label={g.label} className="overflow-hidden rounded-[18px] border border-line bg-surface shadow-card">
          <h3 className="flex items-center justify-between gap-3 border-b border-line bg-surface2 px-4 py-2.5">
            <span className="text-[13px] font-semibold tracking-[-0.01em]">{g.label}</span>
            <span className="text-[12px] text-t5 tabular-nums">
              {g.count} lead{g.count === 1 ? "" : "s"}
            </span>
          </h3>
          <ul className="px-3 sm:px-4">
            {g.rows.map((l) => {
              const site = host(l.website_url);
              return (
                <li key={l.id} style={order(index++)} className={clsx(styles.appear, "flex items-center gap-3 border-b border-line2 py-2.5 last:border-b-0")}>
                  <input type="checkbox" checked={selectedIds.has(l.id)} onChange={() => onSetSelected([l.id], !selectedIds.has(l.id))} aria-label={`Select ${l.name}`} className="h-3.5 w-3.5 shrink-0 accent-[var(--domain-crm)]" />
                  <LeadAvatar name={l.name} stage={l.status} />
                  <button type="button" onClick={() => onOpen(l)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-[13.5px] font-medium hover:underline">{l.name}</span>
                    <span className="flex flex-wrap items-center gap-x-2 text-[12px] text-t5">
                      {site && <span className="truncate">{site}</span>}
                      {l.contact && <span className="truncate">{l.contact}</span>}
                      <span>Added {dayLabel(l.date)}</span>
                    </span>
                  </button>
                  <span className="hidden items-center gap-1.5 sm:flex">
                    <FollowDots lead={l} />
                    <StageAge lead={l} today={today} />
                  </span>
                  <label className="shrink-0">
                    <span className="sr-only">Stage of {l.name}</span>
                    <select
                      value={l.status}
                      onChange={(e) => onStatusChange(l, e.target.value as CrmLeadStatus)}
                      className="h-8 rounded-full border-0 px-2.5 text-[12px] font-semibold"
                      style={{ color: l.status === "Lost" ? "var(--t5)" : STAGE_COLOR[l.status], backgroundColor: `color-mix(in srgb, ${STAGE_COLOR[l.status]} 14%, transparent)` }}
                    >
                      {STAGES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      {shown.length > limit && (
        <button type="button" onClick={() => setLimit((n) => n + PAGE)} className="mx-auto rounded-full border border-line3 px-4 py-1.5 text-[12.5px] font-semibold text-t3 transition-colors hover:bg-surface2 hover:text-foreground">
          Show {Math.min(PAGE, shown.length - limit)} more · {shown.length - limit} left
        </button>
      )}
    </div>
  );
}
