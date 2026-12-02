import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";
import Link from "next/link";
import clsx from "clsx";
import { AlertCircle, ArrowLeft, Info, Loader2 } from "lucide-react";
import landing from "@/components/landing/landing.module.css";
import { PasswordInput } from "./password-input";

/*
 * Form pieces for the screens in AuthShell only, in the landing page's style: dark glass fields, lime pill
 * buttons. They are separate from the app-wide Field/TextInput (src/components/ui/field.tsx) on purpose, so
 * restyling sign-in never changes the forms inside the app.
 */

export function AuthField({ label, htmlFor, aside, children }: { label: string; htmlFor: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={htmlFor} className="text-[13px] font-medium text-[var(--ink-2)]">
          {label}
        </label>
        {aside}
      </div>
      {children}
    </div>
  );
}

export function AuthInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  // Password fields get an eye button to show what was typed (a small client component).
  const Field = props.type === "password" ? PasswordInput : "input";
  return (
    <Field
      {...props}
      className={clsx(
        "h-12 w-full min-w-0 rounded-[14px] border border-[var(--hair-2)] bg-[var(--field)] px-4 text-[14.5px] text-foreground caret-[var(--lime-focus)] outline-none transition-[border-color,box-shadow,background-color]",
        "placeholder:text-t7 hover:border-[var(--hair-3)] focus:border-[var(--lime-focus)] focus:ring-4 focus:ring-[var(--lime-ring)]",
        // Browsers paint saved logins light blue; keep the field dark and the text readable.
        "autofill:shadow-[inset_0_0_0_1000px_var(--surface)] autofill:[-webkit-text-fill-color:var(--foreground)]",
        "disabled:cursor-not-allowed disabled:opacity-60",
        className
      )}
    />
  );
}

/** The landing page's lime pill, with its passing sheen; the primary action on every auth screen. */
export const authPrimary = clsx(
  landing.sheen,
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[var(--lime)] px-5 text-[15px] font-semibold text-[var(--on-lime)] shadow-[0_8px_30px_-10px_rgba(225,252,102,0.55)] transition-[background-color,transform,box-shadow] hover:-translate-y-0.5 hover:bg-[var(--lime-hi)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lime-focus)] disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-60"
);

/** The landing page's outlined pill. */
export const authSecondary =
  "inline-flex h-12 w-full items-center justify-center gap-2 rounded-full border border-[var(--hair-2)] bg-[var(--glass)] px-5 text-[15px] font-semibold text-foreground transition-[background-color,border-color,transform] hover:-translate-y-0.5 hover:border-[var(--hair-3)] hover:bg-[var(--glass-2)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--lime-focus)]";

export const authTextLink = "font-semibold text-foreground underline-offset-4 hover:text-[var(--lime-line)] hover:underline";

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
      {loading && <Loader2 size={16} className="relative z-10 animate-spin" aria-hidden="true" />}
      <span className="relative z-10 inline-flex items-center gap-2">{loading ? loadingLabel : children}</span>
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
        "flex items-start gap-2.5 rounded-[14px] border px-3.5 py-3 text-[13px] leading-snug",
        tone === "error"
          ? "border-[color-mix(in_srgb,var(--red)_32%,transparent)] bg-r13 text-foreground"
          : "border-[var(--hair-2)] bg-[var(--glass)] text-[var(--ink-2)]"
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
    <div className="rounded-[14px] border border-[var(--hair-2)] bg-[var(--glass)] px-3.5 py-2.5">
      <p className="text-[11.5px] font-medium uppercase tracking-[0.06em] text-t6">{label}</p>
      <p className="mt-0.5 text-[13.5px] font-medium [overflow-wrap:anywhere]">{children}</p>
    </div>
  );
}
