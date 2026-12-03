"use client";

import { useState } from "react";
import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { DATE_RANGE_LABELS, DATE_RANGE_PRESETS, type DateRangePreset } from "@/lib/date-ranges";

export function DateRangePicker({ current }: { current: DateRangePreset }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [start, setStart] = useState(searchParams.get("start") ?? "");
  const [end, setEnd] = useState(searchParams.get("end") ?? "");

  function updateParams(patch: Record<string, string | null>) {
    const params = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(patch)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <select
        value={current}
        onChange={(e) => updateParams({ range: e.target.value })}
        className="h-9 rounded-[11px] border border-line3 bg-surface px-3 text-[13px] font-medium text-foreground transition-colors hover:border-line4 focus:border-[var(--accent-ink)]"
      >
        {DATE_RANGE_PRESETS.map((preset) => (
          <option key={preset} value={preset}>
            {DATE_RANGE_LABELS[preset]}
          </option>
        ))}
      </select>

      {current === "custom" && (
        <>
          <input
            type="date"
            value={start}
            onChange={(e) => {
              setStart(e.target.value);
              updateParams({ start: e.target.value || null, end: end || null });
            }}
            className="h-9 rounded-[11px] border border-line3 bg-surface px-3 text-[13px] font-medium text-foreground transition-colors hover:border-line4 focus:border-[var(--accent-ink)]"
          />
          <span className="text-sm text-muted">to</span>
          <input
            type="date"
            value={end}
            onChange={(e) => {
              setEnd(e.target.value);
              updateParams({ start: start || null, end: e.target.value || null });
            }}
            className="h-9 rounded-[11px] border border-line3 bg-surface px-3 text-[13px] font-medium text-foreground transition-colors hover:border-line4 focus:border-[var(--accent-ink)]"
          />
        </>
      )}
    </div>
  );
}
