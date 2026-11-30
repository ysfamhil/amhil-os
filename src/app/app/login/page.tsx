"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { safeNextPath } from "@/lib/safe-redirect";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthAlert, AuthField, AuthInput, AuthSubmit, authTextLink } from "@/components/auth/auth-ui";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(
    searchParams.get("error") === "reset_link_invalid"
      ? "That password reset link is invalid or has expired. Use \"Forgot password?\" above to request a new one."
      : searchParams.get("error") === "sign_in_required"
        ? "Please sign in with your password to continue."
        : null
  );
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    const supabase = createClient();
    const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    setLoading(false);
    if (signInError) {
      setError(signInError.message);
      return;
    }
    const next = safeNextPath(searchParams.get("next"));
    router.push(next);
    router.refresh();
  }

  return (
    <AuthShell
      title="Sign in"
      description="Welcome back. Your tasks, habits, time and money are where you left them."
      // Sign-up is open to everyone (the owner's decision); new accounts still wait for an admin's approval.
      footer={
        <>
          Don&apos;t have an account?{" "}
          <Link href="/app/signup" className={authTextLink}>
            Create one
          </Link>
        </>
      }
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

        <AuthField
          label="Password"
          htmlFor="password"
          aside={
            <Link href="/app/forgot-password" className="text-[12.5px] font-medium text-t5 hover:text-foreground">
              Forgot password?
            </Link>
          }
        >
          <AuthInput
            id="password"
            type="password"
            required
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </AuthField>

        {error && <AuthAlert>{error}</AuthAlert>}

        <AuthSubmit loading={loading} loadingLabel="Signing in…" disabled={loading} className="mt-1">
          Sign in
        </AuthSubmit>
      </form>
    </AuthShell>
  );
}
