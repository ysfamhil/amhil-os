"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Minus, Plus } from "lucide-react";
import { updateGoal } from "@/lib/actions/goals";
import { clampProgress, type Pace } from "@/lib/goal-insights";

export const PACE_COLOR: Record<Pace, string> = {
  Ahead: "var(--green)",
  "On track": "var(--domain-goals)",
  Behind: "var(--amber)",
  Overdue: "var(--red)",
  "No target": "var(--t6)",
  Done: "var(--green)",
  Cancelled: "var(--t7)",
};

/** A progress ring with the percentage in the middle. */
export function GoalRing({ value, color, size = 64, stroke = 6, label }: { value: number; color: string; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div role="img" aria-label={label ?? `${value}% complete`} className="relative shrink-0" style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--track)" strokeWidth={stroke} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} className="transition-[stroke-dashoffset] duration-500" />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center font-semibold tabular-nums" style={{ fontSize: size * 0.24 }}>
        {value}%
      </span>
    </div>
  );
}

export function PaceBadge({ pace, expected }: { pace: Pace; expected?: number | null }) {
  const color = PACE_COLOR[pace];
  return (
    <span
      title={expected != null && pace !== "Done" ? `By now you'd be at about ${expected}%` : undefined}
      className="inline-flex h-6 shrink-0 items-center gap-1.5 rounded-full px-2 text-[11.5px] font-semibold"
      style={{ color, backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)` }}
    >
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
      {pace}
    </span>
  );
}

/**
 * Change a manual goal's progress in place: −5 / +5 and a slider. Saves shortly after the last change;
 * the shown value stays put while the save is on its way.
 */
export function ProgressControl({ goalId, value, compact = false }: { goalId: string; value: number; compact?: boolean }) {
  const router = useRouter();
  const [local, setLocal] = useState(value);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  function change(next: number) {
    const v = clampProgress(next);
    setLocal(v);
    setError(false);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      setSaving(true);
      try {
        await updateGoal(goalId, { progress: v });
        router.refresh();
      } catch {
        setError(true);
      } finally {
        setSaving(false);
      }
    }, 500);
  }

  const btn = "flex h-8 w-8 shrink-0 items-center justify-center rounded-[9px] bg-surface2 text-t4 transition-colors hover:text-foreground disabled:opacity-40";
  return (
    <div className={clsx("flex items-center gap-2", compact ? "" : "w-full")}>
      <button type="button" onClick={() => change(local - 5)} disabled={local <= 0} aria-label="Decrease progress by 5%" className={btn}>
        <Minus size={14} />
      </button>
      <input
        type="range"
        min={0}
        max={100}
        step={1}
        value={local}
        onChange={(e) => change(Number(e.target.value))}
        aria-label="Progress"
        aria-valuetext={`${local}%`}
        className="h-1.5 min-w-0 flex-1 cursor-pointer accent-[var(--domain-goals)]"
      />
      <button type="button" onClick={() => change(local + 5)} disabled={local >= 100} aria-label="Increase progress by 5%" className={btn}>
        <Plus size={14} />
      </button>
      <span aria-live="polite" className={clsx("w-10 shrink-0 text-right text-[12px] tabular-nums", error ? "text-red" : "text-t5")}>
        {error ? "Retry" : saving ? "…" : `${local}%`}
      </span>
    </div>
  );
}
