"use client";

import { LogOut } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

/** `className` replaces the default look (the auth screens use their own button style). */
export function SignOutButton({ className }: { className?: string } = {}) {
  const router = useRouter();

  async function handleSignOut() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/app/login");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      className={className ?? "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-muted transition-colors hover:bg-border/40 hover:text-foreground"}
    >
      <LogOut size={17} strokeWidth={2} />
      Sign out
    </button>
  );
}
