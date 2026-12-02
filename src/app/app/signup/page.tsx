"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { AuthShell } from "@/components/auth/auth-shell";
import { MailCheck } from "lucide-react";
import { AuthAlert, AuthField, AuthInput, AuthLinkButton, AuthSubmit, authTextLink } from "@/components/auth/auth-ui";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth-config";

export default function SignupPage() {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitted, setSubmitted] = useState(false);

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
    // full_name only ever reaches profiles via handle_new_user() reading
    // raw_user_meta_data — that trigger decides role/status on its own from
    // the email alone, so nothing here can influence access level.
    const { error: signUpError } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName.trim() || null },
        // Without this the confirmation link would use the Site URL, which is the landing page.
        emailRedirectTo: `${window.location.origin}/app/auth/callback`,
      },
    });
    setLoading(false);
    if (signUpError) {
      setError(signUpError.message);
      return;
    }
    setSubmitted(true);
  }

  if (submitted) {
    return (
      <AuthShell
        title="Check your email"
        icon={<MailCheck size={20} />}
        tone="accent"
        description={
          <>
            We sent a confirmation link to <span className="font-semibold text-foreground [overflow-wrap:anywhere]">{email}</span>.
          </>
        }
      >
        <ol className="flex flex-col gap-3 text-[13.5px] text-t3">
          {["Open the link in that email to confirm your address.", "Sign in with the password you just chose.", "An admin will still need to approve your account before you can get in."].map((step, i) => (
            <li key={step} className="flex items-start gap-3">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface3 text-[12px] font-semibold text-t2">{i + 1}</span>
              <span className="pt-0.5">{step}</span>
            </li>
          ))}
        </ol>
        <div className="mt-5">
          <AuthLinkButton href="/app/login">Back to sign in</AuthLinkButton>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Create your account"
      description="Set up your private workspace. New accounts are reviewed before they can sign in."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/app/login" className={authTextLink}>
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <AuthField label="Full name" htmlFor="full-name">
          <AuthInput
            id="full-name"
            type="text"
            required
            autoComplete="name"
            placeholder="Your full name"
            autoFocus
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
        </AuthField>

        <AuthField label="Email" htmlFor="email">
          <AuthInput
            id="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </AuthField>

        <div className="grid gap-4 sm:grid-cols-2 sm:gap-3">
          <AuthField label="Password" htmlFor="password">
            <AuthInput
              id="password"
              type="password"
              required
              minLength={MIN_PASSWORD_LENGTH}
              autoComplete="new-password"
              aria-describedby="password-rule"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </AuthField>

          <AuthField label="Confirm password" htmlFor="confirm-password">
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
        </div>
        <p id="password-rule" className="-mt-2 text-[12px] text-t6">
          At least {MIN_PASSWORD_LENGTH} characters.
        </p>

        {error && <AuthAlert>{error}</AuthAlert>}

        <AuthSubmit loading={loading} loadingLabel="Creating account…" disabled={loading} className="mt-1">
          Create account
        </AuthSubmit>
      </form>
    </AuthShell>
  );
}
