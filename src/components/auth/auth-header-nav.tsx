"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogIn, UserPlus } from "lucide-react";
import { ThemeToggle } from "@/components/layout/theme-toggle";

/** The landing page's account links, without a link to the screen you are already on. */
export function AuthHeaderNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Account" className="flex items-center gap-1.5 sm:gap-3">
      <ThemeToggle />
      {pathname !== "/app/login" && (
        <Link href="/app/login" className="inline-flex items-center gap-2 rounded-[10px] px-3 py-2 text-[14.5px] font-medium text-[var(--ink-2)] transition-colors hover:text-[var(--ink)] focus-visible:outline-[var(--lime-focus)]">
          <LogIn size={16} aria-hidden="true" />
          Sign in
        </Link>
      )}
      {pathname !== "/app/signup" && (
        <Link
          href="/app/signup"
          className="inline-flex h-10 items-center gap-2 rounded-full bg-[var(--lime)] px-5 text-[14.5px] font-semibold text-[var(--on-lime)] transition-[background-color,transform] hover:-translate-y-px hover:bg-[var(--lime-hi)] focus-visible:outline-[var(--lime-focus)]"
        >
          <UserPlus size={16} strokeWidth={2.25} aria-hidden="true" />
          Create account
        </Link>
      )}
    </nav>
  );
}
