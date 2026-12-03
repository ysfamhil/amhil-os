"use client";

import { useState, useSyncExternalStore } from "react";
import clsx from "clsx";
import { ArrowRight, BellRing, Minus, Plus, Send, Snowflake } from "lucide-react";
import { Panel } from "@/components/dashboard/panel";
import { AdminRow, fillPanel } from "@/components/admin/admin-ui";
import { MoneyUp } from "@/components/finance/money-up";
import { Tile, financeMotion as styles, order } from "@/components/finance/finance-visuals";
import { percent } from "@/components/finance/finance-format";
import { addDays, daysBetween, doneToday, funnel, isStale, monthlyWins, movedSince, replyRate, toContact, weekStart, weekly, isActive, type LeadLite } from "@/lib/crm-insights";
import type { CrmLead } from "@/types/database";
import { LeadAvatar, STAGE_COLOR, days } from "./crm-bits";

const GOAL_KEY = "amhil-crm-daily-goal";
const GOAL_EVENT = "amhil-crm-daily-goal";
const DEFAULT_GOAL = 5;

function readGoal(): string {
  try {
    return localStorage.getItem(GOAL_KEY) ?? String(DEFAULT_GOAL);
  } catch {
    return String(DEFAULT_GOAL);
  }
}
function subscribeGoal(cb: () => void) {
  window.addEventListener(GOAL_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(GOAL_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}

/** The daily outreach goal, kept on this device. */
function useDailyGoal(): [number, (n: number) => void] {
  const raw = useSyncExternalStore(subscribeGoal, readGoal, () => String(DEFAULT_GOAL));
  const goal = Math.min(50, Math.max(1, Number.parseInt(raw, 10) || DEFAULT_GOAL));
  return [
    goal,
    (n: number) => {
      try {
        localStorage.setItem(GOAL_KEY, String(Math.min(50, Math.max(1, n))));
      } catch {
        /* private mode: the goal resets next visit */
      }
      window.dispatchEvent(new Event(GOAL_EVENT));
    },
  ];
}

export function CrmTiles({ leads, today }: { leads: LeadLite[]; today: string }) {
  const active = leads.filter((l) => isActive(l.status)).length;
  const week = weekStart(today);
  const moved = movedSince(leads, week);
  const movedBefore = movedSince(leads, addDays(week, -7), addDays(week, -1));
  const rate = replyRate(leads);
  const wins = monthlyWins(leads, today, 6);
  const replied = (l: LeadLite) => (l.status === "Replied" || l.status === "Mockup sent" || l.status === "Won" ? l.status_changed_at : null);

  return (
    <div className="grid grid-cols-2 gap-3 @3xl:gap-4 @4xl:grid-cols-4">
      <Tile index={0} label="Active pipeline" color="var(--domain-crm)" spark={weekly(leads, today, 8, (l) => l.date)} note={`${leads.filter((l) => l.status === "New").length} not contacted yet`}>
        <MoneyUp value={active} />
      </Tile>
      <Tile index={1} label="Moved this week" color="var(--amber)" spark={weekly(leads, today, 8, (l) => (l.status !== "New" ? l.status_changed_at : null))} note={`${movedBefore} last week`}>
        <MoneyUp value={moved} />
      </Tile>
      <Tile index={2} label="Reply rate" color="var(--domain-notes)" spark={weekly(leads, today, 8, replied)} note="Of the leads you've contacted">
        {rate === null ? <span className="text-t7">—</span> : percent(rate)}
      </Tile>
      <Tile index={3} label="Won this month" color="var(--green)" spark={wins} note={`${wins.reduce((t, v) => t + v, 0)} in the last 6 months`}>
        <MoneyUp value={wins[wins.length - 1]} />
      </Tile>
    </div>
  );
}

/** What to do today: the daily goal, follow-ups due, the next people to reach, and leads going quiet. */
export function TodayPanel({
  leads,
  today,
  followUpsDue,
  onOpenFollowUps,
  onOpenLead,
  onAdvance,
  onShowQuiet,
}: {
  leads: CrmLead[];
  today: string;
  followUpsDue: number;
  onOpenFollowUps: () => void;
  onOpenLead: (lead: CrmLead) => void;
  onAdvance: (lead: CrmLead) => Promise<void>;
  onShowQuiet: () => void;
}) {
  const [goal, setGoal] = useDailyGoal();
  const [busy, setBusy] = useState<string | null>(null);
  const done = doneToday(leads, today);
  const next = toContact(leads).slice(0, 3) as CrmLead[];
  const quiet = leads.filter((l) => isStale(l, today) && l.status !== "New").length;
  const share = Math.min(1, done / goal);

  return (
    <Panel id="crm-today" title="Today" subtitle="Your outreach for the day" className={fillPanel}>
      <div className="flex flex-col gap-4">
        <div>
          <div className="mb-1.5 flex items-baseline justify-between gap-3">
            <p className="text-[13px] text-t4">
              <b className="text-[22px] font-semibold tracking-[-0.03em] text-foreground tabular-nums">{done}</b> of {goal} leads moved today
            </p>
            <span className="flex items-center gap-1 text-[12px] text-t5">
              Goal
              <button type="button" aria-label="Lower the daily goal" onClick={() => setGoal(goal - 1)} className="rounded-[7px] border border-line3 p-0.5 hover:bg-surface2">
                <Minus size={12} />
              </button>
              <span className="w-5 text-center font-semibold tabular-nums text-foreground">{goal}</span>
              <button type="button" aria-label="Raise the daily goal" onClick={() => setGoal(goal + 1)} className="rounded-[7px] border border-line3 p-0.5 hover:bg-surface2">
                <Plus size={12} />
              </button>
            </span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-track" role="progressbar" aria-valuemin={0} aria-valuemax={goal} aria-valuenow={done} aria-label="Daily outreach goal">
            <span className={clsx(styles.growX, "block h-full rounded-full", share >= 1 ? "bg-green" : "bg-[var(--domain-crm)]")} style={{ width: `${share * 100}%` }} />
          </div>
          <p className="mt-1.5 text-[12px] text-t5">{share >= 1 ? "Goal reached. Anything more is a bonus." : `${goal - done} more to hit today's goal. Contacting, follow-ups and stage moves all count.`}</p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={onOpenFollowUps} className="flex items-center gap-2.5 rounded-[12px] border border-line bg-surface2 px-3 py-2.5 text-left transition-colors hover:border-line4">
            <BellRing size={16} aria-hidden="true" className={followUpsDue ? "text-amber" : "text-t6"} />
            <span className="min-w-0">
              <span className="block text-[16px] font-semibold tabular-nums">{followUpsDue}</span>
              <span className="block text-[11.5px] text-t5">follow-up{followUpsDue === 1 ? "" : "s"} due</span>
            </span>
          </button>
          <button type="button" onClick={onShowQuiet} className="flex items-center gap-2.5 rounded-[12px] border border-line bg-surface2 px-3 py-2.5 text-left transition-colors hover:border-line4">
            <Snowflake size={16} aria-hidden="true" className={quiet ? "text-[var(--blue)]" : "text-t6"} />
            <span className="min-w-0">
              <span className="block text-[16px] font-semibold tabular-nums">{quiet}</span>
              <span className="block text-[11.5px] text-t5">going quiet (7+ days)</span>
            </span>
          </button>
        </div>

        <div>
          <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-t6">Next to contact</p>
          {next.length === 0 ? (
            <p className="text-[12.5px] text-t5">Everyone has been contacted. Add or import new leads to keep the pipeline full.</p>
          ) : (
            <ul className="flex flex-col">
              {next.map((l) => (
                <li key={l.id} className="flex items-center gap-2.5 border-b border-line2 py-2 last:border-b-0">
                  <LeadAvatar name={l.name} stage={l.status} size={28} />
                  <button type="button" onClick={() => onOpenLead(l)} className="min-w-0 flex-1 text-left">
                    <span className="block truncate text-[13px] font-medium hover:underline">{l.name}</span>
                    <span className="block text-[11.5px] text-t6">{l.date === today ? "Added today" : `Added ${days(daysBetween(l.date, today))} ago`}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy === l.id}
                    onClick={async () => {
                      setBusy(l.id);
                      try {
                        await onAdvance(l);
                      } finally {
                        setBusy(null);
                      }
                    }}
                    className="inline-flex shrink-0 items-center gap-1 rounded-[9px] border border-line3 px-2 py-1 text-[12px] font-semibold text-t2 transition-colors hover:bg-surface2 disabled:opacity-50"
                  >
                    <Send size={12} aria-hidden="true" /> Contacted
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Panel>
  );
}

/** How many leads reached each stage, with the share that made it from the stage before. */
export function FunnelPanel({ leads, onPick }: { leads: LeadLite[]; onPick: (stage: string) => void }) {
  const steps = funnel(leads);
  const top = Math.max(1, steps[0].count);
  const lost = leads.filter((l) => l.status === "Lost").length;
  return (
    <Panel id="crm-funnel" title="Pipeline" subtitle="How far your leads get · tap a stage to see them" className={fillPanel}>
      <ol className="flex flex-col gap-2.5">
        {steps.map((s, i) => (
          <li key={s.stage}>
            <button type="button" onClick={() => onPick(s.stage)} className="group block w-full text-left">
              <span className="mb-1 flex items-baseline justify-between gap-2 text-[12.5px]">
                <span className="flex items-center gap-1.5 font-medium">
                  <span aria-hidden="true" className="h-2 w-2 rounded-full" style={{ backgroundColor: STAGE_COLOR[s.stage] }} />
                  <span className="group-hover:underline">{s.stage === "New" ? "Added" : s.stage}</span>
                </span>
                <span className="flex items-baseline gap-2 tabular-nums">
                  {s.rate !== null && (
                    <span className="inline-flex items-center gap-0.5 text-[11.5px] text-t6">
                      <ArrowRight size={11} aria-hidden="true" />
                      {percent(s.rate)}
                    </span>
                  )}
                  <b className="font-semibold">{s.count}</b>
                </span>
              </span>
              <span className="block h-2.5 overflow-hidden rounded-full bg-track">
                <span className={clsx(styles.growX, "block h-full rounded-full")} style={{ ...order(i), width: `${(s.count / top) * 100}%`, backgroundColor: STAGE_COLOR[s.stage] }} />
              </span>
            </button>
          </li>
        ))}
      </ol>
      <p className="mt-auto pt-3 text-[12px] text-t5">
        {lost} lost along the way. Counts go by each lead&apos;s current stage{steps[1].count ? `; ${percent(steps[4].count / steps[1].count)} of contacted leads became clients` : ""}.
      </p>
    </Panel>
  );
}

export function CrmOverview(props: Parameters<typeof TodayPanel>[0] & { onPick: (stage: string) => void }) {
  return (
    <>
      <CrmTiles leads={props.leads} today={props.today} />
      <AdminRow columns="@4xl:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <TodayPanel {...props} />
        <FunnelPanel leads={props.leads} onPick={props.onPick} />
      </AdminRow>
    </>
  );
}
