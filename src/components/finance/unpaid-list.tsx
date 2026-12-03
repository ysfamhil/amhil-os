"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Check, Loader2, Send } from "lucide-react";
import { updateIncome } from "@/lib/actions/income";
import type { IncomeLite } from "@/lib/finance-insights";
import { dayLabel, money } from "./finance-format";

type Row = IncomeLite & { waiting: number; label: string };

/** Income still to come in, oldest first, with one-click status steps (Expected → Invoiced → Paid). */
export function UnpaidList({ rows, limit = 5 }: { rows: Row[]; limit?: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [done, setDone] = useState<Partial<Record<string, "Invoiced" | "Paid">>>({});
  const [error, setError] = useState<string | null>(null);

  async function step(row: Row, status: "Invoiced" | "Paid") {
    setError(null);
    setBusy(row.id + status);
    try {
      await updateIncome(row.id, { status });
      setDone((d) => ({ ...d, [row.id]: status }));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update that entry.");
    } finally {
      setBusy(null);
    }
  }

  if (rows.length === 0) return <p className="text-[13px] text-t5">Nothing waiting. Every invoice is paid.</p>;

  return (
    <>
      <ul className="flex flex-col">
        {rows.slice(0, limit).map((row) => {
          const status: IncomeLite["status"] = done[row.id] ?? row.status;
          const late = row.waiting > 0;
          return (
            <li key={row.id} className="flex items-center gap-3 border-b border-line2 py-2.5 last:border-b-0">
              <span
                aria-hidden="true"
                className={clsx("h-2 w-2 shrink-0 rounded-full", status === "Paid" ? "bg-green" : status === "Invoiced" ? "bg-[var(--blue)]" : "bg-amber")}
              />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[13.5px] font-medium">{row.label}</span>
                <span className={clsx("block text-[12px]", status === "Paid" ? "text-green" : late && row.waiting > 14 ? "text-amber" : "text-t5")}>
                  {status === "Paid"
                    ? "Marked paid"
                    : `${status} · ${row.waiting > 0 ? `${row.waiting} day${row.waiting === 1 ? "" : "s"} waiting` : row.waiting === 0 ? "due today" : `due ${dayLabel(row.date)}`}`}
                </span>
              </span>
              <span className="shrink-0 text-[13.5px] font-semibold tabular-nums">{money(row.amount)}</span>
              {status !== "Paid" && (
                <span className="flex shrink-0 gap-1">
                  {status === "Expected" && (
                    <button
                      type="button"
                      onClick={() => void step(row, "Invoiced")}
                      disabled={busy !== null}
                      title="Mark invoiced"
                      aria-label={`Mark ${row.label} invoiced`}
                      className="flex h-7 w-7 items-center justify-center rounded-[8px] border border-line3 text-t4 transition-colors hover:bg-surface2 hover:text-foreground disabled:opacity-50"
                    >
                      {busy === row.id + "Invoiced" ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => void step(row, "Paid")}
                    disabled={busy !== null}
                    aria-label={`Mark ${row.label} paid`}
                    className="inline-flex h-7 items-center gap-1 rounded-[8px] bg-accent px-2 text-[12px] font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50"
                  >
                    {busy === row.id + "Paid" ? <Loader2 size={13} className="animate-spin" /> : <Check size={13} />} Paid
                  </button>
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {rows.length > limit && <p className="mt-2 text-[12px] text-t6">+{rows.length - limit} more in Income</p>}
      {error && <p role="alert" className="mt-2 text-[12.5px] text-red">{error}</p>}
    </>
  );
}
