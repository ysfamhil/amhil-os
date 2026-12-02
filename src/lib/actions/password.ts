"use server";

import { requireApprovedSession } from "@/lib/auth";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth-config";

export type PasswordChangeResult = { ok: true } | { ok: false; field?: "current" | "next"; message: string };

/**
 * Changes the signed-in person's password, after proving they know the current one.
 * - requireApprovedSession() refuses email-link (recovery) sessions; those set a new password on the reset screen.
 * - The current password is checked by signing in with it for this same account. A wrong password changes
 *   nothing; a right one replaces this browser's session with a fresh password session.
 * - Supabase applies its own sign-in rate limits to the check, and sends the "password changed" notice.
 */
export async function changePassword(input: { current: string; next: string }): Promise<PasswordChangeResult> {
  const { supabase, user } = await requireApprovedSession();
  const current = String(input.current ?? "");
  const next = String(input.next ?? "");

  if (!user.email) return { ok: false, message: "This account has no email address to verify against." };
  if (!current) return { ok: false, field: "current", message: "Enter your current password." };
  if (next.length < MIN_PASSWORD_LENGTH) return { ok: false, field: "next", message: `Use at least ${MIN_PASSWORD_LENGTH} characters.` };
  if (next === current) return { ok: false, field: "next", message: "Choose a password different from the current one." };

  const { error: verifyError } = await supabase.auth.signInWithPassword({ email: user.email, password: current });
  if (verifyError) {
    return verifyError.status === 429
      ? { ok: false, message: "Too many attempts. Wait a few minutes and try again." }
      : { ok: false, field: "current", message: "Your current password is not correct." };
  }

  const { error } = await supabase.auth.updateUser({ password: next });
  if (error) return { ok: false, field: "next", message: error.message };
  return { ok: true };
}
