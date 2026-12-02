"use client";

import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";

export function ThemeToggle() {
  const [isDark, setIsDark] = useState(false);

  useEffect(() => {
    const read = () => setIsDark(document.documentElement.classList.contains("dark"));
    read(); // the class the pre-hydration theme script set
    // Settings → Appearance changes the theme too; keep this icon in step with it.
    window.addEventListener("amhil-theme-change", read);
    return () => window.removeEventListener("amhil-theme-change", read);
  }, []);

  function toggle() {
    const next = !document.documentElement.classList.contains("dark");
    setIsDark(next);
    document.documentElement.classList.toggle("dark", next);
    localStorage.setItem("amhil-theme", next ? "dark" : "light");
    window.dispatchEvent(new Event("amhil-theme-change"));
  }

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle theme"
      suppressHydrationWarning
      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border text-foreground transition-colors hover:bg-border/40"
    >
      {isDark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  );
}
