"use client";

import { useMemo, useState, type ReactNode } from "react";
import clsx from "clsx";
import { ArrowDownWideNarrow, Pencil, Search, Trash2, X } from "lucide-react";
import { addMonths, monthOf } from "@/lib/finance-insights";
import { money, monthLong } from "./finance-format";
import { Tile, financeMotion as styles, order } from "./finance-visuals";

export interface LedgerRow {
  id: string;
  amount: number;
  date: string;
}

export interface Chip {
  key: string;
  label: string;
  color?: string;
}

/** One headline card above the list, drawn like the Overview tiles. */
export interface SummaryTile {
  label: string;
  value: ReactNode;
  note: ReactNode;
  color: string;
  spark: number[];
}

type Sort = "newest" | "oldest" | "largest";
const PAGE = 50;

/**
 * The Income and Expenses lists: search, filter chips, sorting, months with subtotals, a totals strip and
 * "show more" instead of one endless page. Rows are compact; edit and delete stay one click away.
 */
export function LedgerList<T extends LedgerRow>({
  rows,
  chips,
  initialChip = "all",
  matchChip,
  searchText,
  title,
  meta,
  leading,
  trailing,
  amountClass,
  summary,
  empty,
  onEdit,
  onDelete,
  noun,
  today,
}: {
  rows: T[];
  chips: Chip[];
  initialChip?: string;
  matchChip: (row: T, chip: string) => boolean;
  searchText: (row: T) => string;
  title: (row: T) => ReactNode;
  meta: (row: T) => ReactNode;
  leading: (row: T) => ReactNode;
  trailing?: (row: T) => ReactNode;
  amountClass?: (row: T) => string;
  /** `monthly(rows)` sums rows per month over the last six months (oldest first); pass `true` to count them instead. */
  summary: (shown: T[], monthly: (rows: T[], count?: boolean) => number[]) => SummaryTile[];
  today: string;
  empty: ReactNode;
  onEdit: (row: T) => void;
  onDelete: (row: T) => void;
  noun: string;
}) {
  const [query, setQuery] = useState("");
  const [chip, setChip] = useState(chips.some((c) => c.key === initialChip) ? initialChip : "all");
  const [sort, setSort] = useState<Sort>("newest");
  const [limit, setLimit] = useState(PAGE);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = rows.filter((r) => (chip === "all" || matchChip(r, chip)) && (!q || searchText(r).toLowerCase().includes(q)));
    return list.sort((a, b) => (sort === "largest" ? b.amount - a.amount : sort === "oldest" ? a.date.localeCompare(b.date) : b.date.localeCompare(a.date)));
  }, [rows, chip, query, sort, matchChip, searchText]);

  const visible = shown.slice(0, limit);
  const groups = useMemo(() => {
    if (sort === "largest") return [{ key: "all", label: null as string | null, rows: visible, total: 0, count: 0 }];
    const out: { key: string; label: string | null; rows: T[]; total: number; count: number }[] = [];
    const totals = new Map<string, number>();
    const counts = new Map<string, number>();
    for (const r of shown) {
      totals.set(monthOf(r.date), (totals.get(monthOf(r.date)) ?? 0) + r.amount);
      counts.set(monthOf(r.date), (counts.get(monthOf(r.date)) ?? 0) + 1);
    }
    for (const r of visible) {
      const m = monthOf(r.date);
      let g = out[out.length - 1];
      if (!g || g.key !== m) {
        g = { key: m, label: monthLong(m), rows: [], total: totals.get(m) ?? 0, count: counts.get(m) ?? 0 };
        out.push(g);
      }
      g.rows.push(r);
    }
    return out;
  }, [visible, shown, sort]);

  const months = useMemo(() => Array.from({ length: 6 }, (_, i) => addMonths(monthOf(today), i - 5)), [today]);
  const monthly = (list: T[], count = false) => months.map((m) => list.filter((r) => monthOf(r.date) === m).reduce((t, r) => t + (count ? 1 : r.amount), 0));

  if (rows.length === 0) return <>{empty}</>;

  let index = 0;
  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-2 gap-3 @3xl:gap-4 @4xl:grid-cols-4">
        {summary(shown, monthly).map((t, i) => (
          <Tile key={t.label} index={i} label={t.label} color={t.color} spark={t.spark} note={t.note}>
            {t.value}
          </Tile>
        ))}
      </div>

      <div className="flex flex-col gap-2.5 rounded-[18px] border border-line bg-surface p-3 shadow-card sm:p-4">
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-[200px] flex-1">
            <span className="sr-only">Search {noun}</span>
            <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-t6" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(PAGE);
              }}
              placeholder={`Search ${noun}…`}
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
              <option value="largest">Largest first</option>
            </select>
          </label>
        </div>

        <div role="radiogroup" aria-label="Filter" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-0.5">
          {[{ key: "all", label: "All" }, ...chips].map((c) => (
            <button
              key={c.key}
              type="button"
              role="radio"
              aria-checked={chip === c.key}
              onClick={() => {
                setChip(c.key);
                setLimit(PAGE);
              }}
              className={clsx(
                "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors",
                chip === c.key ? "border-transparent bg-foreground text-background" : "border-line3 text-t3 hover:bg-surface2"
              )}
            >
              {"color" in c && c.color && <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: c.color }} />}
              {c.label}
            </button>
          ))}
        </div>

        {shown.length === 0 && <p className="py-8 text-center text-[13px] text-t5">No {noun} match. Try another search or filter.</p>}
      </div>

      {groups.map((g) => (
        <section key={g.key} aria-label={g.label ?? undefined} className="overflow-hidden rounded-[18px] border border-line bg-surface shadow-card">
          {g.label && (
            <h3 className="flex items-center justify-between gap-3 border-b border-line bg-surface2 px-4 py-2.5">
              <span className="text-[13px] font-semibold tracking-[-0.01em]">{g.label}</span>
              <span className="text-[12px] text-t5 tabular-nums">
                {g.count} {g.count === 1 ? "entry" : "entries"} ·{" "}
                <b className="font-semibold text-foreground">{money(g.total)} MAD</b>
              </span>
            </h3>
          )}
          <ul className="px-3 sm:px-4">
            {g.rows.map((row) => (
              <li key={row.id} style={order(index++)} className={clsx(styles.appear, "group flex items-center gap-3 border-b border-line2 py-2.5 last:border-b-0")}>
                {leading(row)}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium">{title(row)}</span>
                  <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] text-t5">{meta(row)}</span>
                </span>
                {trailing?.(row)}
                <span className={clsx("shrink-0 text-right text-[14px] font-semibold tabular-nums", amountClass?.(row))}>{money(row.amount)}</span>
                <span className="flex shrink-0 gap-0.5 opacity-100 transition-opacity lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">
                  <button type="button" onClick={() => onEdit(row)} aria-label="Edit" className="rounded-[8px] p-1.5 text-t5 hover:bg-surface2 hover:text-foreground">
                    <Pencil size={14} />
                  </button>
                  <button type="button" onClick={() => onDelete(row)} aria-label="Delete" className="rounded-[8px] p-1.5 text-t5 hover:bg-r13 hover:text-red">
                    <Trash2 size={14} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {shown.length > limit && (
        <button type="button" onClick={() => setLimit((l) => l + PAGE)} className="mx-auto rounded-full border border-line3 px-4 py-1.5 text-[12.5px] font-semibold text-t3 transition-colors hover:bg-surface2 hover:text-foreground">
          Show {Math.min(PAGE, shown.length - limit)} more · {shown.length - limit} left
        </button>
      )}
    </div>
  );
}
