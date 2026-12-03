"use client";

import { useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ArrowDownLeft, ArrowRight, ArrowUpRight, Plus, ShieldCheck, Timer } from "lucide-react";
import { Panel } from "@/components/dashboard/panel";
import { fillPanel } from "@/components/admin/admin-ui";
import { EmptyState } from "@/components/ui/empty-state";
import { EmergencyFundFormModal } from "@/components/finance/emergency-fund-form-modal";
import { EmergencyFundTransactionModal } from "@/components/finance/emergency-fund-transaction-modal";
import { MILESTONES, addMonths, monthOf, monthsToTarget } from "@/lib/finance-insights";
import type { FundWithHistory } from "@/lib/queries/emergency-fund";
import { money, monthName, percent } from "./finance-format";
import { Ring, Sparkline, Tile, compact, financeMotion as styles, order } from "./finance-visuals";
import { MoneyUp } from "./money-up";
import { MilestoneNote, useMilestone } from "./fund-celebration";

const addButton =
  "inline-flex h-9 items-center gap-1.5 rounded-[11px] bg-accent px-3 text-[13px] font-semibold text-on-accent shadow-card transition-[opacity,transform] hover:-translate-y-px hover:opacity-95";

export function pace(months: number | null, reached: boolean) {
  if (reached) return "Goal reached";
  if (months === null) return "Add to it to see when you'll get there";
  if (months <= 1) return "About a month to go at your pace";
  if (months > 120) return "10+ years at your recent pace";
  return `≈ ${months} months to go at your pace`;
}

function FundCard({ fund, index, today, onMove }: { fund: FundWithHistory; index: number; today: string; onMove: (mode: "deposit" | "withdraw") => void }) {
  const ratio = fund.targetAmount > 0 ? fund.balance / fund.targetAmount : 0;
  const reached = fund.balance >= fund.targetAmount && fund.targetAmount > 0;
  const months = monthsToTarget(fund.history, fund.balance, fund.targetAmount, today);
  const { milestone, dismiss } = useMilestone(fund.id, fund.balance, fund.targetAmount);
  const line = fund.history.reduce<number[]>((out, t) => [...out, (out.at(-1) ?? 0) + t.amount], []);

  return (
    <article style={order(index)} className={clsx(styles.rise, "relative flex flex-col gap-4 rounded-[18px] border border-line bg-surface p-4 shadow-card transition-[border-color] hover:border-line4 sm:p-5")}>
      <div className="flex items-center gap-4">
        <Ring
          size={112}
          stroke={11}
          parts={[{ key: "saved", value: Math.min(fund.balance, fund.targetAmount), color: reached ? "var(--green)" : "var(--domain-savings)" }, { key: "left", value: Math.max(0, fund.targetAmount - fund.balance), color: "transparent" }]}
          label={`${fund.name}: ${percent(Math.min(1, ratio))} funded`}
        >
          <span className="text-[19px] font-semibold tabular-nums">{percent(Math.min(1, ratio))}</span>
          <span className="text-[10.5px] text-t6">funded</span>
        </Ring>
        <div className="min-w-0 flex-1">
          <Link href={`/app/finance/funds/${fund.id}`} className="group inline-flex max-w-full items-center gap-1 text-[16px] font-semibold tracking-[-0.01em] hover:underline">
            <span className="truncate">{fund.name}</span>
            <ArrowRight size={14} aria-hidden="true" className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100" />
          </Link>
          <p className="mt-0.5 text-[24px] font-semibold tracking-[-0.03em] tabular-nums">
            <MoneyUp value={fund.balance} />
            <span className="text-[13px] font-medium text-t5"> / {money(fund.targetAmount)} MAD</span>
          </p>
          <p className="text-[12.5px] text-t5">{reached ? "Nothing left to save" : `${money(fund.targetAmount - fund.balance)} MAD left`}</p>
        </div>
      </div>

      <div className="flex items-center gap-2 rounded-[12px] bg-surface2 px-3 py-2 text-[12.5px] text-t3">
        <Timer size={14} aria-hidden="true" className={reached ? "text-green" : "text-[var(--domain-savings)]"} />
        {pace(months, reached)}
      </div>

      {milestone !== null && <MilestoneNote name={fund.name} milestone={milestone} onDismiss={dismiss} />}

      <ol aria-label="Milestones" className="grid grid-cols-4 gap-1.5">
        {MILESTONES.map((m) => {
          const hit = ratio * 100 >= m;
          return (
            <li key={m} className={clsx("rounded-[10px] border px-1 py-1 text-center text-[11.5px] font-semibold", hit ? "border-transparent bg-[color-mix(in_srgb,var(--domain-savings)_18%,transparent)] text-foreground" : "border-dashed border-line3 text-t7")}>
              {m}%<span className="sr-only">{hit ? " reached" : " not yet"}</span>
            </li>
          );
        })}
      </ol>

      {line.length > 1 && <Sparkline values={[0, ...line]} color="var(--domain-savings)" />}

      <div className="mt-auto flex gap-2">
        <button type="button" onClick={() => onMove("deposit")} className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[11px] bg-accent text-[13px] font-semibold text-on-accent transition-opacity hover:opacity-90">
          <ArrowDownLeft size={15} aria-hidden="true" /> Add money
        </button>
        <button type="button" onClick={() => onMove("withdraw")} className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-[11px] border border-line3 text-[13px] font-semibold text-t2 transition-colors hover:bg-surface2">
          <ArrowUpRight size={15} aria-hidden="true" /> Withdraw
        </button>
      </div>
    </article>
  );
}

