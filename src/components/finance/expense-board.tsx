"use client";

import { useCallback, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Plus, Receipt } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ExpenseFormModal } from "@/components/finance/expense-form-modal";
import { EXPENSE_TAGS } from "@/lib/tags";
import { deleteExpense } from "@/lib/actions/expenses";
import { UNTAGGED, monthOf, typicalMonthlySpend } from "@/lib/finance-insights";
import type { Expense } from "@/types/database";
import { dayLabel, money, tagColor } from "./finance-format";
import { LedgerList } from "./ledger-list";
import { MoneyUp } from "./money-up";

export function ExpenseBoard({ entries, today }: { entries: Expense[]; today: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [modalOpen, setModalOpen] = useState(() => searchParams.get("new") === "1");
  const [editingEntry, setEditingEntry] = useState<Expense | null>(null);
  const [deletingEntry, setDeletingEntry] = useState<Expense | null>(null);

  // Every tag in use, most used first (older entries can carry tags outside today's list).
  const counts = new Map<string, number>();
  for (const e of entries) counts.set(e.category || UNTAGGED, (counts.get(e.category || UNTAGGED) ?? 0) + 1);
  const chips = [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || EXPENSE_TAGS.indexOf(a[0]) - EXPENSE_TAGS.indexOf(b[0]))
    .map(([t, n]) => ({ key: t, label: `${t} · ${n}`, color: tagColor(t) }));
  const thisMonth = monthOf(today);
  const typical = typicalMonthlySpend(entries, thisMonth);

  const matchChip = useCallback((e: Expense, chip: string) => (e.category || UNTAGGED) === chip, []);
  const searchText = useCallback((e: Expense) => `${e.description ?? ""} ${e.category ?? ""} ${e.amount}`, []);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-t5">Tip: Quick add guesses the tag for you.</p>
        <button
          type="button"
          onClick={() => {
            setEditingEntry(null);
            setModalOpen(true);
          }}
          className="inline-flex h-9 items-center gap-1.5 rounded-[11px] border border-line3 bg-surface px-3 text-[13px] font-semibold transition-colors hover:bg-surface2"
        >
          <Plus size={15} /> Add expense
        </button>
      </div>

      <LedgerList
        rows={entries}
        noun="expenses"
        chips={chips}
        initialChip={searchParams.get("category") ?? "all"}
        matchChip={matchChip}
        searchText={searchText}
        title={(e) => e.description || e.category || "Expense"}
        meta={(e) => (
          <>
            <span className="inline-flex items-center gap-1">
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: tagColor(e.category) }} />
              {e.category || UNTAGGED}
            </span>
            <span>{dayLabel(e.date, e.date.slice(0, 4) !== today.slice(0, 4))}</span>
          </>
        )}
        leading={(e) => (
          <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] text-[12px] font-bold" style={{ backgroundColor: `color-mix(in srgb, ${tagColor(e.category)} 16%, transparent)`, color: tagColor(e.category) }}>
            {(e.category || "?").slice(0, 1)}
          </span>
        )}
        today={today}
        summary={(shown, monthly) => {
          const total = shown.reduce((t, e) => t + e.amount, 0);
          const sums = monthly(shown);
          const counts = monthly(shown, true);
          const month = sums[sums.length - 1];
          return [
            { label: "Shown", color: "var(--blue)", value: <MoneyUp value={shown.length} />, note: `${shown.length === 1 ? "entry" : "entries"} in this view`, spark: counts },
            { label: "Total shown", color: "var(--red)", value: <MoneyUp value={total} />, note: "MAD across these entries", spark: sums },
            { label: "Average entry", color: "var(--domain-crm)", value: shown.length ? <MoneyUp value={total / shown.length} /> : <span className="text-t7">—</span>, note: "MAD per entry", spark: sums.map((v, i) => (counts[i] ? v / counts[i] : 0)) },
            {
              label: "This month",
              color: typical && month > typical ? "var(--red)" : "var(--accent-solid)",
              value: <MoneyUp value={month} />,
              note: typical ? `${month > typical ? "Above" : "Within"} a usual month (~${money(typical)} MAD)` : "Usual month shows after a full month",
              spark: sums,
            },
          ];
        }}
        empty={<EmptyState icon={Receipt} title="No expenses yet" description="Use Quick add: type “120 cafe” and press Save." />}
        onEdit={(e) => {
          setEditingEntry(e);
          setModalOpen(true);
        }}
        onDelete={setDeletingEntry}
      />

      <ExpenseFormModal key={editingEntry?.id ?? "new"} open={modalOpen} onClose={() => setModalOpen(false)} expense={editingEntry} history={entries} />

      <ConfirmDialog
        open={Boolean(deletingEntry)}
        onClose={() => setDeletingEntry(null)}
        title="Delete expense"
        description={`Delete this ${deletingEntry ? money(deletingEntry.amount) : ""} MAD expense? This can't be undone.`}
        onConfirm={async () => {
          if (deletingEntry) {
            await deleteExpense(deletingEntry.id);
            router.refresh();
          }
        }}
      />
    </>
  );
}
