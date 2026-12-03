"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { ArrowDownLeft, ArrowLeft, ArrowUpRight, PiggyBank, Pencil, Timer, Trash2 } from "lucide-react";
import { Panel } from "@/components/dashboard/panel";
import { AdminBody, AdminHeader, AdminPage, AdminRow, fillPanel } from "@/components/admin/admin-ui";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { EmergencyFundFormModal } from "@/components/finance/emergency-fund-form-modal";
import { EmergencyFundTransactionModal } from "@/components/finance/emergency-fund-transaction-modal";
import { deleteEmergencyFundTransaction } from "@/lib/actions/emergency-fund";
import { zonedDate } from "@/lib/dates";
import { MILESTONES, balanceSeries, monthsToTarget } from "@/lib/finance-insights";
import type { EmergencyFundDetail } from "@/lib/queries/emergency-fund";
import { dayLabel, money, percent } from "./finance-format";
import { Ring, financeMotion as styles, order } from "./finance-visuals";
import { MoneyUp } from "./money-up";
import { MilestoneNote, useMilestone } from "./fund-celebration";
import { pace } from "./funds-board";

/** The balance after each day with a movement, as a filled line with the target as a dashed line. */
function BalanceChart({ points, target }: { points: { date: string; balance: number }[]; target: number }) {
  if (points.length === 0) return <p className="text-[13px] text-t5">The line starts with your first deposit.</p>;
  const w = 600;
  const h = 200;
  const series = points.length === 1 ? [{ date: points[0].date, balance: 0 }, ...points] : points;
  const top = Math.max(target, ...series.map((p) => p.balance), 1);
  const x = (i: number) => (i / (series.length - 1)) * w;
  const y = (v: number) => h - 8 - (Math.max(0, v) / top) * (h - 24);
  const d = series.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.balance).toFixed(1)}`).join(" ");
  return (
    <figure aria-label={`Balance over time, from ${money(series[0].balance)} to ${money(series[series.length - 1].balance)} MAD`} className="flex flex-1 flex-col">
      <svg viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none" className={`${styles.reveal} h-[200px] w-full flex-1 overflow-visible`} aria-hidden="true">
        <defs>
          <linearGradient id="fund-fill" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--domain-savings)" stopOpacity="0.28" />
            <stop offset="100%" stopColor="var(--domain-savings)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {target > 0 && <line x1={0} x2={w} y1={y(target)} y2={y(target)} stroke="var(--t7)" strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />}
        <path d={`${d} L${w},${h} L0,${h} Z`} fill="url(#fund-fill)" />
        <path d={d} fill="none" stroke="var(--domain-savings)" strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      <div className="mt-1.5 flex justify-between text-[11px] text-t6">
        <span>{dayLabel(series[0].date, true)}</span>
        {target > 0 && <span>Dashed line: target {money(target)} MAD</span>}
        <span>{dayLabel(series[series.length - 1].date, true)}</span>
      </div>
    </figure>
  );
}

export function FundDetailClient({ fund, today }: { fund: EmergencyFundDetail; today: string }) {
  const router = useRouter();
  const [editOpen, setEditOpen] = useState(false);
  const [moving, setMoving] = useState<{ mode: "deposit" | "withdraw"; key: number } | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const ratio = fund.targetAmount > 0 ? fund.balance / fund.targetAmount : 0;
  const reached = fund.targetAmount > 0 && fund.balance >= fund.targetAmount;
  const history = fund.transactions.map((t) => ({ amount: t.amount, date: zonedDate(new Date(t.created_at)) }));
  const months = monthsToTarget(history, fund.balance, fund.targetAmount, today);
  const deposits = history.filter((t) => t.amount > 0);
  const { milestone, dismiss } = useMilestone(fund.id, fund.balance, fund.targetAmount);

  return (
    <AdminPage>
      <AdminHeader
        icon={PiggyBank}
        title={fund.name}
        description="A savings goal and every move in and out of it."
        actions={
          <>
            <Link href="/app/finance?tab=funds" className="inline-flex h-9 items-center gap-1.5 rounded-[11px] border border-line3 bg-surface px-3 text-[13px] font-semibold hover:bg-surface2">
              <ArrowLeft size={15} aria-hidden="true" /> Funds
            </Link>
            <button type="button" onClick={() => setEditOpen(true)} className="inline-flex h-9 items-center gap-1.5 rounded-[11px] border border-line3 bg-surface px-3 text-[13px] font-semibold hover:bg-surface2">
              <Pencil size={14} aria-hidden="true" /> Edit
            </button>
          </>
        }
      />
      <AdminBody>
        <AdminRow columns="@4xl:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)]">
          <section style={order(0)} className={clsx(styles.rise, "relative flex flex-col items-center gap-4 rounded-[18px] border border-line bg-surface p-5 text-center shadow-card")}>
            <Ring size={176} stroke={15} parts={[{ key: "saved", value: Math.min(fund.balance, fund.targetAmount), color: reached ? "var(--green)" : "var(--domain-savings)" }, { key: "left", value: Math.max(0, fund.targetAmount - fund.balance), color: "transparent" }]} label={`${percent(Math.min(1, ratio))} funded`}>
              <span className="text-[30px] font-semibold tracking-[-0.03em] tabular-nums">{percent(Math.min(1, ratio))}</span>
              <span className="text-[11.5px] text-t6">funded</span>
            </Ring>
            <div>
              <p className="text-[28px] font-semibold tracking-[-0.03em] tabular-nums">
                <MoneyUp value={fund.balance} />
                <span className="text-[14px] font-medium text-t5"> / {money(fund.targetAmount)} MAD</span>
              </p>
              <p className="mt-1 inline-flex items-center gap-1.5 text-[13px] text-t4">
                <Timer size={14} aria-hidden="true" className={reached ? "text-green" : "text-[var(--domain-savings)]"} /> {pace(months, reached)}
              </p>
            </div>
            <ol aria-label="Milestones" className="grid w-full grid-cols-4 gap-1.5">
              {MILESTONES.map((m) => {
                const hit = ratio * 100 >= m;
                return (
                  <li key={m} className={clsx("rounded-[10px] border px-1 py-1.5 text-[12px] font-semibold", hit ? "border-transparent bg-[color-mix(in_srgb,var(--domain-savings)_18%,transparent)] text-foreground" : "border-dashed border-line3 text-t7")}>
                    {m}%<span className="sr-only">{hit ? " reached" : " not yet"}</span>
                  </li>
                );
              })}
            </ol>
            {milestone !== null && <MilestoneNote name={fund.name} milestone={milestone} onDismiss={dismiss} />}
            <div className="mt-auto flex w-full gap-2">
              <button type="button" onClick={() => setMoving({ mode: "deposit", key: Date.now() })} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[12px] bg-accent text-[13.5px] font-semibold text-on-accent hover:opacity-90">
                <ArrowDownLeft size={15} aria-hidden="true" /> Add money
              </button>
              <button type="button" onClick={() => setMoving({ mode: "withdraw", key: Date.now() })} className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-[12px] border border-line3 text-[13.5px] font-semibold text-t2 hover:bg-surface2">
                <ArrowUpRight size={15} aria-hidden="true" /> Withdraw
              </button>
            </div>
          </section>
          <Panel id="fund-chart" title="Balance over time" subtitle={`${deposits.length} deposit${deposits.length === 1 ? "" : "s"} · ${history.length - deposits.length} withdrawal${history.length - deposits.length === 1 ? "" : "s"}`} className={fillPanel}>
            <BalanceChart points={balanceSeries(history)} target={fund.targetAmount} />
          </Panel>
        </AdminRow>

        <Panel id="fund-moves" title={`Moves (${fund.transactions.length})`} subtitle="Newest first">
          {fund.transactions.length === 0 ? (
            <p className="text-[13px] text-t5">No money in yet. Add your first deposit.</p>
          ) : (
            <ul className="flex flex-col">
              {fund.transactions.map((t, i) => (
                <li key={t.id} style={order(i)} className={clsx(styles.appear, "group flex items-center gap-3 border-b border-line2 py-2.5 last:border-b-0")}>
                  <span className={clsx("flex h-8 w-8 shrink-0 items-center justify-center rounded-full", t.amount > 0 ? "bg-[var(--g12)] text-green" : "bg-r13 text-red")}>
                    {t.amount > 0 ? <ArrowDownLeft size={15} aria-hidden="true" /> : <ArrowUpRight size={15} aria-hidden="true" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium">{t.note || (t.amount > 0 ? "Deposit" : "Withdrawal")}</span>
                    <span className="block text-[12px] text-t5">{dayLabel(zonedDate(new Date(t.created_at)), true)}</span>
                  </span>
                  <span className={clsx("shrink-0 text-[14px] font-semibold tabular-nums", t.amount > 0 ? "text-green" : "text-red")}>
                    {t.amount > 0 ? "+" : "−"}
                    {money(Math.abs(t.amount))}
                  </span>
                  <button type="button" onClick={() => setDeletingId(t.id)} aria-label="Delete this move" className="shrink-0 rounded-[8px] p-1.5 text-t5 transition-opacity hover:bg-r13 hover:text-red lg:opacity-0 lg:group-focus-within:opacity-100 lg:group-hover:opacity-100">
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </AdminBody>

      <EmergencyFundFormModal open={editOpen} onClose={() => setEditOpen(false)} fund={{ id: fund.id, name: fund.name, targetAmount: fund.targetAmount }} />
      {moving && <EmergencyFundTransactionModal key={moving.key} open onClose={() => setMoving(null)} fundId={fund.id} initialMode={moving.mode} />}
      <ConfirmDialog
        open={Boolean(deletingId)}
        onClose={() => setDeletingId(null)}
        title="Delete this move"
        description="Remove this entry from the fund's ledger? This can't be undone."
        onConfirm={async () => {
          if (deletingId) {
            await deleteEmergencyFundTransaction(deletingId);
            router.refresh();
          }
        }}
      />
    </AdminPage>
  );
}