export function FundsBoard({ funds, today }: { funds: FundWithHistory[]; today: string }) {
  const [createOpen, setCreateOpen] = useState(false);
  const [moving, setMoving] = useState<{ id: string; mode: "deposit" | "withdraw"; key: number } | null>(null);

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[13px] text-t5">{funds.length ? "Open a fund to see every move in and out." : "Savings goals and how fast they fill."}</p>
        <button type="button" onClick={() => setCreateOpen(true)} className={addButton}>
          <Plus size={15} aria-hidden="true" /> New fund
        </button>
      </div>

      {funds.length === 0 ? (
        <EmptyState
          icon={ShieldCheck}
          title="No funds yet"
          description="Create a fund for a goal (an emergency cushion, a trip, a laptop) and watch it fill up."
          action={
            <button type="button" onClick={() => setCreateOpen(true)} className={addButton}>
              <Plus size={15} aria-hidden="true" /> New fund
            </button>
          }
        />
      ) : (
        <>
          <SavingsTiles funds={funds} today={today} />
          {funds.length === 1 ? (
            <div className="grid grid-cols-1 gap-3 @3xl:gap-4 @4xl:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)]">
              <FundCard fund={funds[0]} index={4} today={today} onMove={(mode) => setMoving({ id: funds[0].id, mode, key: Date.now() })} />
              <SavingsChart funds={funds} today={today} />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-3 @3xl:grid-cols-[repeat(auto-fit,minmax(340px,1fr))] @3xl:gap-4">
                {funds.map((fund, i) => (
                  <FundCard key={fund.id} fund={fund} index={i + 4} today={today} onMove={(mode) => setMoving({ id: fund.id, mode, key: Date.now() })} />
                ))}
              </div>
              <SavingsChart funds={funds} today={today} />
            </>
          )}
        </>
      )}

      <EmergencyFundFormModal open={createOpen} onClose={() => setCreateOpen(false)} />
      {moving && <EmergencyFundTransactionModal key={moving.key} open onClose={() => setMoving(null)} fundId={moving.id} initialMode={moving.mode} />}
    </>
  );
}

function savingsMonths(funds: FundWithHistory[], today: string) {
  const thisMonth = monthOf(today);
  const months = Array.from({ length: 6 }, (_, i) => addMonths(thisMonth, i - 5));
  const perMonth = months.map((m) => funds.reduce((t, f) => t + f.history.filter((x) => monthOf(x.date) === m).reduce((s, x) => s + x.amount, 0), 0));
  return { thisMonth, months, perMonth };
}

