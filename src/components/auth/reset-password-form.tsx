"use client";

import { useState, type FormEvent } from "react";
import { Check, KeyRound } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthAlert, AuthDetail, AuthField, AuthInput, AuthLinkButton, AuthSubmit } from "@/components/auth/auth-ui";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth-config";

export function ResetPasswordForm({ userId, email }: { userId: string; email?: string | null }) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);

    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Password must be at least ${MIN_PASSWORD_LENGTH} characters`);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords don't match");
      return;
    }

    setLoading(true);
    const supabase = createClient();
    // Cookies are shared between tabs: never change the password of an account other than the one
    // this form was opened for.
    const { data: current } = await supabase.auth.getUser();
    if (current.user?.id !== userId) {
      setLoading(false);
      setError("This browser is now signed in to a different account. Open your reset link again.");
      return;
    }
    const { error: updateError } = await supabase.auth.updateUser({ password });

    if (updateError) {
      setLoading(false);
      setError(updateError.message);
      return;
    }

    // The recovery session is single-purpose — drop it once the password is
    // set so the user comes back through a normal sign-in, not a lingering
    // recovery grant.
    await supabase.auth.signOut();
    setLoading(false);
    setDone(true);
  }

  if (done) {
    return (
      <AuthShell
        title="Password updated"
        icon={<Check size={20} strokeWidth={2.5} />}
        tone="accent"
        description="Your password has been reset. Sign in with your new password to continue."
      >
        <AuthLinkButton href="/app/login">Sign in</AuthLinkButton>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Choose a new password" icon={<KeyRound size={20} />} description="This replaces the password you sign in with.">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        {/* Naming the account lets someone notice a reset link that is not for them. */}
        {email && <AuthDetail label="Account">{email}</AuthDetail>}
        <AuthField label="New password" htmlFor="password">
          <AuthInput
            id="password"
            type="password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            autoComplete="new-password"
            autoFocus
            aria-describedby="password-rule"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </AuthField>

        <AuthField label="Confirm new password" htmlFor="confirm-password">
          <AuthInput
            id="confirm-password"
            type="password"
            required
            minLength={MIN_PASSWORD_LENGTH}
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
          />
        </AuthField>
        <p id="password-rule" className="-mt-2 text-[12px] text-t6">
          At least {MIN_PASSWORD_LENGTH} characters.
        </p>

        {error && <AuthAlert>{error}</AuthAlert>}

        <AuthSubmit loading={loading} loadingLabel="Saving…" disabled={loading} className="mt-1">
          Reset password
        </AuthSubmit>
      </form>
    </AuthShell>
  );
}
