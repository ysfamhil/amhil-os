import type { SupabaseClient } from "@supabase/supabase-js";
import { DEFAULT_TIME_ZONE, todayISODate } from "@/lib/dates";
import { monthKeys, sumByMonth } from "@/lib/dashboard-rules";
import type { Database } from "@/types/database";

type IncomeRow = {
  amount: number;
  status: string;
};

type ExpenseRow = {
  amount: number;
};

/**
 * "Actual Revenue" = Paid income only. Expected and Invoiced are shown as
 * separate figures, never summed into revenue or net income. Cancelled
 * income is excluded from every total on this page — it never happened.
 */
export interface FinanceOverview {
  paidRevenue: number;
  invoicedIncome: number;
  expectedIncome: number;
  cancelledIncome: number;
  expenses: number;
  netIncome: number;
}

export async function getFinanceOverview(
  supabase: SupabaseClient<Database>,
  userId: string,
  range: { start: string; end: string }
): Promise<{ overview: FinanceOverview }> {
  const [incomeRes, expensesRes] = await Promise.all([
    supabase
      .from("income")
      .select("amount,status")
      .eq("user_id", userId)
      .gte("date", range.start)
      .lte("date", range.end),
    supabase
      .from("expenses")
      .select("amount")
      .eq("user_id", userId)
      .gte("date", range.start)
      .lte("date", range.end),
  ]);

  const income = (incomeRes.data ?? []) as IncomeRow[];
  const expenses = (expensesRes.data ?? []) as ExpenseRow[];

  const sumBy = (status: string) => income.filter((i) => i.status === status).reduce((t, i) => t + i.amount, 0);

  const paidRevenue = sumBy("Paid");
  const expensesTotal = expenses.reduce((t, e) => t + e.amount, 0);

  const overview: FinanceOverview = {
    paidRevenue,
    invoicedIncome: sumBy("Invoiced"),
    expectedIncome: sumBy("Expected"),
    cancelledIncome: sumBy("Cancelled"),
    expenses: expensesTotal,
    netIncome: paidRevenue - expensesTotal,
  };

  return { overview };
}

export interface MonthlyFinancePoint {
  /** "YYYY-MM". */
  key: string;
  month: string;
  revenue: number;
  expenses: number;
}

export async function getMonthlyFinanceTrend(
  supabase: SupabaseClient<Database>,
  userId: string,
  months = 6,
  timeZone = DEFAULT_TIME_ZONE
): Promise<MonthlyFinancePoint[]> {
  // Months are bucketed by the date written on each record, so the last day of a month always counts
  // (computing month ends through toISOString() dropped it whenever the server was ahead of UTC).
  const keys = monthKeys(todayISODate(timeZone), months);
  const start = `${keys[0]}-01`;

  const [incomeRes, expensesRes] = await Promise.all([
    supabase.from("income").select("amount,date,status").eq("user_id", userId).eq("status", "Paid").gte("date", start),
    supabase.from("expenses").select("amount,date").eq("user_id", userId).gte("date", start),
  ]);

  const income = (incomeRes.data ?? []) as { amount: number; date: string }[];
  const expenses = (expensesRes.data ?? []) as { amount: number; date: string }[];

  const revenue = sumByMonth(income, keys);
  const spent = sumByMonth(expenses, keys);

  return keys.map((key, i) => ({
    key,
    month: new Date(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, 1).toLocaleDateString(undefined, { month: "short", year: "2-digit" }),
    revenue: revenue[i],
    expenses: spent[i],
  }));
}

export interface FinanceLedger {
  income: import("@/types/database").Income[];
  expenses: import("@/types/database").Expense[];
  clients: Record<string, string>;
}

/**
 * Every income and expense row for the insights on the Finance pages. A personal ledger is
 * small, so the page computes comparisons, streaks and records from one read instead of many queries.
 */
export async function getFinanceLedger(supabase: SupabaseClient<Database>, userId: string): Promise<FinanceLedger> {
  const [incomeRes, expensesRes, clientsRes] = await Promise.all([
    supabase.from("income").select("*").eq("user_id", userId).order("date", { ascending: false }),
    supabase.from("expenses").select("*").eq("user_id", userId).order("date", { ascending: false }),
    supabase.from("clients").select("id,name").eq("user_id", userId),
  ]);
  return {
    income: (incomeRes.data ?? []) as FinanceLedger["income"],
    expenses: (expensesRes.data ?? []) as FinanceLedger["expenses"],
    clients: Object.fromEntries((clientsRes.data ?? []).map((c) => [c.id, c.name])),
  };
}
