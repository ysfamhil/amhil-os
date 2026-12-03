"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { BookOpen, SlidersHorizontal, X } from "lucide-react";
import clsx from "clsx";
import type { JournalListItem } from "@/lib/queries/journal";

export interface JournalFilterState {
  q: string;
  from: string;
  to: string;
}

const CONTROL =
  "w-full rounded-[10px] border border-line bg-background px-2.5 py-[7px] text-[12.5px] outline-none focus:border-[var(--domain-journal)]";

export function JournalHistory({
  items,
  filters,
  selectedDate,
  onSelect,
  onFilterChange,
}: {
  items: JournalListItem[];
  filters: JournalFilterState;
  selectedDate: string;
  onSelect: (date: string) => void;
  onFilterChange: (patch: Partial<JournalFilterState>) => void;
}) {
  const hasFilters = Boolean(filters.q || filters.from || filters.to);
  const [search, setSearch] = useState(filters.q);
  const [showFilters, setShowFilters] = useState(Boolean(filters.from || filters.to));
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  function handleSearch(value: string) {
    setSearch(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => onFilterChange({ q: value }), 300);
  }

  function clearAll() {
    setSearch("");
    onFilterChange({ q: "", from: "", to: "" });
  }

  return (
    <section className="flex min-h-0 flex-col gap-3 rounded-[18px] border border-line bg-surface p-3.5 shadow-card" aria-label="Journal history">
      <div className="flex items-center gap-2">
        <input
          type="search"
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          placeholder="Search entries"
          aria-label="Search journal entries"
          className="h-9 min-w-0 flex-1 rounded-[11px] bg-surface2 px-3 text-[13px] outline-none placeholder:text-t7"
        />
        <button
          type="button"
          onClick={() => setShowFilters((open) => !open)}
          aria-expanded={showFilters}
          aria-label="Filters"
          className={clsx(
            "inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] text-t4 hover:text-foreground",
            showFilters || filters.from || filters.to ? "bg-[color-mix(in_srgb,var(--domain-journal)_16%,transparent)] text-[var(--domain-journal)]" : "bg-surface2"
          )}
        >
          <SlidersHorizontal size={14} />
        </button>
      </div>

      {showFilters && (
        <div className="grid grid-cols-2 gap-2 rounded-[12px] bg-surface2 p-3">
          <label className="flex flex-col gap-1 text-[11px] font-semibold text-t5">
            From
            <input
              type="date"
              value={filters.from}
              max={filters.to || undefined}
              onChange={(e) => onFilterChange({ from: e.target.value })}
              className={CONTROL}
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] font-semibold text-t5">
            To
            <input
              type="date"
              value={filters.to}
              min={filters.from || undefined}
              onChange={(e) => onFilterChange({ to: e.target.value })}
              className={CONTROL}
            />
          </label>
        </div>
      )}

      <div className="flex items-center justify-between px-0.5">
        <span className="text-[11.5px] tabular-nums text-t6">
          {items.length} {items.length === 1 ? "entry" : "entries"}
          {hasFilters ? " found" : ""}
        </span>
        {hasFilters && (
          <button
            type="button"
            onClick={clearAll}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-t5 hover:text-foreground"
          >
            <X size={12} /> Clear filters
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="flex flex-col items-center gap-2 rounded-[12px] border border-dashed border-line3 px-4 py-8 text-center">
          <BookOpen size={20} className="text-t6" />
          <p className="text-[13px] font-semibold">{hasFilters ? "No matching entries" : "No entries yet"}</p>
          <p className="max-w-[220px] text-[12px] text-t6">
            {hasFilters
              ? "Try a different search or clear the filters."
              : "Your first entry will show up here as soon as you write it."}
          </p>
        </div>
      ) : (
        <ul className="scroll-thin -mx-1.5 flex max-h-[46vh] flex-col gap-0.5 overflow-y-auto px-1.5">
          {items.map((item, i) => {
            const active = item.entry_date === selectedDate;
            const d = new Date(`${item.entry_date}T12:00:00`);
            const month = item.entry_date.slice(0, 7);
            const newMonth = i === 0 || items[i - 1].entry_date.slice(0, 7) !== month;
            return (
              <Fragment key={item.id}>
                {newMonth && (
                  <li aria-hidden="true" className="flex items-center gap-2 px-1.5 pb-1 pt-2 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-t6 first:pt-0">
                    {d.toLocaleDateString("en-GB", { month: "long", year: "numeric" })}
                    <span className="h-px flex-1 bg-line2" />
                  </li>
                )}
                <li>
                  <button
                    type="button"
                    onClick={() => onSelect(item.entry_date)}
                    aria-current={active ? "date" : undefined}
                    className={clsx("flex w-full items-center gap-3 rounded-[12px] px-2 py-2 text-left transition-colors", !active && "hover:bg-surface2")}
                    style={active ? { backgroundColor: "color-mix(in srgb, var(--domain-journal) 14%, transparent)" } : undefined}
                  >
                    <span
                      className={clsx("flex h-10 w-10 shrink-0 flex-col items-center justify-center rounded-[10px] leading-none", active ? "text-white" : "bg-surface2")}
                      style={active ? { backgroundColor: "var(--domain-journal)" } : undefined}
                    >
                      <span className={clsx("text-[9.5px] font-semibold uppercase", active ? "text-white/80" : "text-t6")}>{d.toLocaleDateString("en-GB", { weekday: "short" })}</span>
                      <span className="mt-0.5 text-[15px] font-bold tabular-nums">{d.getDate()}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-1.5">
                        <span className="min-w-0 flex-1 truncate text-[13px] font-semibold">
                          {item.title || <span className="font-normal text-t6">Untitled</span>}
                        </span>
                      </span>
                      <span className={clsx("mt-0.5 line-clamp-1 text-[12px]", item.snippet ? "text-t6" : "italic text-t7")}>{item.snippet || "No story written"}</span>
                    </span>
                  </button>
                </li>
              </Fragment>
            );
          })}
        </ul>
      )}
    </section>
  );
}
