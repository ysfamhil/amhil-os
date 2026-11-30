import clsx from "clsx";
import { Plus } from "lucide-react";
import { Panel, PanelLink, money, outlineButton } from "./panel";
import { niceCeiling } from "@/lib/dashboard-rules";
import type { DashboardData } from "@/lib/dashboard";

const BAR_AREA = 72;

/** Axis numbers: 5000 → "5k", 2500 → "2.5k". */
const axisLabel = (n: number) => (n >= 1000 ? `${Math.round(n / 100) / 10}k` : String(n));

/** "Jun", with the year under the first month and under every January, so "Jun 26" can't be misread. */
function MonthLabel({ monthKey, showYear }: { monthKey: string; showYear: boolean }) {
  const d = new Date(Number(monthKey.slice(0, 4)), Number(monthKey.slice(5, 7)) - 1, 1);
  return (
    <span className="text-center text-[11px] leading-tight text-t6">
      {d.toLocaleDateString("en-GB", { month: "short" })}
      <span className={clsx("block text-[10.5px]", !showYear && "invisible")}>{d.getFullYear()}</span>
    </span>
  );
}

export function FinanceWidget({
  data,
  onAddIncome,
  onAddExpense,
  className,
}: {
  data: DashboardData;
  onAddIncome: () => void;
  onAddExpense: () => void;
  className?: string;
}) {
  const { revenue, expenses, netIncome } = data.finance.allTime;
  const flow = revenue + expenses;
  const incomeShare = flow > 0 ? Math.round((revenue / flow) * 100) : 0;
  const scaleTop = niceCeiling(Math.max(0, ...data.financeTrend.map((p) => Math.max(p.revenue, p.expenses))));
  const barHeight = (value: number) => (scaleTop ? Math.round((value / scaleTop) * BAR_AREA) : 0);

  return (
    <Panel
      id="money"
      title="Money"
      subtitle="All time · paid income minus expenses"
      className={className}
      actions={
        <>
          <PanelLink href="/app/finance">Finance</PanelLink>
          <button type="button" onClick={onAddIncome} className={outlineButton}>
            <Plus size={14} /> Income
          </button>
          <button type="button" onClick={onAddExpense} className={outlineButton}>
            <Plus size={14} /> Expense
          </button>
        </>
      }
    >
      {/* Side by side when the card has a full-width row; one column otherwise. */}
      <div className="@container">
        <div className="@3xl:grid @3xl:grid-cols-2 @3xl:items-start @3xl:gap-x-10">
          <div className="min-w-0">
            <p className="flex flex-wrap items-baseline gap-x-2">
              <span className={clsx("text-[34px] font-semibold tabular-nums tracking-[-0.03em]", netIncome < 0 && "text-red")}>{money(netIncome)}</span>
              <span className="text-[13px] text-t5">MAD net</span>
            </p>

            {flow === 0 ? (
              <p className="mt-3 text-[13px] text-t5">No paid income or expenses recorded yet.</p>
            ) : (
              <>
                <div className="mt-3 flex flex-wrap justify-between gap-x-4 gap-y-1 text-[13px]">
                  <p>
                    <span className="font-semibold tabular-nums">+{money(revenue)}</span> <span className="text-t5">income</span>
                  </p>
                  <p>
                    <span className="font-semibold tabular-nums">−{money(expenses)}</span> <span className="text-t5">expenses</span>
                  </p>
                </div>
                {/* Only the parts that exist are drawn: no sliver of lime when nothing was paid in. */}
                <div role="img" aria-label={flow ? `Income ${incomeShare}%, expenses ${100 - incomeShare}%` : "No paid income or expenses yet"} className="os-hatch mt-2 flex h-3 gap-1 rounded-full">
                  {revenue > 0 && (
                    <span className="min-w-0 rounded-full bg-accent" style={{ flexGrow: revenue, flexBasis: 0, boxShadow: "inset 0 0 0 1px color-mix(in srgb, var(--accent-ink) 35%, transparent)" }} />
                  )}
                  {expenses > 0 && <span className="min-w-0 rounded-full bg-[var(--orange)]" style={{ flexGrow: expenses, flexBasis: 0 }} />}
                </div>
              </>
            )}

            <div className="mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[11.5px] text-t5">
              <span className="font-semibold text-t4">Last 6 months</span>
              {scaleTop > 0 && (
                <span className="flex items-center gap-3">
                  <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: "var(--accent-solid)" }} />Paid income</span>
                  <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full bg-[var(--orange)]" />Expenses</span>
                </span>
              )}
            </div>
            {scaleTop === 0 ? (
              <div className="mt-2 flex min-h-[96px] items-center justify-center rounded-[12px] border border-dashed border-line3 px-4 text-center text-[12.5px] text-t6">
                No paid income or expenses in the last 6 months.
              </div>
            ) : (
              <figure aria-label={`Paid income and expenses for each of the last 6 months, in MAD; scale 0 to ${money(scaleTop)}`} className="mt-2 flex gap-2">
                <div aria-hidden="true" className="relative w-8 shrink-0 text-right text-[10.5px] tabular-nums text-t6" style={{ height: BAR_AREA }}>
                  <span className="absolute right-0 top-0 -translate-y-1/2">{axisLabel(scaleTop)}</span>
                  <span className="absolute bottom-0 right-0 translate-y-1/2">0</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="relative grid grid-cols-6 gap-2 border-b border-line3" style={{ height: BAR_AREA }}>
                    <span aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 border-t border-dashed border-line3" />
                    {data.financeTrend.map((point) => (
                      <div
                        key={point.key}
                        title={`${point.key}: ${money(point.revenue)} MAD paid in, ${money(point.expenses)} MAD spent`}
                        className="flex items-end justify-center gap-[3px]"
                      >
                        <span className="w-2.5 rounded-t-full" style={{ height: barHeight(point.revenue), backgroundColor: "var(--accent-solid)" }} />
                        <span className="w-2.5 rounded-t-full bg-[var(--orange)]" style={{ height: barHeight(point.expenses) }} />
                      </div>
                    ))}
                  </div>
                  <div aria-hidden="true" className="mt-1.5 grid grid-cols-6 gap-2">
                    {data.financeTrend.map((point, i) => (
                      <MonthLabel key={point.key} monthKey={point.key} showYear={i === 0 || point.key.endsWith("-01")} />
                    ))}
                  </div>
                </div>
              </figure>
            )}
          </div>

          <div className="mt-4 min-w-0 border-t border-line @3xl:mt-0 @3xl:border-t-0">
            {data.finance.recentTransactions.length === 0 ? (
              <p className="py-3 text-[13px] text-t6">No transactions yet.</p>
            ) : (
              <ul>
                {data.finance.recentTransactions.map((tx) => {
                  // Income that is not Paid yet (or was cancelled) is listed but never counted, so it is not shown as money in.
                  const pending = tx.type === "income" && tx.status !== "Paid";
                  return (
                    <li key={tx.id} className="flex items-start gap-3 border-b border-line2 py-2.5 last:border-b-0">
                      <span aria-hidden="true" className={clsx("mt-1.5 h-2 w-2 shrink-0 rounded-full", pending ? "bg-track" : tx.type === "income" ? "bg-green" : "bg-[var(--orange)]")} />
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] [overflow-wrap:anywhere]">
                          {tx.label}
                          {pending && <span className="ml-2 rounded-full bg-surface2 px-2 py-0.5 text-[11px] font-medium text-t5">{tx.status} · not counted</span>}
                        </p>
                        <p className="text-[12px] text-t6">{tx.date}</p>
                      </div>
                      <span className={clsx("shrink-0 text-[13.5px] font-semibold tabular-nums", pending ? "text-t6" : tx.type === "income" ? "text-green" : "text-foreground")}>
                        {pending ? "" : tx.type === "income" ? "+" : "−"}
                        {money(tx.amount)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </div>
    </Panel>
  );
}
