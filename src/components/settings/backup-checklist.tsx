"use client";

import clsx from "clsx";
import { AlertTriangle, CheckCircle2, CircleDashed, Info } from "lucide-react";
import { When } from "@/components/admin/admin-ui";
import { useLastBackup } from "./last-backup";

const FRESH_DAYS = 30;

/** Whether a backup time is within the last FRESH_DAYS days. */
function isFresh(iso: string, now: number = Date.now()) {
  return Date.parse(iso) >= now - FRESH_DAYS * 86_400_000;
}

/**
 * A short checklist. Only the first item can be checked automatically (from this browser's memory of the
 * last download); the others are advice, so they show as guidance, never as ticked boxes.
 */
export function BackupChecklist() {
  const last = useLastBackup();
  const fresh = last ? isFresh(last) : false;

  const items = [
    {
      state: last === undefined ? "unknown" : fresh ? "done" : "todo",
      title: `Download a full backup at least every ${FRESH_DAYS} days`,
      detail:
        last === undefined ? "Checking…" : last ? <>Last one from this browser: <When iso={last} />. Other browsers and devices keep their own record.</> : "No full backup downloaded in this browser yet.",
    },
    { state: "advice", title: "Keep a copy outside Supabase", detail: "A cloud drive or an external disk, so your data never depends on one provider." },
    { state: "advice", title: "Know what Supabase keeps", detail: "Automatic database backups depend on your Supabase plan. Check Database → Backups in the Supabase dashboard." },
    { state: "advice", title: "Restore goes into an empty workspace", detail: "To restore over existing data, download it first, then reset the workspace below." },
  ] as const;

  return (
    <ul className="flex flex-col">
      {items.map((item) => {
        const Icon = item.state === "done" ? CheckCircle2 : item.state === "todo" ? AlertTriangle : item.state === "unknown" ? CircleDashed : Info;
        return (
          <li key={item.title} className="relative flex items-start gap-3 border-b border-line2 py-3 last:border-b-0">
            <Icon
              size={18}
              aria-hidden="true"
              className={clsx("mt-px shrink-0", item.state === "done" ? "text-green" : item.state === "todo" ? "text-amber" : "text-t6")}
            />
            <span className="min-w-0">
              <span className="block text-[13.5px] font-medium">
                {item.title}
                {item.state === "done" && <span className="sr-only"> (done)</span>}
                {item.state === "todo" && <span className="sr-only"> (to do)</span>}
              </span>
              <span className="block text-[12.5px] text-t5">{item.detail}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}
