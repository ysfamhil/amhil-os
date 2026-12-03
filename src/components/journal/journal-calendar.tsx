"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import clsx from "clsx";
import { buildMonthGrid } from "@/lib/journal";

const WEEKDAYS = ["M", "T", "W", "T", "F", "S", "S"];

export function JournalCalendar({
  selectedDate,
  today,
  entryDates,
  onSelect,
  onToday,
}: {
  selectedDate: string;
  today: string;
  entryDates: Set<string>;
  onSelect: (date: string) => void;
  /** Shown when another day is open. */
  onToday?: () => void;
}) {
  const [selectedYear, selectedMonth] = selectedDate.split("-").map(Number);
  const [view, setView] = useState({ year: selectedYear, month: selectedMonth - 1 });

  const cells = buildMonthGrid(view.year, view.month);
  const label = new Date(view.year, view.month, 1).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const [todayYear, todayMonth] = today.split("-").map(Number);
  const isCurrentMonth = view.year === todayYear && view.month === todayMonth - 1;
  const monthPrefix = `${view.year}-${String(view.month + 1).padStart(2, "0")}`;
  const written = [...entryDates].filter((d) => d.startsWith(monthPrefix)).length;

  function shiftMonth(delta: number) {
    const d = new Date(view.year, view.month + delta, 1);
    setView({ year: d.getFullYear(), month: d.getMonth() });
  }

  return (
    <div className="rounded-[18px] border border-line bg-surface p-3.5 shadow-card">
      <div className="mb-3 flex items-center gap-1">
        <div className="min-w-0 flex-1 pl-1">
          <p className="text-[14px] font-semibold tracking-[-0.01em]">{label}</p>
          <p className="text-[11.5px] text-t6">
            {written === 0 ? "No entries yet" : `${written} ${written === 1 ? "entry" : "entries"}`}
          </p>
        </div>
        {onToday && (
          <button type="button" onClick={onToday} className="mr-1 inline-flex h-7 items-center rounded-[8px] bg-surface2 px-2.5 text-[11.5px] font-semibold text-t3 hover:text-foreground">
            Today
          </button>
        )}
        <button
          type="button"
          onClick={() => shiftMonth(-1)}
          aria-label="Previous month"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-t5 hover:bg-surface2 hover:text-foreground"
        >
          <ChevronLeft size={16} />
        </button>
        <button
          type="button"
          onClick={() => shiftMonth(1)}
          disabled={isCurrentMonth}
          aria-label="Next month"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[8px] text-t5 hover:bg-surface2 hover:text-foreground disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-y-1 text-center">
        {WEEKDAYS.map((day, i) => (
          <span key={i} className="pb-1 text-[10.5px] font-medium text-t7">
            {day}
          </span>
        ))}
        {cells.map((date, i) => {
          if (!date) return <span key={`blank-${i}`} />;
          const hasEntry = entryDates.has(date);
          const isSelected = date === selectedDate;
          const isToday = date === today;
          const isFuture = date > today;
          return (
            <button
              key={date}
              type="button"
              disabled={isFuture}
              onClick={() => onSelect(date)}
              aria-label={`${date}${hasEntry ? ", has entry" : ""}`}
              aria-current={isSelected ? "date" : undefined}
              className={clsx(
                "relative mx-auto flex h-8 w-8 items-center justify-center rounded-[10px] text-[12.5px] tabular-nums transition-colors",
                isFuture && "cursor-not-allowed text-t8",
                !isFuture && !isSelected && (hasEntry ? "bg-[color-mix(in_srgb,var(--domain-journal)_14%,transparent)] font-semibold text-foreground hover:bg-[color-mix(in_srgb,var(--domain-journal)_24%,transparent)]" : "text-t4 hover:bg-surface2"),
                isSelected && "font-bold text-white",
                isToday && !isSelected && "ring-1 ring-[var(--domain-journal)]"
              )}
              style={isSelected ? { backgroundColor: "var(--domain-journal)" } : undefined}
            >
              {Number(date.slice(8))}
            </button>
          );
        })}
      </div>
    </div>
  );
}
