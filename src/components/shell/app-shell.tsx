"use client";

import { Suspense, useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { ArrowRight, DatabaseBackup, LayoutDashboard, ListTodo, Menu as MenuIcon, Repeat, Search, StickyNote, X } from "lucide-react";
import { SHELL_AREAS, areaFor, isCurrentPage, type ShellArea } from "@/lib/shell-nav";
import { CommandPalette } from "@/components/search/command-palette";
import { NewMenu } from "@/components/layout/new-menu";
import { NotificationBell } from "@/components/layout/notification-bell";
import { ProfileMenu } from "@/components/layout/profile-menu";
import { ThemeToggle } from "@/components/layout/theme-toggle";
import type { Notification } from "@/types/database";

interface Props {
  fullName: string | null;
  email: string | null;
  avatarUrl: string | null;
  notifications: Notification[];
  unreadCount: number;
  isAdmin: boolean;
  /** Tasks finished today, and those finished plus those still due. */
  today: { done: number; total: number; overdue: number; dueToday: number };
  children: ReactNode;
}

const openSearch = () => window.dispatchEvent(new CustomEvent("open-command-palette"));

function RailItem({ area, active }: { area: ShellArea; active: boolean }) {
  const Icon = area.icon;
  return (
    <Link
      href={area.href}
      aria-label={area.label}
      aria-current={active ? "page" : undefined}
      className={clsx(
        "group relative flex h-11 w-11 items-center justify-center rounded-[13px] border transition-colors",
        active ? "border-line4 bg-accent text-on-accent" : "border-transparent bg-surface3 hover:border-line4",
      )}
    >
      <Icon size={19} strokeWidth={1.8} style={active ? undefined : { color: area.color }} />
      <span
        role="tooltip"
        className="pointer-events-none absolute left-full z-50 ml-3 hidden whitespace-nowrap rounded-lg bg-foreground px-2.5 py-1.5 text-[12px] font-medium text-background group-hover:block group-focus-visible:block"
      >
        {area.label}
      </span>
    </Link>
  );
}

function SidebarLinks({ area, onNavigate }: { area: ShellArea; onNavigate?: () => void }) {
  const pathname = usePathname();
  const tab = useSearchParams().get("tab");
  return (
    <ul className="flex flex-col gap-0.5">
      {area.pages.map((page) => {
        const Icon = page.icon;
        const current = isCurrentPage(page, pathname, tab);
        return (
          <li key={page.href}>
            <Link
              href={page.href}
              onClick={(e) => {
                // A view of the screen that is already open: switch it without loading the page again.
                if (page.inPage && pathname === page.href.split("?")[0]) {
                  e.preventDefault();
                  if (!current) window.history.pushState(null, "", page.href);
                }
                onNavigate?.();
              }}
              aria-current={current ? "page" : undefined}
              className={clsx(
                "flex min-h-10 items-center gap-3 rounded-[10px] px-3 text-[13.5px] font-medium transition-colors",
                current ? "bg-surface2 font-semibold text-foreground" : "text-t3 hover:bg-surface2 hover:text-foreground",
              )}
            >
              <Icon size={16} strokeWidth={1.7} />
              {page.label}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** Area and open page, e.g. "Today / Progress". It follows ?tab= for screens with views. */
function Breadcrumb({ area }: { area: ShellArea }) {
  const pathname = usePathname();
  const tab = useSearchParams().get("tab");
  const page = [...area.pages].reverse().find((p) => isCurrentPage(p, pathname, tab));
  return <BreadcrumbText area={area.label} page={page?.label ?? area.label} />;
}

function BreadcrumbText({ area, page }: { area: string; page: string }) {
  return (
    <p className="min-w-0 flex-1 truncate text-[14px] lg:flex-none">
      <span className="hidden text-t5 lg:inline">{area} / </span>
      <span className="font-semibold">{page}</span>
    </p>
  );
}

function DayProgress({ done, total, overdue, dueToday }: { done: number; total: number; overdue: number; dueToday: number }) {
  const percent = total ? Math.round((done / total) * 100) : 0;
  return (
    <div className="rounded-[14px] border border-line bg-surface2 p-3.5">
      <p className="flex items-baseline justify-between gap-2 text-[13px] font-semibold">
        Today&apos;s tasks
        {total > 0 && <span className="text-[12px] font-medium tabular-nums text-t5">{done}/{total}</span>}
      </p>
      <div className="mt-2.5 h-[6px] overflow-hidden rounded-full bg-track" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full" style={{ width: `${percent}%`, backgroundColor: "var(--accent-solid)" }} />
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-2 text-[12px]">
        <span className="min-w-0 truncate text-t4">
          {!total ? "Nothing due" : overdue ? <><span className="text-red">{overdue} overdue</span>{dueToday > 0 && ` · ${dueToday} today`}</> : done === total ? "All done" : `${dueToday} due today`}
        </span>
        <Link href="/app/tasks" className="inline-flex items-center gap-1 font-semibold text-accent">
          View <ArrowRight size={12} />
        </Link>
      </div>
    </div>
  );
}

const BOTTOM_NAV = [
  { label: "Today", href: "/app/dashboard", icon: LayoutDashboard },
  { label: "Tasks", href: "/app/tasks", icon: ListTodo },
  { label: "Habits", href: "/app/habits", icon: Repeat },
  { label: "Notes", href: "/app/notes", icon: StickyNote },
];

export function AppShell({ fullName, email, avatarUrl, notifications, unreadCount, isAdmin, today, children }: Props) {
  const pathname = usePathname();
  const area = areaFor(pathname);
  const areas = SHELL_AREAS.filter((a) => !a.adminOnly || isAdmin);
  const [sheet, setSheet] = useState(false);
  useEffect(() => {
    if (!sheet) return;
    const close = (e: KeyboardEvent) => e.key === "Escape" && setSheet(false);
    document.addEventListener("keydown", close);
    return () => document.removeEventListener("keydown", close);
  }, [sheet]);

  const iconButton = "inline-flex h-10 w-10 items-center justify-center rounded-[11px] text-t4 hover:bg-surface2 hover:text-foreground";

  return (
    <div className="os flex h-dvh overflow-hidden bg-[var(--frame)] lg:p-3">
      <div className="flex min-w-0 flex-1 overflow-hidden bg-background lg:rounded-[22px] lg:border lg:border-line">
        <nav aria-label="Areas" className="hidden w-[68px] shrink-0 flex-col items-center gap-2 border-r border-line bg-[var(--rail)] py-3 lg:flex">
          <Link href="/app/dashboard" aria-label="AMHIL OS" className="mb-2">
            {/* eslint-disable-next-line @next/next/no-img-element -- the app's own mark */}
            <img src="/apple-icon.png" alt="" width={44} height={44} className="rounded-[13px]" />
          </Link>
          {areas.filter((a) => a.key !== "settings" && a.key !== "admin").map((a) => (
            <RailItem key={a.key} area={a} active={a.key === area.key} />
          ))}
          <span className="my-1 h-px w-6 bg-line3" />
          {areas.filter((a) => a.key === "settings" || a.key === "admin").map((a) => (
            <RailItem key={a.key} area={a} active={a.key === area.key} />
          ))}
          <div className="mt-auto flex flex-col items-center gap-3">
            <ThemeToggle />
            <ProfileMenu fullName={fullName} email={email} avatarUrl={avatarUrl} placement="rail" />
          </div>
        </nav>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-[60px] shrink-0 items-center gap-2 border-b border-line bg-topbar px-3 lg:px-5">
            <button type="button" onClick={() => setSheet(true)} aria-label="All sections" className={clsx(iconButton, "lg:hidden")}>
              <MenuIcon size={19} />
            </button>
            <Suspense fallback={<BreadcrumbText area={area.label} page={area.label} />}>
              <Breadcrumb area={area} />
            </Suspense>
            <div className="hidden min-w-0 flex-1 justify-center px-4 lg:flex">
              <button
                type="button"
                onClick={openSearch}
                aria-label="Search everything"
                className="flex h-10 w-full max-w-[460px] items-center gap-2.5 rounded-[12px] bg-surface2 px-3.5 text-[13px] text-t5 hover:bg-surface3"
              >
                <Search size={15} strokeWidth={1.7} />
                <span className="flex-1 truncate text-left">Search tasks, notes, goals…</span>
                <kbd className="rounded-[7px] border border-line3 bg-surface px-1.5 py-0.5 font-mono text-[10.5px]">⌘K</kbd>
              </button>
            </div>
            <button type="button" onClick={openSearch} aria-label="Search" className={clsx(iconButton, "lg:hidden")}>
              <Search size={18} />
            </button>
            <Link
              href="/app/settings/data"
              className="hidden h-9 items-center gap-1.5 rounded-[10px] border border-line3 bg-surface px-3 text-[13px] font-semibold hover:bg-surface2 xl:inline-flex"
            >
              <DatabaseBackup size={15} /> Backup
            </Link>
            <NewMenu />
            <NotificationBell notifications={notifications} unreadCount={unreadCount} />
            <span className="lg:hidden">
              <ProfileMenu fullName={fullName} email={email} avatarUrl={avatarUrl} />
            </span>
          </header>

          <div className="flex min-h-0 flex-1">
            <nav aria-label={`${area.label} pages`} className="scroll-thin hidden w-[212px] shrink-0 flex-col gap-3 overflow-y-auto border-r border-line bg-surface p-3 lg:flex">
              <Suspense fallback={null}>
                <SidebarLinks area={area} />
              </Suspense>
              <div className="mt-auto">
                <DayProgress {...today} />
              </div>
            </nav>
            {/* The one scrolling area of the app; the bottom padding clears the phone bar below 1024px. */}
            <main id="os-main" className="scroll-thin min-w-0 flex-1 overflow-y-auto scroll-smooth px-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] pt-5 md:px-6 lg:pb-8">
              {children}
            </main>
          </div>
        </div>
      </div>

      <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {BOTTOM_NAV.map((item) => {
          const Icon = item.icon;
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link key={item.href} href={item.href} aria-current={active ? "page" : undefined} className="flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium">
              <span className={clsx("flex h-7 w-12 items-center justify-center rounded-full", active ? "bg-accent text-on-accent" : "text-t4")}>
                <Icon size={18} strokeWidth={1.8} />
              </span>
              <span className={active ? "text-foreground" : "text-t4"}>{item.label}</span>
            </Link>
          );
        })}
        <button type="button" onClick={() => setSheet(true)} aria-expanded={sheet} className="flex min-h-14 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-medium text-t4">
          <span className="flex h-7 w-12 items-center justify-center">
            <MenuIcon size={18} strokeWidth={1.8} />
          </span>
          More
        </button>
      </nav>

      {sheet && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label="Close" onClick={() => setSheet(false)} className="absolute inset-0 bg-overlay" />
          <div role="dialog" aria-modal="true" aria-label="All sections" className="absolute inset-x-0 bottom-0 max-h-[85dvh] overflow-y-auto rounded-t-[22px] border-t border-line bg-surface p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-[15px] font-bold">All sections</p>
              <div className="flex items-center gap-2">
                <ThemeToggle />
                <button type="button" onClick={() => setSheet(false)} aria-label="Close sections" className={iconButton}>
                  <X size={18} />
                </button>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-4">
              {areas.map((a) => (
                <div key={a.key}>
                  <p className="mb-1 px-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-t5">{a.label}</p>
                  <Suspense fallback={null}>
                    <SidebarLinks area={a.key === "today" ? { ...a, pages: a.pages.slice(0, 1) } : a} onNavigate={() => setSheet(false)} />
                  </Suspense>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <CommandPalette />
    </div>
  );
}
