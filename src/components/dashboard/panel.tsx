import type { ReactNode } from "react";
import Link from "next/link";
import clsx from "clsx";

/** One card of the Today screen. It grows with its content: no fixed height, no inner scrolling. */
export function Panel({
  id,
  title,
  subtitle,
  actions,
  className,
  children,
}: {
  id: string;
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={clsx("min-w-0 scroll-mt-4 rounded-[18px] border border-line bg-surface p-4 shadow-card sm:p-5", className)}>
      <header className="mb-4 flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="min-w-0">
          <h2 id={`${id}-title`} className="text-[16.5px] font-semibold tracking-[-0.01em]">
            {title}
          </h2>
          {subtitle && <p className="mt-0.5 text-[12.5px] text-t5">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-1.5">{actions}</div>}
      </header>
      {children}
    </section>
  );
}

export const outlineButton =
  "inline-flex min-h-8 items-center gap-1.5 rounded-[10px] border border-line3 bg-surface px-2.5 text-[12.5px] font-semibold text-t2 transition-colors hover:bg-surface2 hover:text-foreground";

export function PanelLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="inline-flex min-h-8 items-center rounded-[10px] px-2 text-[12.5px] font-semibold text-t5 hover:bg-surface2 hover:text-foreground">
      {children}
    </Link>
  );
}

export function money(amount: number) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(amount);
}

/** Small upright pills, filled according to a percentage. */
export function Pips({ value, count = 5 }: { value: number; count?: number }) {
  const filled = value <= 0 ? 0 : Math.max(1, Math.round((value / 100) * count));
  return (
    <span aria-hidden="true" className="flex shrink-0 items-center gap-[3px]">
      {Array.from({ length: count }, (_, i) => (
        <span key={i} className="h-4 w-[5px] rounded-full" style={{ backgroundColor: i < filled ? "var(--accent-solid)" : "var(--track)" }} />
      ))}
    </span>
  );
}
