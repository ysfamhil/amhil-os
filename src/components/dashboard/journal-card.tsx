import Link from "next/link";
import { Panel, PanelLink, outlineButton } from "./panel";
import { formatShortDate } from "@/lib/journal";
import type { JournalSummary } from "@/lib/queries/journal";

/** Today's entry status, consistency, and recent entries. */
export function JournalCard({ summary, className }: { summary: JournalSummary; className?: string }) {
  const { hasToday, streak, last30, recent, today } = summary;
  const recentOther = recent.filter((entry) => entry.entry_date !== today).slice(0, 2);

  return (
    <Panel
      id="journal"
      title="Journal"
      subtitle={`${streak > 0 ? `${streak}-day streak` : "No streak yet"} · ${last30} of the last 30 days`}
      className={className}
      actions={<PanelLink href="/app/journal">All entries</PanelLink>}
    >
      <p className="text-[13.5px] [overflow-wrap:anywhere]">
        {hasToday ? (summary.todayTitle ? `Today: ${summary.todayTitle}` : "Today's entry is written.") : "Today's entry is not written yet."}
      </p>
      <Link href={`/app/journal?date=${today}`} className={`${outlineButton} mt-2`}>
        {hasToday ? "Open today's entry" : "Write today's entry"}
      </Link>
      {recentOther.length > 0 && (
        <ul className="mt-3 border-t border-line">
          {recentOther.map((entry) => (
            <li key={entry.entry_date} className="border-b border-line2 last:border-b-0">
              <Link href={`/app/journal?date=${entry.entry_date}`} className="flex items-baseline gap-3 py-2.5 text-[13px] hover:text-foreground">
                <span className="shrink-0 text-[12px] text-t6">{formatShortDate(entry.entry_date)}</span>
                <span className="min-w-0 [overflow-wrap:anywhere]">{entry.title || "Untitled"}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
