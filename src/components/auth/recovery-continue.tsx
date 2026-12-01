"use client";

import { useActionState, useEffect, useSyncExternalStore } from "react";
import { useFormStatus } from "react-dom";
import { KeyRound, Link2Off, LogOut } from "lucide-react";
import { AuthShell } from "@/components/auth/auth-shell";
import { AuthBackLink, AuthSubmit, authPrimary, authSecondary } from "@/components/auth/auth-ui";
import { SignOutButton } from "@/components/layout/sign-out-button";
import { verifyRecoveryToken } from "@/lib/actions/recovery";

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};
// The token is kept only in memory once read, because it is then removed from the address bar.
let captured = "";
const readToken = () => {
  const fromAddress = new URLSearchParams(window.location.hash.slice(1)).get("token_hash");
  if (fromAddress) captured = fromAddress;
  return captured;
};

function ContinueButton({ leaving }: { leaving: boolean }) {
  const status = useFormStatus();
  const pending = status.pending || leaving;
  return (
    <AuthSubmit loading={pending} loadingLabel="Checking…" disabled={pending}>
      Continue
    </AuthSubmit>
  );
}

export function RecoveryContinue() {
  // null while rendering on the server, where the part of the address after "#" does not exist.
  const token = useSyncExternalStore(subscribe, readToken, () => null);
  const [state, formAction] = useActionState(verifyRecoveryToken, { signedIn: false, next: null });

  // A full page load (not client-side navigation): see verifyRecoveryToken.
  useEffect(() => {
    if (state.next) window.location.replace(state.next);
  }, [state.next]);

  // Remove the token from the address bar and history as soon as it is held in memory. This sends
  // nothing and verifies nothing.
  useEffect(() => {
    if (token && window.location.hash) window.history.replaceState(window.history.state, "", window.location.pathname);
  }, [token]);

  if (token === "") {
    return (
      <AuthShell
        title="This link is incomplete"
        icon={<Link2Off size={20} />}
        tone="red"
        description="Part of the reset link is missing. Request a new one and open it straight from the email."
      >
        {/* A plain link: full page load on purpose. */}
        <a href="/app/forgot-password" className={authPrimary}>
          Request a new link
        </a>
      </AuthShell>
    );
  }

  if (state.signedIn) {
    return (
      <AuthShell
        title="You're already signed in"
        icon={<LogOut size={20} />}
        tone="amber"
        description="Sign out on this device first, then open the link from your email again."
      >
        <div className="flex flex-col gap-4">
          <p className="text-[13.5px] leading-relaxed text-t3">The link has not been used, so it still works.</p>
          <SignOutButton className={authSecondary} />
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Reset your password"
      icon={<KeyRound size={20} />}
      description="Continue to choose a new password. For your security the link works once."
      footer={<AuthBackLink />}
    >
      <form action={formAction} className="flex flex-col gap-4">
        <input type="hidden" name="token_hash" value={token ?? ""} />
        <ContinueButton leaving={Boolean(state.next)} />
      </form>
    </AuthShell>
  );
}
