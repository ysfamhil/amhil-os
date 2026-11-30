"use client";

import { useState, type FormEvent } from "react";
import { KeyRound, MailCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthAlert, AuthBackLink, AuthField, AuthInput, AuthSubmit } from "@/components/auth/auth-ui";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    const supabase = createClient();
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/app/auth/callback?next=/app/reset-password`,
    });
    setLoading(false);

    // Supabase never reports "no account with that email" for this call —
    // intentionally, to avoid confirming or denying an email is registered.
    // Show the same success state on any non-throwing response so the app
    // doesn't accidentally reintroduce that leak on its own.
    if (resetError) {
      setError(resetError.message);
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <AuthShell
        title="Check your email"
        icon={<MailCheck size={20} />}
        tone="accent"
        description={
          <>
            If an account exists for <span className="font-semibold text-foreground [overflow-wrap:anywhere]">{email}</span>, we&apos;ve sent a
            link to reset your password.
          </>
        }
        footer={<AuthBackLink />}
      >
        <p className="text-[13.5px] leading-relaxed text-t3">
          The link expires soon and works once, so use it shortly after it arrives. If it doesn&apos;t show up, check your spam folder.
        </p>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Reset your password"
      icon={<KeyRound size={20} />}
      description="Enter the email you sign in with and we'll send you a link to choose a new password."
      footer={<AuthBackLink />}
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AuthField label="Email" htmlFor="email">
          <AuthInput
            id="email"
            type="email"
            required
            autoComplete="email"
            autoFocus
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </AuthField>

        {error && <AuthAlert>{error}</AuthAlert>}

        <AuthSubmit loading={loading} loadingLabel="Sending…" disabled={loading} className="mt-1">
          Send reset link
        </AuthSubmit>
      </form>
    </AuthShell>
  );
}
