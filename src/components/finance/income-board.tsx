"use client";

import { useCallback, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { ChevronRight, Loader2, Plus, Wallet } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { IncomeFormModal } from "@/components/finance/income-form-modal";
import { deleteIncome, updateIncome } from "@/lib/actions/income";
import { daysBetween } from "@/lib/finance-insights";
import type { Income, IncomeStatus } from "@/types/database";
import { dayLabel, money } from "./finance-format";
import { LedgerList } from "./ledger-list";
import { MoneyUp } from "./money-up";

const STATUS_STYLE: Record<IncomeStatus, { dot: string; chip: string }> = {
  Expected: { dot: "var(--amber)", chip: "bg-[color-mix(in_srgb,var(--amber)_14%,transparent)] text-amber" },
  Invoiced: { dot: "var(--blue)", chip: "bg-[color-mix(in_srgb,var(--blue)_14%,transparent)] text-[var(--blue)]" },
  Paid: { dot: "var(--green)", chip: "bg-[var(--g12)] text-green" },
  Cancelled: { dot: "var(--t7)", chip: "bg-surface3 text-t6 line-through" },
};
const NEXT: Partial<Record<IncomeStatus, IncomeStatus>> = { Expected: "Invoiced", Invoiced: "Paid" };

export function IncomeBoard({ entries, clients, today }: { entries: Income[]; clients: Record<string, string>; today: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [modalOpen, setModalOpen] = useState(() => searchParams.get("new") === "1");
  const [editingEntry, setEditingEntry] = useState<Income | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<Income | null>(null);
  const [stepping, setStepping] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const label = useCallback((i: Income) => i.description || (i.client_id && clients[i.client_id]) || i.source || "Income", [clients]);
  const matchChip = useCallback((i: Income, chip: string) => (chip === "open" ? i.status === "Expected" || i.status === "Invoiced" : i.status === chip), []);
  const searchText = useCallback((i: Income) => `${label(i)} ${i.source ?? ""} ${(i.client_id && clients[i.client_id]) || ""} ${i.status} ${i.amount}`, [label, clients]);

  async function advance(i: Income) {
    const next = NEXT[i.status];
    if (!next) return;
    setError(null);
    setStepping(i.id);
    try {
      await updateIncome(i.id, { status: next });
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update that entry.");
    } finally {
      setStepping(null);
    }
  }

  const statusParam = searchParams.get("status");

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-t5">Tap a status to move it along: Expected → Invoiced → Paid.</p>
        <button
          type="button"
          onClick={() => {
            setEditingEntry(null);
            setModalOpen(true);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-[11px] border border-line3 bg-surface px-3 text-[13px] font-semibold transition-colors hover:bg-surface2"
        >
          <Plus size={15} /> Add income
        </button>
      </div>
      {error && <p role="alert" className="text-[13px] text-red">{error}</p>}

      <LedgerList
        rows={entries}
        noun="income"
        chips={[
          { key: "open", label: "Not paid yet", color: "var(--amber)" },
          ...(["Paid", "Invoiced", "Expected", "Cancelled"] as const).map((s) => ({ key: s, label: s, color: STATUS_STYLE[s].dot })),
        ]}
        initialChip={statusParam ?? "all"}
        matchChip={matchChip}
        searchText={searchText}
        title={label}
        meta={(i) => {
          const waiting = daysBetween(i.date, today);
          const client = i.client_id ? clients[i.client_id] : null;
          return (
            <>
              <span>{dayLabel(i.date, i.date.slice(0, 4) !== today.slice(0, 4))}</span>
              {client && client !== label(i) && <span>· {client}</span>}
              {i.source && i.source !== label(i) && <span>· {i.source}</span>}
              {(i.status === "Invoiced" || i.status === "Expected") && waiting > 14 && <span className="text-amber">· waiting {waiting} days</span>}
            </>
          );
        }}
        leading={(i) => (
          <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px]" style={{ backgroundColor: `color-mix(in srgb, ${STATUS_STYLE[i.status].dot} 16%, transparent)` }}>
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: STATUS_STYLE[i.status].dot }} />
          </span>
        )}
        trailing={(i) => {
          const next = NEXT[i.status];
          const chip = clsx("inline-flex h-6 shrink-0 items-center gap-0.5 rounded-full px-2 text-[11.5px] font-semibold", STATUS_STYLE[i.status].chip);
          return next ? (
            <button type="button" onClick={() => void advance(i)} disabled={stepping !== null} title={`Mark ${next.toLowerCase()}`} aria-label={`${i.status}. Mark ${next.toLowerCase()}`} className={clsx(chip, "transition-transform hover:scale-105 disabled:opacity-60")}>
              {stepping === i.id ? <Loader2 size={11} className="animate-spin" /> : null}
              {i.status}
              <ChevronRight size={12} aria-hidden="true" />
            </button>
          ) : (
            <span className={chip}>{i.status}</span>
          );
        }}
        amountClass={(i) => (i.status === "Paid" ? "text-green" : i.status === "Cancelled" ? "text-t7 line-through" : "text-t3")}
        today={today}
        summary={(shown, monthly) => {
          const paid = shown.filter((i) => i.status === "Paid");
          const open = shown.filter((i) => i.status === "Expected" || i.status === "Invoiced");
          const paidByMonth = monthly(paid);
          const month = paidByMonth[paidByMonth.length - 1];
          const lastMonth = paidByMonth[paidByMonth.length - 2];
          const sum = (list: Income[]) => list.reduce((t, i) => t + i.amount, 0);
          return [
            { label: "Shown", color: "var(--blue)", value: <MoneyUp value={shown.length} />, note: `${shown.length === 1 ? "entry" : "entries"} in this view`, spark: monthly(shown, true) },
            { label: "Paid", color: "var(--green)", value: <MoneyUp value={sum(paid)} />, note: `${paid.length} payment${paid.length === 1 ? "" : "s"} received`, spark: paidByMonth },
            { label: "Still to come in", color: "var(--amber)", value: <MoneyUp value={sum(open)} />, note: open.length ? `${open.length} expected or invoiced` : "Nothing waiting", spark: monthly(open) },
            { label: "Paid this month", color: "var(--accent-solid)", value: <MoneyUp value={month} />, note: `${money(lastMonth)} MAD last month`, spark: paidByMonth },
          ];
        }}
        empty={<EmptyState icon={Wallet} title="No income yet" description="Add income as it comes in, or type “+500 client” in Quick add." />}
        onEdit={(i) => {
          setEditingEntry(i);
          setModalOpen(true);
        }}
        onDelete={setDeletingEntry}
      />

      <IncomeFormModal key={editingEntry?.id ?? "new"} open={modalOpen} onClose={() => setModalOpen(false)} income={editingEntry} />

      <ConfirmDialog
        open={Boolean(deletingEntry)}
        onClose={() => setDeletingEntry(null)}
        title="Delete income"
        description={`Delete this ${deletingEntry ? money(deletingEntry.amount) : ""} MAD income record? This can't be undone.`}
        onConfirm={async () => {
          if (deletingEntry) {
            await deleteIncome(deletingEntry.id);
            router.refresh();
          }
        }}
      />
    </>
  );
}
