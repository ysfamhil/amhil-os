import Link from "next/link";
import clsx from "clsx";
import { ArrowRight, PiggyBank, TrendingDown, TrendingUp } from "lucide-react";
import { Panel, PanelLink } from "@/components/dashboard/panel";
import { AdminRow, ShareBar, fillPanel } from "@/components/admin/admin-ui";
import {
  UNTAGGED, addDays as addDaysISO, change, comparisonRanges, earnedBy, earnedIn, forecast, monthOf, monthProgress, monthRecap, monthlySeries,
  regularCosts, savingsRate, spendByTag, spentIn, typicalMonthlySpend, unpaid, addMonths, type ExpenseLite, type IncomeLite, type Range,
} from "@/lib/finance-insights";
import type { FundWithHistory } from "@/lib/queries/emergency-fund";
import { dayLabel, money, percent, SOURCE_COLOR, tagColor } from "./finance-format";
import { BarRow, CashFlowChart, Delta, Ring, Tile, compact } from "./finance-visuals";
import { MoneyUp } from "./money-up";
import { UnpaidList } from "./unpaid-list";
import { RecapCard } from "./recap-card";

export function OverviewView({
  income,
  expenses,
  clients,
  funds,
  range,
  rangeLabel,
  today,
}: {
  income: IncomeLite[];
  expenses: ExpenseLite[];
  clients: Record<string, string>;
  funds: FundWithHistory[];
  range: Range;
  rangeLabel: string;
  today: string;
}) {
  const thisMonth = monthOf(today);
  const { current, previous } = comparisonRanges(range, today);
  const earned = earnedIn(income, current);
  const spent = spentIn(expenses, current);
  const net = earned - spent;
  const prevEarned = earnedIn(income, previous);
  const prevSpent = spentIn(expenses, previous);
  const rate = savingsRate(earned, spent);
  const prevRate = savingsRate(prevEarned, prevSpent);

  const series12 = monthlySeries(income, expenses, thisMonth, 12);
  const last6 = series12.slice(-6);
  const typical = typicalMonthlySpend(expenses, thisMonth);
  const { day } = monthProgress(today);

  const tags = spendByTag(expenses, current);
  const tagTotal = tags.reduce((t, x) => t + x.total, 0);
  const byClient = earnedBy(income, current, (i) => (i.client_id && clients[i.client_id]) || i.source || "No source");
  const yearRange = { start: `${addMonths(thisMonth, -11)}-01`, end: today };
  const byClientYear = earnedBy(income, yearRange, (i) => (i.client_id && clients[i.client_id]) || i.source || "No source");
  const earnedYear = byClientYear.reduce((t, c) => t + c.total, 0);
  const regular = regularCosts(expenses, today);
  const usualByTag = spendByTag(expenses, { start: `${addMonths(thisMonth, -3)}-01`, end: addDaysISO(`${thisMonth}-01`, -1) }).slice(0, 4);
  const biggest = expenses.filter((e) => e.date >= current.start && e.date <= current.end).sort((a, b) => b.amount - a.amount).slice(0, 5);
  const recent = [...income.filter((i) => i.status !== "Cancelled").map((i) => ({ kind: "income" as const, ...i })), ...expenses.map((e) => ({ kind: "expense" as const, ...e }))]
    .filter((x) => x.date <= today)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);


  const waiting = unpaid(income, today).map((i) => ({ ...i, label: i.description || (i.client_id && clients[i.client_id]) || i.source || "Income" }));
  const fc = forecast(income, typical, today);
  const recap = day <= 7 ? monthRecap(income, expenses, addMonths(thisMonth, -1)) : null;
  const saved = funds.reduce((t, f) => t + f.balance, 0);
  const target = funds.reduce((t, f) => t + f.targetAmount, 0);

  const compareLabel = range.start.endsWith("-01") && range.end >= today ? "vs same days last period" : "vs previous period";

  return (
    <>
      {recap && <RecapCard recap={recap} />}

      <div className="grid grid-cols-2 gap-3 @3xl:gap-4 @4xl:grid-cols-4">
        <Tile index={1} label="Earned" color="var(--green)" spark={last6.map((m) => m.earned)} note={<Delta ratio={change(earned, prevEarned)} label={compareLabel} />}>
          <MoneyUp value={earned} />
        </Tile>
        <Tile index={2} label="Spent" color="var(--red)" spark={last6.map((m) => m.spent)} note={<Delta ratio={change(spent, prevSpent)} goodWhenUp={false} label={compareLabel} />}>
          <MoneyUp value={spent} />
        </Tile>
        <Tile index={3} label="Net" color="var(--accent-solid)" spark={last6.map((m) => m.net)} note={<Delta ratio={change(net, prevEarned - prevSpent)} label={compareLabel} />}>
          <span className={net < 0 ? "text-red" : undefined}>
            <MoneyUp value={net} sign />
          </span>
        </Tile>
        <Tile index={4} label="Savings rate" color="var(--domain-savings)" spark={last6.map((m) => (m.earned > 0 ? Math.max(-1, m.net / m.earned) : 0))} note={rate !== null && prevRate !== null ? <Delta ratio={rate - prevRate} label="points" /> : <span className="text-[12px] text-t6">Share of earnings kept</span>}>
          {rate === null ? <span className="text-t7">—</span> : percent(rate)}
        </Tile>
      </div>

      <AdminRow columns="@4xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Panel id="cash-flow" title="Cash flow" subtitle="Earned vs spent, last 12 months. Tap or hover a month for details." className={fillPanel}>
          <div className="mb-3 flex gap-4 text-[12px] text-t5">
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-[3px] bg-green" /> Earned</span>
            <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-[3px] bg-red" /> Spent</span>
            <span className="ml-auto">Net under each month</span>
          </div>
          <CashFlowChart data={series12} current={thisMonth} />
        </Panel>
        <Panel id="recent" title="Recent activity" actions={<PanelLink href="/app/finance?tab=expenses">Lists</PanelLink>} className={fillPanel}>
          {recent.length === 0 ? (
            <p className="text-[13px] text-t5">Nothing logged yet.</p>
          ) : (
            <ul className="flex flex-col">
              {recent.map((x) => (
                <li key={x.id} className="flex items-center gap-3 border-b border-line2 py-2 last:border-b-0">
                  <span className={clsx("flex h-7 w-7 shrink-0 items-center justify-center rounded-full", x.kind === "income" ? "bg-[var(--g12)] text-green" : "bg-r13 text-red")}>
                    {x.kind === "income" ? <TrendingUp size={14} aria-hidden="true" /> : <TrendingDown size={14} aria-hidden="true" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium">
                      {x.description || (x.kind === "income" ? (x.client_id && clients[x.client_id]) || x.source || "Income" : x.category || "Expense")}
                    </span>
                    <span className="block text-[11.5px] text-t6">
                      {dayLabel(x.date)}
                      {x.kind === "income" && x.status !== "Paid" ? ` · ${x.status}` : ""}
                    </span>
                  </span>
                  <span className={clsx("shrink-0 text-[13.5px] font-semibold tabular-nums", x.kind === "income" ? "text-green" : "text-foreground")}>
                    {x.kind === "income" ? "+" : "−"}
                    {money(x.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </AdminRow>

      <AdminRow columns="@4xl:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Panel id="by-tag" title="Where the money went" subtitle={`${rangeLabel} · tap a tag to see its entries`} className={fillPanel}>
          {tags.length === 0 ? (
            <p className="text-[13px] text-t5">No spending in this period.</p>
          ) : (
            <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-start">
              <Ring parts={tags.map((t) => ({ key: t.tag, value: t.total, color: tagColor(t.tag) }))} label={`Spending by tag: ${tags.map((t) => `${t.tag} ${money(t.total)} MAD`).join(", ")}`}>
                <span className="text-[11.5px] text-t5">Spent</span>
                <span className="text-[21px] font-semibold tracking-[-0.03em] tabular-nums">{compact(tagTotal)}</span>
                <span className="text-[11px] text-t6">MAD</span>
              </Ring>
              <div className="w-full min-w-0 flex-1">
                {tags.slice(0, 6).map((t, i) => (
                  <BarRow
                    key={t.tag}
                    index={i}
                    label={t.tag}
                    value={t.total}
                    max={tags[0].total}
                    color={tagColor(t.tag)}
                    note={`${percent(t.total / tagTotal)} · ${t.count} entr${t.count === 1 ? "y" : "ies"}`}
                    href={t.tag === UNTAGGED ? "/app/finance?tab=expenses" : `/app/finance?tab=expenses&category=${encodeURIComponent(t.tag)}`}
                  />
                ))}
                {tags.some((t) => t.tag === "Other" && t.total / tagTotal > 0.5) && (
                  <p className="mt-2 text-[12px] text-amber">Most spending is tagged “Other”. Quick add now guesses tags, so new entries sort themselves.</p>
                )}
              </div>
            </div>
          )}
          {usualByTag.length > 0 && (
            <div className="mt-auto border-t border-line2 pt-3">
              <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-t6">A usual month, by tag</p>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-1.5 @3xl:grid-cols-4 @4xl:grid-cols-2 @6xl:grid-cols-4">
                {usualByTag.map((t) => {
                  const now = tags.find((x) => x.tag === t.tag)?.total ?? 0;
                  const usual = t.total / 3;
                  return (
                    <li key={t.tag} className="min-w-0 text-[12px]">
                      <span className="flex items-center gap-1.5 text-t4">
                        <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: tagColor(t.tag) }} />
                        <span className="truncate">{t.tag}</span>
                      </span>
                      <span className="font-semibold tabular-nums">~{money(usual)}</span>
                      <span className={clsx("ml-1 tabular-nums", now > usual ? "text-red" : "text-t6")}>· {money(now)} now</span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </Panel>
        <Panel id="incoming" title="Money on the way" subtitle="Invoiced and expected income" actions={<PanelLink href="/app/finance?tab=income&status=open">All</PanelLink>} className={fillPanel}>
          <div className="mb-3 grid grid-cols-2 gap-2">
            <div className="rounded-[12px] border border-line bg-surface2 px-3 py-2">
              <p className="text-[11.5px] text-t5">Next 30 days in</p>
              <p className="text-[17px] font-semibold tabular-nums text-green">+{money(fc.incoming)}</p>
              <p className="text-[11px] text-t6">{fc.incomingCount} payment{fc.incomingCount === 1 ? "" : "s"}</p>
            </div>
            <div className="rounded-[12px] border border-line bg-surface2 px-3 py-2">
              <p className="text-[11.5px] text-t5">Likely going out</p>
              <p className="text-[17px] font-semibold tabular-nums text-red">{fc.outgoing === null ? "—" : `−${money(fc.outgoing)}`}</p>
              <p className="text-[11px] text-t6">{fc.net === null ? "Needs a month of history" : `${fc.net >= 0 ? "+" : "−"}${money(Math.abs(fc.net))} forecast`}</p>
            </div>
          </div>
          <UnpaidList rows={waiting} />
        </Panel>
      </AdminRow>

      <AdminRow columns="@4xl:grid-cols-3">
        <Panel id="by-client" title="Who pays you" subtitle={`Paid income · ${rangeLabel}`} className={fillPanel}>
          {byClient.length === 0 ? (
            <p className="text-[13px] text-t5">No paid income in this period.</p>
          ) : (
            byClient.slice(0, 3).map((c, i) => (
              <BarRow key={c.key} index={i} label={c.key} value={c.total} max={byClient[0].total} color={SOURCE_COLOR[i % SOURCE_COLOR.length]} note={`${c.count} payment${c.count === 1 ? "" : "s"} · ${percent(c.total / earned)}`} />
            ))
          )}
          {byClientYear.length > 0 && (
            <div className="mt-auto border-t border-line2 pt-3">
              <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-t6">Last 12 months</p>
              <ShareBar parts={byClientYear.slice(0, 5).map((c, i) => ({ key: c.key, value: c.total, color: SOURCE_COLOR[i % SOURCE_COLOR.length] }))} label={`Income mix: ${byClientYear.map((c) => `${c.key} ${percent(c.total / earnedYear)}`).join(", ")}`} />
              <ul className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[12px]">
                {byClientYear.slice(0, 4).map((c, i) => (
                  <li key={c.key} className="flex min-w-0 items-center gap-1.5 text-t4">
                    <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: SOURCE_COLOR[i % SOURCE_COLOR.length] }} />
                    <span className="truncate">{c.key}</span>
                    <span className="ml-auto shrink-0 font-semibold tabular-nums text-t3">{percent(c.total / earnedYear)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
        <Panel id="biggest" title="Biggest expenses" subtitle={rangeLabel} className={fillPanel}>
          {biggest.length === 0 ? (
            <p className="text-[13px] text-t5">No expenses in this period.</p>
          ) : (
            <ol className="flex flex-col">
              {biggest.map((e, i) => (
                <li key={e.id} className="flex items-center gap-3 border-b border-line2 py-2 last:border-b-0">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface3 text-[11px] font-semibold text-t4">{i + 1}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13.5px] font-medium">{e.description || e.category || "Expense"}</span>
                    <span className="flex items-center gap-1.5 text-[11.5px] text-t6">
                      <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: tagColor(e.category) }} />
                      {e.category || UNTAGGED} · {dayLabel(e.date)}
                    </span>
                  </span>
                  <span className="shrink-0 text-[13.5px] font-semibold tabular-nums">{money(e.amount)}</span>
                </li>
              ))}
            </ol>
          )}
          {regular.length > 0 && (
            <div className="mt-auto border-t border-line2 pt-3">
              <p className="mb-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-t6">Regular costs spotted</p>
              <ul className="flex flex-col gap-1">
                {regular.slice(0, 3).map((r) => (
                  <li key={r.description} className="flex items-center gap-2 text-[12.5px]">
                    <span aria-hidden="true" className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: tagColor(r.tag) }} />
                    <span className="min-w-0 flex-1 truncate text-t3">{r.description}</span>
                    <span className="shrink-0 text-t6">{r.months} of 4 months</span>
                    <span className="w-14 shrink-0 text-right font-semibold tabular-nums">~{money(r.average)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Panel>
        <Panel id="funds" title="Savings" subtitle={funds.length ? `${funds.length} fund${funds.length === 1 ? "" : "s"}` : "No funds yet"} actions={<PanelLink href="/app/finance?tab=funds">Funds</PanelLink>} className={fillPanel}>
          {funds.length === 0 ? (
            <Link href="/app/finance?tab=funds" className="flex flex-1 flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-line3 p-6 text-center text-[13px] text-t5 hover:bg-surface2">
              <PiggyBank size={22} aria-hidden="true" /> Create a fund for a goal and watch it fill up.
            </Link>
          ) : (
            <div className="flex flex-col items-center gap-4">
              <Ring size={132} stroke={13} parts={[{ key: "saved", value: Math.min(saved, target), color: "var(--domain-savings)" }, { key: "left", value: Math.max(0, target - saved), color: "transparent" }]} label={`Saved ${money(saved)} of ${money(target)} MAD`}>
                <span className="text-[20px] font-semibold tabular-nums">{target > 0 ? percent(Math.min(1, saved / target)) : "—"}</span>
                <span className="text-[11px] text-t6">of goals</span>
              </Ring>
              <div className="w-full min-w-0">
                <p className="text-center text-[22px] font-semibold tracking-[-0.03em] tabular-nums">
                  <MoneyUp value={saved} /> <span className="text-[13px] font-medium text-t5">/ {money(target)} MAD</span>
                </p>
                {funds.slice(0, 3).map((f, i) => (
                  <BarRow key={f.id} index={i} label={f.name} value={f.balance} max={Math.max(f.targetAmount, f.balance)} color="var(--domain-savings)" href={`/app/finance/funds/${f.id}`} note={`${f.targetAmount > 0 ? percent(Math.min(1, f.balance / f.targetAmount)) : "—"} of ${money(f.targetAmount)}`} />
                ))}
              </div>
            </div>
          )}
          <Link href="/app/finance?tab=funds" className="mt-auto inline-flex items-center gap-1 pt-3 text-[12.5px] font-semibold text-t3 hover:text-foreground">
            Add to a fund <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </Panel>
      </AdminRow>
    </>
  );
}
