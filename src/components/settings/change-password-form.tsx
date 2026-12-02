"use client";

import { useState, type FormEvent } from "react";
import { Check, Loader2 } from "lucide-react";
import { PasswordInput } from "@/components/auth/password-input";
import { changePassword } from "@/lib/actions/password";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth-config";
import { primaryButton, settingsInput, settingsLabel } from "./settings-ui";

/** Change password: the current one is verified on the server before the new one is saved. */
export function ChangePasswordForm() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [pending, setPending] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<{ field?: "current" | "next" | "confirm"; message: string } | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setDone(false);
    setError(null);
    if (next !== confirm) {
      setError({ field: "confirm", message: "The new passwords don't match." });
      return;
    }
    setPending(true);
    try {
      const result = await changePassword({ current, next });
      if (!result.ok) {
        setError({ field: result.field, message: result.message });
        return;
      }
      setDone(true);
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (err) {
      setError({ message: err instanceof Error ? err.message : "Could not change the password." });
    } finally {
      setPending(false);
    }
  }

  const fieldError = (field: "current" | "next" | "confirm") =>
    error?.field === field ? <p className="text-[12px] text-red">{error.message}</p> : null;

  return (
    <form onSubmit={handleSubmit} className="flex flex-1 flex-col gap-3.5" noValidate>
      <div className="flex flex-col gap-1.5">
        <label htmlFor="current-password" className={settingsLabel}>Current password</label>
        <PasswordInput id="current-password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)} className={settingsInput} aria-invalid={error?.field === "current" || undefined} />
        {fieldError("current")}
      </div>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="new-password" className={settingsLabel}>New password</label>
          <PasswordInput id="new-password" autoComplete="new-password" required minLength={MIN_PASSWORD_LENGTH} value={next} onChange={(e) => setNext(e.target.value)} className={settingsInput} aria-invalid={error?.field === "next" || undefined} />
          {fieldError("next")}
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="confirm-password" className={settingsLabel}>Confirm new password</label>
          <PasswordInput id="confirm-password" autoComplete="new-password" required value={confirm} onChange={(e) => setConfirm(e.target.value)} className={settingsInput} aria-invalid={error?.field === "confirm" || undefined} />
          {fieldError("confirm")}
        </div>
      </div>
      <p className="text-[12px] text-t6">At least {MIN_PASSWORD_LENGTH} characters. You stay signed in here; other devices keep their sessions until you sign them out below.</p>

      <div className="mt-auto flex flex-wrap items-center gap-3 pt-1">
        <button type="submit" disabled={pending || !current || !next || !confirm} className={primaryButton}>
          {pending && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
          {pending ? "Checking…" : "Change password"}
        </button>
        {error && !error.field && <p role="alert" className="text-[13px] text-red">{error.message}</p>}
        {done && (
          <p role="status" className="flex items-center gap-1.5 text-[13px] text-green">
            <Check size={15} aria-hidden="true" /> Password changed
          </p>
        )}
      </div>
    </form>
  );
}
