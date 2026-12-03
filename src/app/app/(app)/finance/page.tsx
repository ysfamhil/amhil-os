import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { PiggyBank, ReceiptText, TrendingUp, Wallet, type LucideIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getFinanceLedger } from "@/lib/queries/finance";
import { getFundsWithHistory } from "@/lib/queries/emergency-fund";
import { resolveDateRange, isDateRangePreset, type DateRangePreset } from "@/lib/date-ranges";
import { todayISODate } from "@/lib/dates";
import { AdminBody, AdminHeader, AdminPage } from "@/components/admin/admin-ui";
import { FinanceTabBar } from "@/components/finance/finance-tab-bar";
import { DateRangePicker } from "@/components/finance/date-range-picker";
import { OverviewView } from "@/components/finance/overview-view";
import { IncomeBoard } from "@/components/finance/income-board";
import { ExpenseBoard } from "@/components/finance/expense-board";
import { FundsBoard } from "@/components/finance/funds-board";
import { QuickAdd } from "@/components/finance/quick-add";

const SECTIONS: Record<string, { title: string; description: string; icon: LucideIcon }> = {
  overview: { title: "Finance", description: "Where you stand, where it went and what's coming.", icon: Wallet },
  income: { title: "Income", description: "Every payment, from expected to paid.", icon: TrendingUp },
  expenses: { title: "Expenses", description: "What you spent, by month and tag.", icon: ReceiptText },
  funds: { title: "Funds", description: "Savings goals and how fast they fill.", icon: PiggyBank },
};

export default async function FinancePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/app/login");

  const sp = await searchParams;
  const tab = typeof sp.tab === "string" && sp.tab in SECTIONS ? sp.tab : "overview";
  const section = SECTIONS[tab];
  const today = todayISODate();

  const range: DateRangePreset = typeof sp.range === "string" && isDateRangePreset(sp.range) ? sp.range : "this_month";
  const custom = typeof sp.start === "string" && typeof sp.end === "string" ? { start: sp.start, end: sp.end } : undefined;
  const resolvedRange = resolveDateRange(range, custom);

  const [ledger, funds] = await Promise.all([
    tab === "funds" ? null : getFinanceLedger(supabase, user.id),
    tab === "funds" || tab === "overview" ? getFundsWithHistory(supabase, user.id) : null,
  ]);
  const history = ledger?.expenses.slice(0, 400) ?? [];

  let body: ReactNode = null;
  if (tab === "income" && ledger) {
    body = <IncomeBoard entries={ledger.income} clients={ledger.clients} today={today} />;
  } else if (tab === "expenses" && ledger) {
    body = <ExpenseBoard entries={ledger.expenses} today={today} />;
  } else if (tab === "funds" && funds) {
    body = <FundsBoard funds={funds} today={today} />;
  } else if (ledger && funds) {
    body = (
      <OverviewView
        income={ledger.income}
        expenses={ledger.expenses}
        clients={ledger.clients}
        funds={funds}
        range={resolvedRange}
        rangeLabel={resolvedRange.label}
        today={today}
      />
    );
  }

  return (
    <AdminPage>
      <AdminHeader
        icon={section.icon}
        title={section.title}
        description={section.description}
        actions={
          <>
            {tab === "overview" && <DateRangePicker current={range} />}
            {tab !== "funds" && <QuickAdd history={history} today={today} />}
          </>
        }
      />
      <AdminBody>
        <FinanceTabBar active={tab} />
        {body}
      </AdminBody>
    </AdminPage>
  );
}