/** All funds together, drawn like the Overview tiles. */
function SavingsTiles({ funds, today }: { funds: FundWithHistory[]; today: string }) {
  const { months, perMonth } = savingsMonths(funds, today);
  const saved = funds.reduce((t, f) => t + f.balance, 0);
  const target = funds.reduce((t, f) => t + f.targetAmount, 0);
  const left = Math.max(0, target - saved);
  const past = perMonth.slice(0, -1).filter((v) => v !== 0);
  const average = past.length ? past.reduce((t, v) => t + v, 0) / past.length : null;
  const now = perMonth[perMonth.length - 1];
  const history = funds.flatMap((f) => f.history);
  const eta = monthsToTarget(history, saved, target, today);
  const before = history.filter((x) => monthOf(x.date) < months[0]).reduce((t, x) => t + x.amount, 0);
  const balances = perMonth.reduce<number[]>((out, v) => [...out, (out.at(-1) ?? before) + v], []);

  return (
    <div className="grid grid-cols-2 gap-3 @3xl:gap-4 @4xl:grid-cols-4">
      <Tile index={0} label="Saved in total" color="var(--domain-savings)" spark={balances} note={target > 0 ? `${percent(Math.min(1, saved / target))} of all goals` : "No targets set"}>
        <MoneyUp value={saved} />
      </Tile>
      <Tile index={1} label="This month" color={now < 0 ? "var(--red)" : "var(--green)"} spark={perMonth} note={now === 0 ? "Nothing moved yet" : now > 0 ? "Added to your funds" : "Taken out"}>
        <span className={now > 0 ? "text-green" : now < 0 ? "text-red" : undefined}>
          <MoneyUp value={now} sign />
        </span>
      </Tile>
      <Tile index={2} label="Usual month" color="var(--accent-solid)" spark={perMonth} note={average === null ? "Builds up as you save" : now >= average && now > 0 ? "Already beaten this month" : `${money(Math.max(0, average - now))} MAD to match it`}>
        {average === null ? <span className="text-t7">—</span> : <MoneyUp value={average} />}
      </Tile>
      <Tile index={3} label="Left to save" color="var(--amber)" spark={balances.map((b) => Math.max(0, target - b))} note={left === 0 ? "Every goal reached" : pace(eta, false)}>
        <MoneyUp value={left} />
      </Tile>
    </div>
  );
}

/** Six months of saving as bars, this month highlighted. */
function SavingsChart({ funds, today }: { funds: FundWithHistory[]; today: string }) {
  const { thisMonth, months, perMonth } = savingsMonths(funds, today);
  const top = Math.max(1, ...perMonth.map(Math.abs));
  const total = perMonth.reduce((t, v) => t + v, 0);

  return (
    <Panel id="saved-per-month" title="Saved per month" subtitle={`Deposits minus withdrawals, last 6 months · ${total >= 0 ? "+" : "−"}${money(Math.abs(total))} MAD in all`} className={fillPanel}>
      <figure className="flex flex-1 flex-col" aria-label={`Saved per month: ${months.map((m, i) => `${monthName(m)} ${money(perMonth[i])}`).join(", ")}`}>
        <div aria-hidden="true" className="grid min-h-[170px] flex-1 grid-cols-6 items-end gap-3 border-b border-line3">
          {perMonth.map((v, i) => (
            <div key={months[i]} className="flex h-full flex-col items-center justify-end">
              <span className={clsx("mb-1 text-[11px] font-semibold tabular-nums", i === perMonth.length - 1 ? "text-foreground" : "text-t5")}>{v ? compact(v) : ""}</span>
              {v !== 0 ? (
                <span
                  className={clsx(styles.growY, "w-full max-w-[64px] rounded-t-[9px]", i === perMonth.length - 1 && styles.breathe)}
                  style={{ ...order(i), height: `calc((100% - 20px) * ${Math.abs(v) / top})`, minHeight: 4, backgroundColor: v > 0 ? "var(--domain-savings)" : "var(--red)", opacity: i === perMonth.length - 1 ? 1 : 0.6 }}
                />
              ) : (
                <span className="h-1 w-full max-w-[64px] rounded-full bg-track" />
              )}
            </div>
          ))}
        </div>
        <div aria-hidden="true" className="mt-2 grid grid-cols-6 gap-3 text-center text-[11.5px] text-t6">
          {months.map((m) => (
            <span key={m} className={m === thisMonth ? "font-semibold text-foreground" : undefined}>{monthName(m)}</span>
          ))}
        </div>
      </figure>
    </Panel>
  );
}
