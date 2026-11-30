import clsx from "clsx";
import { Plus } from "lucide-react";
import { Panel, PanelLink, money, outlineButton } from "./panel";
import { formatDuration, formatSignedDuration } from "@/lib/duration";
import { deltaTone, type Tone } from "@/lib/dashboard-rules";
import type { DashboardData } from "@/lib/dashboard";

const CHART_HEIGHT = 168;

/** "2.5h" for bar labels, where space is tight; the tooltip has the exact duration. */
const hoursLabel = (minutes: number) => `${Math.round((minutes / 60) * 10) / 10}h`;

function formatEntryDate(date: string, today: string) {
  if (date === today) return "Today";
  return new Date(`${date}T00:00:00`).toLocaleDateString("en-GB", { month: "short", day: "numeric" });
}

/** Time logged on each of the last 7 days, today last. Days with nothing logged show no bar. */
function DaysChart({ dates, minutes, today }: { dates: string[]; minutes: number[]; today: string }) {
  const total = minutes.reduce((a, b) => a + b, 0);
  const average = total / dates.length;
  const top = Math.max(...minutes) * 1.15;
  const y = (value: number) => Math.round((value / top) * CHART_HEIGHT);

  return (
    <figure aria-label={`Time logged on each of the last 7 days: ${formatDuration(total)} in total, ${formatDuration(Math.round(average))} a day on average`}>
      <div className="flex gap-2">
        <div className="relative w-[46px] shrink-0" style={{ height: CHART_HEIGHT }}>
          <span className="absolute right-0 translate-y-1/2 rounded-full bg-[var(--orange)] px-2 py-0.5 text-[11px] font-bold text-black" style={{ bottom: y(average) }}>
            {hoursLabel(average)}
          </span>
        </div>
        <div className="relative grid min-w-0 flex-1 grid-cols-7 gap-1 border-b border-line3 sm:gap-2" style={{ height: CHART_HEIGHT }}>
          {dates.map((date, i) => {
            const current = date === today;
            const value = minutes[i] ?? 0;
            return (
              <div key={date} className="flex min-w-0 flex-col items-center justify-end" title={`${formatEntryDate(date, today)}: ${value ? formatDuration(value) : "nothing logged"}`}>
                {value > 0 && (
                  <>
                    <span className={clsx("mb-1 text-[11px] font-bold tabular-nums", current ? "text-foreground" : "text-t3")}>{hoursLabel(value)}</span>
                    <div
                      className={clsx("w-full rounded-t-[10px]", !current && "os-hatch")}
                      style={{
                        height: Math.max(4, y(value)),
                        // Past days: hatching over a light lime tint, so a logged day never reads as an empty placeholder.
                        background: current ? "linear-gradient(to bottom, var(--accent), color-mix(in srgb, var(--accent) 45%, transparent))" : undefined,
                        backgroundColor: current ? undefined : "color-mix(in srgb, var(--accent-solid) 28%, transparent)",
                      }}
                    />
                  </>
                )}
              </div>
            );
          })}
          <div className="pointer-events-none absolute inset-x-0 border-t-[1.5px] border-dashed border-[var(--orange)]" style={{ bottom: y(average) }} />
        </div>
      </div>
      <div aria-hidden="true" className="mt-2 flex gap-2">
        <span className="w-[46px] shrink-0 text-right text-[11px] leading-tight text-t6">avg / day</span>
        <div className="grid min-w-0 flex-1 grid-cols-7 gap-1 sm:gap-2">
          {dates.map((date) => {
            const d = new Date(`${date}T00:00:00`);
            return (
              <span key={date} className={clsx("text-center text-[11.5px] leading-tight", date === today ? "font-bold" : "text-t6")}>
                {d.toLocaleDateString("en-GB", { weekday: "short" })}
                <span className="block text-[11px] font-normal">{d.getDate()}</span>
              </span>
            );
          })}
        </div>
      </div>
    </figure>
  );
}

