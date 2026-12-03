import Link from "next/link";
import clsx from "clsx";

const TABS: { key: string; label: string }[] = [
  { key: "overview", label: "Overview" },
  { key: "income", label: "Income" },
  { key: "expenses", label: "Expenses" },
  { key: "funds", label: "Funds" },
];

/** Section switcher for phones and tablets; on desktop the Money menu on the left does this job. */
export function FinanceTabBar({ active }: { active: string }) {
  return (
    <nav aria-label="Finance sections" className="-mx-1 flex gap-1 overflow-x-auto px-1 lg:hidden">
      {TABS.map((tab) => (
        <Link
          key={tab.key}
          href={`/app/finance?tab=${tab.key}`}
          aria-current={active === tab.key ? "page" : undefined}
          className={clsx(
            "shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors",
            active === tab.key ? "border-transparent bg-foreground text-background" : "border-line3 text-t4 hover:bg-surface2 hover:text-foreground"
          )}
        >
          {tab.label}
        </Link>
      ))}
    </nav>
  );
}
