import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import clsx from "clsx";
import landing from "@/components/landing/landing.module.css";
import { AuthHeaderNav } from "./auth-header-nav";

export type AuthTone = "neutral" | "accent" | "amber" | "red";

const TONE: Record<AuthTone, string> = {
  neutral: "bg-[var(--glass-2)] text-foreground ring-1 ring-[var(--hair)]",
  accent: "bg-accent text-on-accent",
  amber: "bg-am13 text-amber",
  red: "bg-r13 text-red",
};

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

/**
 * The frame of every screen outside the app: sign-in, sign-up, password recovery and account status.
 * It wears the landing page's look (dark page, drifting lime light, lime pill buttons, blur-in entrance), so the
 * way in feels like one place. Light and dark follow the visitor's theme, as everywhere else in the app.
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
    <div className="flex min-h-dvh flex-1 flex-col">
      <div className={clsx("os", landing.page, "flex min-h-dvh flex-1 flex-col overflow-hidden")}>
        <div aria-hidden="true" className={landing.backdrop}>
          <span className={clsx(landing.blob, landing.blobA)} />
          <span className={clsx(landing.blob, landing.blobB)} />
          <span className={clsx(landing.blob, landing.blobC)} />
        </div>

        <header className={clsx(landing.drop, "shrink-0")}>
          <div className="mx-auto flex h-14 w-full max-w-[1320px] items-center justify-between gap-4 px-4 sm:px-6 md:h-16">
            <Link href="/" className="-m-1 flex items-center gap-2.5 rounded-[12px] p-1 text-[16px] font-semibold tracking-[-0.02em] focus-visible:outline-[var(--lime-focus)]">
              {/* eslint-disable-next-line @next/next/no-img-element -- the app's own mark */}
              <img src="/apple-icon.png" alt="" width={30} height={30} className="rounded-[9px]" />
              AMHIL OS
            </Link>
            <AuthHeaderNav />
          </div>
        </header>

        <main className="flex flex-1 items-start justify-center px-4 pb-10 pt-8 sm:items-center sm:px-6 sm:pt-6">
          <div className="w-full max-w-[420px]">
            <div className="text-center">
              {icon && (
                <span
                  aria-hidden="true"
                  className={clsx(landing.reveal, "mx-auto mb-5 flex h-12 w-12 items-center justify-center rounded-[14px]", TONE[tone])}
                  style={delay(60)}
                >
                  {icon}
                </span>
              )}
              <h1 className={clsx(landing.reveal, "text-[clamp(30px,7vw,38px)] font-semibold leading-[1.08] tracking-[-0.035em]")} style={delay(120)}>
                {title}
              </h1>
              {description && (
                <p className={clsx(landing.reveal, "mx-auto mt-3 max-w-[36ch] text-pretty text-[15px] leading-relaxed text-[var(--ink-2)]")} style={delay(220)}>
                  {description}
                </p>
              )}
            </div>

            {children && (
              <div className={clsx(landing.reveal, "relative mt-7")} style={delay(320)}>
                <span aria-hidden="true" className="pointer-events-none absolute -inset-x-6 -top-8 h-40 rounded-full bg-[radial-gradient(closest-side,var(--halo),transparent)] opacity-60 blur-2xl" />
                <div className="relative rounded-[22px] border border-[var(--hair-2)] bg-[var(--glass)] p-5 shadow-[var(--card-shadow)] backdrop-blur-md sm:p-6">
                  {children}
                </div>
              </div>
            )}
            {footer && (
              <div className={clsx(landing.reveal, "mt-6 text-center text-[13.5px] text-[var(--ink-3)]")} style={delay(420)}>
                {footer}
              </div>
            )}
          </div>
        </main>

        <footer className="shrink-0 px-4 pb-6 text-center text-[12px] text-[var(--ink-3)] sm:px-6">
          AMHIL OS · Private by default · New accounts are approved by the owner.
        </footer>
      </div>
    </div>
  );
}