function Stat({ label, value, note, tone = "neutral" }: { label: string; value: string; note: string; tone?: Tone }) {
  return (
    <div className="min-w-0">
      <p className="text-[12px] text-t5">{label}</p>
      <p className="mt-0.5 text-[18px] font-semibold tabular-nums tracking-[-0.02em] [overflow-wrap:anywhere]">{value}</p>
      <p className={clsx("text-[11.5px]", tone === "good" ? "text-green" : tone === "bad" ? "text-red" : "text-t6")}>{note}</p>
    </div>
  );
}

/** A change against the previous 7 days; no change is said in words and stays neutral. */
const versus = (value: number, delta: number, text: string) =>
  delta !== 0 ? `${text} vs the 7 days before` : value === 0 ? "None in the 7 days before either" : "Same as the 7 days before";

export function TimesheetWidget({ data, onLogTime, className }: { data: DashboardData; onLogTime: () => void; className?: string }) {
  const entries = data.time.recentEntries;
  const { last7Days: week, dates } = data;

  return (
    <Panel
      id="time"
      title="Last 7 days"
      subtitle={`${formatDuration(week.minutes)} logged · ${formatDuration(data.time.todayMinutes)} today`}
      className={className}
      actions={
        <>
          <PanelLink href="/app/time">Timesheet</PanelLink>
          <button type="button" onClick={onLogTime} className={outlineButton}>
            <Plus size={14} /> Log time
          </button>
        </>
      }
    >
      {week.minutes > 0 ? (
        <DaysChart dates={dates.window} minutes={week.minutesByDay} today={dates.today} />
      ) : (
        <div className="flex flex-col items-start gap-2 rounded-[12px] bg-surface2 p-4">
          <p className="text-[13.5px] text-t4">No time logged in the last 7 days.</p>
          {data.time.lastEntryDate && <p className="text-[12.5px] text-t6">Last entry: {formatEntryDate(data.time.lastEntryDate, dates.today)}</p>}
          <button type="button" onClick={onLogTime} className={outlineButton}>
            <Plus size={14} /> Log time
          </button>
        </div>
      )}

      <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 @3xl:grid-cols-4">
        <Stat
          label="Tasks done"
          value={String(week.tasksCompleted)}
          note={versus(week.tasksCompleted, week.tasksCompletedDelta, week.tasksCompletedDelta > 0 ? `+${week.tasksCompletedDelta}` : String(week.tasksCompletedDelta))}
          tone={deltaTone(week.tasksCompletedDelta)}
        />
        <Stat label="Time logged" value={formatDuration(week.minutes)} note={versus(week.minutes, week.minutesDelta, formatSignedDuration(week.minutesDelta))} tone={deltaTone(week.minutesDelta)} />
        {week.habitPossible > 0 ? (
          <Stat label="Habit consistency" value={`${week.habitConsistency}%`} note={`${week.habitCompletions} of ${week.habitPossible} check-ins`} />
        ) : (
          <Stat label="Habit consistency" value="—" note="No habits active in these days" />
        )}
        <Stat label="Net income" value={`${money(week.netIncome)} MAD`} note="Paid in minus spent" tone={week.netIncome < 0 ? "bad" : "neutral"} />
      </div>

      <div className="mt-4 border-t border-line pt-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.08em] text-t5">Recent entries</p>
        {entries.length === 0 ? (
          <p className="py-2 text-[13px] text-t6">No time logged yet.</p>
        ) : (
          <ul>
            {entries.map((entry) => (
              <li key={entry.id} className="flex items-start justify-between gap-3 border-b border-line2 py-2.5 last:border-b-0">
                <div className="min-w-0">
                  <p className="text-[13.5px] [overflow-wrap:anywhere]">{entry.label}</p>
                  <p className="text-[12px] text-t6">
                    {formatEntryDate(entry.date, dates.today)}
                    {entry.startTime && entry.endTime && ` · ${entry.startTime}–${entry.endTime}`}
                    {entry.category && ` · ${entry.category}`}
                  </p>
                </div>
                <span className="shrink-0 text-[13px] font-semibold tabular-nums">{formatDuration(entry.durationMinutes)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Panel>
  );
}
