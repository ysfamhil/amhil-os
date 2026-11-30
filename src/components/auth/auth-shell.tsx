import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export type AuthTone = "neutral" | "accent" | "amber" | "red";

const TONE: Record<AuthTone, string> = {
  neutral: "bg-surface3 text-foreground",
  accent: "bg-accent text-on-accent",
  amber: "bg-am13 text-amber",
  red: "bg-r13 text-red",
};

/**
 * The frame of every screen outside the app: sign-in, sign-up, password recovery and account status.
 * It opts into the app's design scope (`.os`), so the form side uses exactly the dashboard's colours,
 * hairlines and focus ring in both themes. From 1024px it is split: the form on the left, the brand
 * panel on the right. Narrower, the form comes first and the panel follows as a card.
 */
export function AuthShell({
  title,
  description,
  icon,
  tone = "neutral",
  footer,
  children,
}: {
  title: string;
  description?: ReactNode;
  /** A status icon above the title, for recovery and account screens. */
  icon?: ReactNode;
  tone?: AuthTone;
  /** A line under the card, such as "Back to sign in". */
  footer?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="os flex min-h-dvh flex-1 flex-col bg-[var(--frame)] lg:p-3">
      <div className="flex flex-1 flex-col bg-background lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:rounded-[22px] lg:border lg:border-line">
        <div className="flex flex-col">
          <header className="flex items-center justify-between gap-3 px-4 py-4 sm:px-8 sm:py-5 lg:px-12 lg:pt-7">
            <Link href="/" className="flex items-center gap-2.5 rounded-[12px] text-[15px] font-semibold tracking-[-0.01em]">
              {/* eslint-disable-next-line @next/next/no-img-element -- the app's own mark, as on the rail */}
              <img src="/apple-icon.png" alt="" width={32} height={32} className="rounded-[10px]" />
              AMHIL OS
            </Link>
            <ThemeToggle />
          </header>

          <main className="flex flex-1 items-start justify-center px-4 pb-10 pt-6 sm:px-6 sm:pt-10 lg:items-center lg:px-12 lg:pt-0">
            <div className="w-full max-w-[408px]">
              {icon && (
                <span aria-hidden="true" className={clsx("mb-5 flex h-11 w-11 items-center justify-center rounded-[13px]", TONE[tone])}>
                  {icon}
                </span>
              )}
              <h1 className="text-[23px] font-bold leading-tight tracking-[-0.025em]">{title}</h1>
              {description && <p className="mt-2 text-[14px] leading-relaxed text-t5">{description}</p>}
              {children && <div className="mt-7 rounded-[18px] border border-line bg-surface p-5 shadow-card sm:p-6">{children}</div>}
              {footer && <div className="mt-5 text-[13.5px] text-t5">{footer}</div>}
            </div>
          </main>

          <footer className="hidden px-12 pb-7 text-[12px] text-t6 lg:block">AMHIL OS · New accounts are approved by the owner.</footer>
        </div>

        <div className="px-3 pb-4 sm:px-6 sm:pb-6 lg:p-3 lg:pl-0">
          <BrandPanel />
        </div>
      </div>
    </div>
  );
}

const BRAND_POINTS = [
  { title: "Priorities first", detail: "Overdue, due today, next" },
  { title: "Habits that stick", detail: "Streaks you can trust" },
  { title: "Time you can see", detail: "Seven days at a glance" },
  { title: "Money in plain numbers", detail: "Paid in, spent, saved" },
];

/** Fine film grain over the panel's light, so the gradients never look flat or banded. */
const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 1 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")";

/**
 * The product side. It is ink in both themes on purpose (the dark app surfaces, lit by the lime accent in
 * one corner and a trace of the app's orange in the other), so light mode gets its contrast from it.
 */
const PANEL_STYLE: CSSProperties = {
  background:
    "radial-gradient(70% 60% at 100% 0%, color-mix(in srgb, var(--accent) 16%, transparent), transparent 62%)," +
    "radial-gradient(60% 50% at 0% 100%, rgba(255, 171, 74, 0.06), transparent 60%)," +
    "linear-gradient(160deg, #17181b, #0b0c0d)",
  boxShadow: "inset 0 0 0 1px rgba(255, 255, 255, 0.06)",
};

function BrandPanel() {
  return (
    <aside
      aria-label="About AMHIL OS"
      style={PANEL_STYLE}
      className="relative isolate flex h-full flex-col justify-between gap-6 overflow-hidden rounded-[18px] px-[22px] py-[26px] text-[#f1f2ea] sm:px-10 sm:py-10 lg:rounded-[20px] lg:px-12 lg:py-11"
    >
      <span aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 opacity-[0.07] mix-blend-screen" style={{ backgroundImage: GRAIN, backgroundSize: "160px" }} />

      <span className="inline-flex items-center gap-2 self-start rounded-full border border-white/12 px-3 py-1.5 text-[12px] text-[#c9ccc2]">
        <span aria-hidden="true" className="h-[7px] w-[7px] rounded-full bg-accent shadow-[0_0_0_3px_color-mix(in_srgb,var(--accent)_15%,transparent)]" />
        Private workspace
      </span>

      <div>
        <p className="max-w-[520px] text-[26px] font-bold leading-[1.06] tracking-[-0.035em] sm:text-[34px] lg:text-[42px]">
          Everything that matters today. <span className="text-[var(--accent)]">Nothing that doesn&apos;t.</span>
        </p>
        <ol className="mt-6 max-w-[520px] border-t border-white/9 lg:mt-9">
          {BRAND_POINTS.map((point, i) => (
            <li key={point.title} className="grid grid-cols-[36px_1fr] items-center gap-2 border-b border-white/9 py-3 sm:grid-cols-[44px_1fr_auto] lg:py-[15px]">
              <span className="font-mono text-[12px] text-[var(--accent)]">{String(i + 1).padStart(2, "0")}</span>
              <span className="text-[15px] font-semibold">{point.title}</span>
              <span className="hidden text-[12.5px] text-[#8f9289] sm:block">{point.detail}</span>
            </li>
          ))}
        </ol>
      </div>

      <p className="text-[12px] text-[#83867d]">Built for one person&apos;s day, not a team&apos;s dashboard.</p>
    </aside>
  );
}
