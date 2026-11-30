import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import clsx from "clsx";
import { AlertCircle, ArrowLeft, Info, Loader2 } from "lucide-react";

/*
 * Form pieces for the screens in AuthShell only. They are separate from the app-wide Field/TextInput
 * (src/components/ui/field.tsx) on purpose, so restyling sign-in never changes the forms inside the app.
 */

export function AuthField({ label, htmlFor, aside, children }: { label: string; htmlFor: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="text-[13px] font-medium text-t3">
          {label}
        </label>
        {aside}
      </div>
      {children}
    </div>
  );
}

export function AuthInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={clsx(
        "h-11 w-full min-w-0 rounded-[12px] border border-line3 bg-background px-3.5 text-[14px] text-foreground outline-none transition-[border-color,box-shadow]",
        "placeholder:text-t7 hover:border-line4 focus:border-[var(--accent-ink)] focus:ring-4 focus:ring-[var(--a16)]",
        "disabled:cursor-not-allowed disabled:opacity-60",
        className
      )}
    />
  );
}

/** Lime fill with dark ink, as the app's New button; a primary action on every auth screen. */
export const authPrimary =
  "inline-flex h-11 w-full items-center justify-center gap-2 rounded-[12px] bg-accent px-4 text-[14px] font-semibold text-on-accent transition-colors hover:bg-accent-hi focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60";

/** An outlined button, as the app's secondary actions. */
export const authSecondary =
  "inline-flex h-11 w-full items-center justify-center gap-2 rounded-[12px] border border-line3 bg-surface px-4 text-[14px] font-semibold text-t2 transition-colors hover:bg-surface2 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2";

export const authTextLink = "font-semibold text-foreground underline-offset-4 hover:underline";

/** The submit button. While `loading` it shows a spinner and `loadingLabel`, and is announced as busy. */
export function AuthSubmit({
  loading,
  loadingLabel,
  children,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean; loadingLabel: string }) {
  return (
    <button type="submit" aria-busy={loading || undefined} {...props} className={clsx(authPrimary, className)}>
      {loading && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
      {loading ? loadingLabel : children}
    </button>
  );
}

export function AuthLinkButton({ href, children, variant = "primary" }: { href: string; children: ReactNode; variant?: "primary" | "secondary" }) {
  return (
    <Link href={href} className={variant === "primary" ? authPrimary : authSecondary}>
      {children}
    </Link>
  );
}

export function AuthBackLink() {
  return (
    <Link href="/app/login" className={clsx(authTextLink, "inline-flex items-center gap-1.5")}>
      <ArrowLeft size={14} aria-hidden="true" /> Back to sign in
    </Link>
  );
}

/** A message inside the card: errors are announced as alerts, notes as status. */
export function AuthAlert({ tone = "error", children }: { tone?: "error" | "info"; children: ReactNode }) {
  const Icon = tone === "error" ? AlertCircle : Info;
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={clsx(
        "flex items-start gap-2.5 rounded-[12px] border px-3.5 py-3 text-[13px] leading-snug",
        tone === "error"
          ? "border-[color-mix(in_srgb,var(--red)_28%,transparent)] bg-r13 text-foreground"
          : "border-line bg-surface2 text-t3"
      )}
    >
      <Icon size={16} className={clsx("mt-px shrink-0", tone === "error" ? "text-red" : "text-t5")} aria-hidden="true" />
      <div className="min-w-0 [overflow-wrap:anywhere]">{children}</div>
    </div>
  );
}

/** A labelled value inside the card, such as the account a reset is for. */
export function AuthDetail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-[12px] bg-surface2 px-3.5 py-2.5">
      <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-t6">{label}</p>
      <p className="mt-0.5 text-[13.5px] font-medium [overflow-wrap:anywhere]">{children}</p>
    </div>
  );
}
