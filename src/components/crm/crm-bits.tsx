"use client";

import { useState } from "react";
import clsx from "clsx";
import { Check, Copy } from "lucide-react";
import { MAX_FOLLOW_UPS, STALE_AFTER, daysInStage, isActive, type LeadLite, type Stage } from "@/lib/crm-insights";

/* Small shared pieces of the CRM screens. */

export const STAGE_COLOR: Record<Stage, string> = {
  New: "var(--blue)",
  Contacted: "var(--amber)",
  Replied: "var(--domain-notes)",
  "Mockup sent": "var(--domain-savings)",
  Won: "var(--green)",
  Lost: "var(--t7)",
};

/** What the next step is called on a button, by the stage a lead is in now. */
export const NEXT_LABEL: Partial<Record<Stage, string>> = {
  New: "Mark contacted",
  Contacted: "They replied",
  Replied: "Mockup sent",
  "Mockup sent": "Mark won",
};

export const days = (n: number) => (n === 0 ? "today" : n === 1 ? "1 day" : `${n} days`);

export function LeadAvatar({ name, stage, size = 32 }: { name: string; stage: Stage; size?: number }) {
  const letter = name.trim().charAt(0).toUpperCase() || "?";
  const color = STAGE_COLOR[stage];
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-[10px] font-semibold"
      style={{ width: size, height: size, fontSize: size * 0.42, color, backgroundColor: `color-mix(in srgb, ${color} 16%, transparent)` }}
    >
      {letter}
    </span>
  );
}

export function StagePill({ stage, className }: { stage: Stage; className?: string }) {
  const color = STAGE_COLOR[stage];
  return (
    <span className={clsx("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2 py-0.5 text-[11.5px] font-semibold", className)} style={{ color: stage === "Lost" ? "var(--t5)" : color, backgroundColor: `color-mix(in srgb, ${color} 14%, transparent)` }}>
      <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: color }} />
      {stage}
    </span>
  );
}

/** "4 days in stage", amber once the lead is going quiet. */
export function StageAge({ lead, today }: { lead: LeadLite; today: string }) {
  const d = daysInStage(lead, today);
  if (!isActive(lead.status)) return null;
  const stale = d >= STALE_AFTER;
  return (
    <span title={`In ${lead.status} for ${days(d)}`} className={clsx("whitespace-nowrap rounded-full px-1.5 py-0.5 text-[11px] font-semibold tabular-nums", stale ? "bg-[color-mix(in_srgb,var(--amber)_15%,transparent)] text-amber" : "text-t6")}>
      {d === 0 ? "today" : `${d}d`}
      {stale && " · quiet"}
    </span>
  );
}

/** Follow-ups used out of the stage's allowance, as dots. */
export function FollowDots({ lead }: { lead: LeadLite }) {
  const max = MAX_FOLLOW_UPS[lead.status];
  if (!max) return null;
  return (
    <span className="inline-flex items-center gap-0.5" title={`${lead.follow_up_count} of ${max} follow-ups`} aria-label={`${lead.follow_up_count} of ${max} follow-ups`}>
      {Array.from({ length: max }, (_, i) => (
        <span key={i} className={clsx("h-1.5 w-1.5 rounded-full", i < lead.follow_up_count ? "bg-[var(--domain-crm)]" : "border border-line4")} />
      ))}
    </span>
  );
}

export function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={async (e) => {
        e.stopPropagation();
        try {
          await navigator.clipboard.writeText(text);
          setDone(true);
          window.setTimeout(() => setDone(false), 1400);
        } catch {
          /* clipboard refused: nothing to do */
        }
      }}
      className="rounded-[7px] p-1 text-t6 transition-colors hover:bg-surface2 hover:text-foreground"
    >
      {done ? <Check size={13} className="text-green" /> : <Copy size={13} />}
    </button>
  );
}
