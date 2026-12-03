import clsx from "clsx";
import { formatDuration } from "@/lib/duration";
import { financeMotion as styles, order } from "@/components/finance/finance-visuals";

const KNOWN: Record<string, string> = {
  Work: "var(--domain-tasks)",
  Learning: "var(--domain-learning)",
  Personal: "var(--domain-habits)",
  Admin: "var(--domain-time)",
  Other: "var(--t6)",
  Uncategorized: "var(--t7)",
};
const EXTRA = ["var(--domain-goals)", "var(--domain-crm)", "var(--domain-notes)", "var(--domain-savings)", "var(--domain-journal)"];

/** A steady colour per category name, so Work is the same colour everywhere. */
export function categoryColor(name: string): string {
  if (KNOWN[name]) return KNOWN[name];
  let h = 0;
  for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return EXTRA[h % EXTRA.length];
}

/** Monday to Sunday as stacked bars by category; today is marked and future days are faint. */
export function WeekChart({ days, today }: { days: { date: string; total: number; parts: { category: string; minutes: number }[] }[]; today: string }) {
  const max = Math.max(60, ...days.map((d) => d.total));
  return (
    <div role="img" aria-label={`This week: ${days.map((d) => `${weekday(d.date)} ${formatDuration(d.total)}`).join(", ")}`} className="flex h-[188px] items-end gap-2 @3xl:gap-3">
      {days.map((d, i) => {
        const isToday = d.date === today;
        const future = d.date > today;
        return (
          <div key={d.date} className="flex h-full min-w-0 flex-1 flex-col items-center gap-1.5">
            <span className={clsx("text-[11px] tabular-nums", d.total ? "text-t4" : "text-t8")}>{d.total ? formatDuration(d.total) : "–"}</span>
            <div className={clsx("relative flex w-full max-w-[46px] flex-1 flex-col-reverse overflow-hidden rounded-[9px]", future ? "bg-track/50" : "bg-track")}>
              <div style={{ ...order(i), height: `${(d.total / max) * 100}%` }} className={clsx(styles.growY, "flex w-full origin-bottom flex-col-reverse")}>
                {d.parts.map((p) => (
                  <span key={p.category} title={`${p.category}: ${formatDuration(p.minutes)}`} style={{ flexGrow: p.minutes, backgroundColor: categoryColor(p.category) }} className="block min-h-[2px] w-full border-t border-surface first:border-t-0" />
                ))}
              </div>
            </div>
            <span className={clsx("flex h-6 w-9 items-center justify-center rounded-[8px] text-[11.5px] font-medium", isToday ? "bg-foreground text-background" : future ? "text-t8" : "text-t5")}>{weekday(d.date)}</span>
          </div>
        );
      })}
    </div>
  );
}

export function weekday(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString("en-GB", { weekday: "short", timeZone: "UTC" });
}

/** One category as a labelled bar with its hours and share. */
export function CategoryBar({ name, minutes, share, index }: { name: string; minutes: number; share: number; index: number }) {
  const color = categoryColor(name);
  return (
    <div style={order(index)} className={styles.appear}>
      <span className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="flex min-w-0 items-center gap-2 truncate font-medium">
          <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: color }} />
          {name}
        </span>
        <span className="shrink-0 tabular-nums text-t3">
          {formatDuration(minutes)} <span className="text-t6">· {Math.round(share * 100)}%</span>
        </span>
      </span>
      <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-track">
        <span style={{ ...order(index), width: `${Math.max(2, share * 100)}%`, backgroundColor: color }} className={clsx(styles.growX, "block h-full origin-left rounded-full")} />
      </span>
    </div>
  );
}
