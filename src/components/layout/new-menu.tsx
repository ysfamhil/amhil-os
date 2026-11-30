"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Clock, ListPlus, Plus, Receipt, Repeat, StickyNote, Target, Wallet } from "lucide-react";
import { QUICK_ACTIONS } from "@/lib/quick-actions";

/** On the Today screen these open the same dialogs in place (see OverviewClient). */
const TODAY_ACTIONS = [
  { key: "task", label: "Task", icon: ListPlus },
  { key: "habit", label: "Habit", icon: Repeat },
  { key: "goal", label: "Goal", icon: Target },
  { key: "time", label: "Log time", icon: Clock },
  { key: "note", label: "Note", icon: StickyNote },
  { key: "income", label: "Income", icon: Wallet },
  { key: "expense", label: "Expense", icon: Receipt },
];

const item = "flex min-h-10 w-full items-center gap-2.5 rounded-lg px-2.5 text-left text-sm text-t2 hover:bg-surface2 hover:text-foreground";

export function NewMenu() {
  const [open, setOpen] = useState(false);
  const onToday = usePathname() === "/app/dashboard";

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="New"
        className="inline-flex h-9 items-center gap-1.5 rounded-[10px] bg-accent px-2.5 text-[13px] font-semibold text-on-accent transition-colors hover:bg-accent-hi sm:px-3.5"
      >
        <Plus size={16} strokeWidth={2.2} />
        <span className="hidden sm:inline">New</span>
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} aria-hidden="true" />
          <div role="menu" className="absolute right-0 z-50 mt-2 w-52 rounded-xl border border-line bg-modal p-1.5 shadow-modal">
            {onToday
              ? TODAY_ACTIONS.map(({ key, label, icon: Icon }) => (
                  <button
                    key={key}
                    type="button"
                    role="menuitem"
                    className={item}
                    onClick={() => {
                      setOpen(false);
                      window.dispatchEvent(new CustomEvent("os-quick-add", { detail: key }));
                    }}
                  >
                    <Icon size={16} strokeWidth={1.7} className="text-t6" />
                    {label}
                  </button>
                ))
              : QUICK_ACTIONS.map(({ label, href, icon: Icon }) => (
                  <Link key={label} href={href} role="menuitem" onClick={() => setOpen(false)} className={item}>
                    <Icon size={16} strokeWidth={1.7} className="text-t6" />
                    {label}
                  </Link>
                ))}
          </div>
        </>
      )}
    </div>
  );
}
