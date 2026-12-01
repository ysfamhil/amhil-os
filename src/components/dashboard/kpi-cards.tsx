import clsx from "clsx";
import { AlertCircle, Check, Clock, Flame, Info, ListTodo, Repeat, Wallet, type LucideIcon } from "lucide-react";
import { money } from "./panel";
import { formatDuration } from "@/lib/duration";
import type { Tone } from "@/lib/dashboard-rules";
import type { DashboardData } from "@/lib/dashboard";

interface Kpi {
  section: string;
  label: string;
  help: string;
  value: string;
  /** The line under the value. These are states, not trends, so there are no arrows. */
  note: { tone: Tone; icon?: LucideIcon; strong?: string; text: string };
  valueTone?: Tone;
  icon: LucideIcon;
  color: string;
}

const TONE_TEXT: Record<Tone, string> = { good: "text-green", bad: "text-red", neutral: "text-t5" };

export function KpiCards({ data, onOpen, className }: { data: DashboardData; onOpen: (section: string) => void; className?: string }) {
  const { tasks, habitsToday, time, finance } = data;

  const taskNote: Kpi["note"] = tasks.overdue
    ? { tone: "bad", icon: AlertCircle, strong: String(tasks.overdue), text: `overdue · ${tasks.dueToday} due today` }
    : tasks.dueToday
      ? { tone: "neutral", text: `${tasks.dueToday} due today, none overdue` }
      : tasks.doneToday
        ? { tone: "good", icon: Check, strong: String(tasks.doneToday), text: "done today, nothing left due" }
        : { tone: "neutral", text: "Nothing due" };

  const streakNote: Kpi["note"] = habitsToday.longestCurrent
    ? { tone: "good", icon: Flame, strong: `${habitsToday.longestCurrent}-day`, text: "streak running" }
    : { tone: "neutral", text: habitsToday.bestEver ? `No streak running · best ${habitsToday.bestEver} ${habitsToday.bestEver === 1 ? "day" : "days"}` : "No streak yet" };

  const cards: Kpi[] = [
    {
      section: "priorities", label: "Due now", help: "Open tasks due today or earlier (overdue + due today)", value: String(tasks.dueNow),
      note: taskNote, icon: ListTodo, color: "var(--domain-goals)",
    },
    {
      section: "habits", label: "Habits today", help: "Active habits ticked off today", value: `${habitsToday.completed}/${habitsToday.total}`,
      note: streakNote, icon: Repeat, color: "var(--domain-habits)",
    },
    {
      section: "time", label: "Time today", help: "Time logged with today's date", value: formatDuration(time.todayMinutes),
      note: time.last7DaysMinutes
        ? { tone: "neutral", strong: formatDuration(time.last7DaysMinutes), text: "in the last 7 days" }
        : { tone: "neutral", text: "Nothing logged in 7 days" },
      icon: Clock, color: "var(--domain-time)",
    },
    {
      section: "money", label: "Net this month", help: "Paid income minus expenses dated this calendar month, in MAD", value: money(finance.netIncome),
      valueTone: finance.netIncome < 0 ? "bad" : "neutral",
      note: { tone: "neutral", text: `${money(finance.monthRevenue)} paid in · ${money(finance.monthExpenses)} spent` },
      icon: Wallet, color: "var(--domain-finance)",
    },
  ];

  return (
    <div className={clsx("grid grid-cols-2 gap-2.5 @xl:grid-cols-4 @3xl:gap-4", className)}>
      {cards.map((card) => {
        const Icon = card.icon;
        const NoteIcon = card.note.icon;
        return (
          <button
            key={card.label}
            type="button"
            onClick={() => onOpen(card.section)}
            className="os-dots min-w-0 rounded-[16px] border border-line bg-surface p-3 text-left shadow-card transition-colors hover:border-line4 @3xl:p-4"
          >
            <span className="flex items-start justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5 text-[12.5px] text-t4" title={card.help}>
                {card.label}
                <Info size={13} className="hidden shrink-0 text-t7 @3xl:block" aria-label={card.help} />
              </span>
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-white @3xl:h-7 @3xl:w-7" style={{ backgroundColor: card.color }}>
                <Icon size={14} strokeWidth={2} />
              </span>
            </span>
            <span className={clsx("mt-0.5 block text-[22px] font-semibold @3xl:mt-1 @3xl:text-[27px] tabular-nums leading-tight tracking-[-0.03em] [overflow-wrap:anywhere]", card.valueTone === "bad" && "text-red")}>{card.value}</span>
            <span className="mt-1 flex flex-wrap items-center gap-x-1 text-[12px] text-t5">
              {NoteIcon && <NoteIcon size={13} className={TONE_TEXT[card.note.tone]} aria-hidden="true" />}
              {card.note.strong && <b className={clsx("font-semibold", TONE_TEXT[card.note.tone])}>{card.note.strong}</b>}
              {card.note.text}
            </span>
          </button>
        );
      })}
    </div>
  );
}
