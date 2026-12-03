"use client";

import { useRouter, useSearchParams, usePathname } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { ArrowDownWideNarrow, LayoutGrid, List, Search, X } from "lucide-react";
import clsx from "clsx";
import { Menu, MenuCheckboxItem } from "@/components/ui/menu";
import { tagColor } from "@/lib/tag-color";
import type { TaskTabCounts } from "@/lib/queries/tasks";
import type { TaskPriority } from "@/types/database";

const TABS: { key: string; label: string }[] = [
  { key: "all", label: "All" },
  { key: "today", label: "Today" },
  { key: "upcoming", label: "Upcoming" },
  { key: "overdue", label: "Overdue" },
  { key: "completed", label: "Completed" },
];

const PRIORITIES: TaskPriority[] = ["Urgent", "High", "Medium", "Low"];

export function TaskFilterBar({ counts, tags }: { counts: TaskTabCounts; tags: string[] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [, startTransition] = useTransition();
  const [search, setSearch] = useState(searchParams.get("q") ?? "");

  const activeTab = searchParams.get("tab") ?? "all";
  const view = searchParams.get("view") ?? "list";
  const selectedPriorities = (searchParams.get("priority") ?? "").split(",").filter(Boolean);
  const selectedTags = (searchParams.get("tag") ?? "").split(",").filter(Boolean);
  const activeFilterCount = selectedPriorities.length + selectedTags.length;

  function updateParams(patch: Record<string, string | null>) {
    const params = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(patch)) {
      if (value) params.set(key, value);
      else params.delete(key);
    }
    startTransition(() => {
      router.push(`${pathname}?${params.toString()}`);
    });
  }

  function toggleListValue(key: "priority" | "tag", value: string, current: string[]) {
    const next = current.includes(value) ? current.filter((v) => v !== value) : [...current, value];
    updateParams({ [key]: next.length > 0 ? next.join(",") : null });
  }

  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, []);

  function handleSearchChange(value: string) {
    setSearch(value);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      updateParams({ q: value || null });
    }, 300);
  }

  const sort = searchParams.get("sort") ?? "due_date";
  const pill = (active: boolean) =>
    clsx("inline-flex h-9 items-center gap-1.5 rounded-[11px] px-3 text-[12.5px] font-medium transition-colors", active ? "bg-[color-mix(in_srgb,var(--domain-tasks)_16%,transparent)] text-foreground" : "bg-surface2 text-t4 hover:text-foreground");

  return (
    <div className="flex flex-col gap-2.5 rounded-[18px] border border-line bg-surface p-3 shadow-card">
      <div className="flex flex-wrap items-center gap-2">
        <div role="tablist" aria-label="Show" className="scroll-thin -mx-1 flex max-w-full overflow-x-auto px-1">
          <div className="flex shrink-0 rounded-[11px] bg-surface2 p-0.5">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              const count = counts[tab.key as keyof TaskTabCounts];
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => updateParams({ tab: tab.key })}
                  className={clsx("inline-flex h-8 items-center gap-1.5 rounded-[9px] px-2.5 text-[12.5px] font-medium transition-colors", isActive ? "bg-surface text-foreground shadow-card" : "text-t5 hover:text-foreground")}
                >
                  {tab.label}
                  <span className={clsx("tabular-nums text-[11px]", tab.key === "overdue" && count > 0 ? "text-red" : "text-t6")}>{count}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="ml-auto flex rounded-[11px] bg-surface2 p-0.5" role="radiogroup" aria-label="View">
          {(
            [
              { key: "list", label: "List view", icon: List },
              { key: "kanban", label: "Board view", icon: LayoutGrid },
            ] as const
          ).map((v) => (
            <button
              key={v.key}
              type="button"
              role="radio"
              aria-checked={view === v.key}
              onClick={() => updateParams({ view: v.key })}
              aria-label={v.label}
              title={v.label}
              className={clsx("flex h-8 w-8 items-center justify-center rounded-[9px] transition-colors", view === v.key ? "bg-surface text-foreground shadow-card" : "text-t5 hover:text-foreground")}
            >
              <v.icon size={15} />
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="relative min-w-[180px] flex-1">
          <span className="sr-only">Search tasks</span>
          <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-t6" />
          <input
            type="text"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search tasks"
            className="h-9 w-full rounded-[11px] bg-surface2 pl-9 pr-8 text-[13px] placeholder:text-t7"
          />
          {search && (
            <button type="button" onClick={() => handleSearchChange("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-t6 hover:text-foreground">
              <X size={13} />
            </button>
          )}
        </label>

        <Menu
          trigger={({ toggle, open }) => (
            <button type="button" onClick={toggle} aria-expanded={open} className={pill(open || selectedPriorities.length > 0)}>
              Priority{selectedPriorities.length > 0 && <span className="tabular-nums text-t5">{selectedPriorities.length}</span>}
            </button>
          )}
        >
          {() => (
            <>
              {PRIORITIES.map((p) => (
                <MenuCheckboxItem key={p} checked={selectedPriorities.includes(p)} onToggle={() => toggleListValue("priority", p, selectedPriorities)}>
                  {p}
                </MenuCheckboxItem>
              ))}
            </>
          )}
        </Menu>

        {tags.length > 0 && (
          <Menu
            trigger={({ toggle, open }) => (
              <button type="button" onClick={toggle} aria-expanded={open} className={pill(open || selectedTags.length > 0)}>
                Category{selectedTags.length > 0 && <span className="tabular-nums text-t5">{selectedTags.length}</span>}
              </button>
            )}
          >
            {() => (
              <>
                {tags.map((t) => (
                  <MenuCheckboxItem key={t} checked={selectedTags.includes(t)} onToggle={() => toggleListValue("tag", t, selectedTags)} color={tagColor(t)}>
                    {t}
                  </MenuCheckboxItem>
                ))}
              </>
            )}
          </Menu>
        )}

        <label className={pill(sort !== "due_date")}>
          <ArrowDownWideNarrow size={14} aria-hidden="true" />
          <span className="sr-only">Sort</span>
          <select value={sort} onChange={(e) => updateParams({ sort: e.target.value === "due_date" ? null : e.target.value })} className="bg-transparent text-[12.5px] font-medium outline-none">
            <option value="due_date">Due date</option>
            <option value="priority">Priority</option>
            <option value="created_at">Newest</option>
          </select>
        </label>

        {activeFilterCount > 0 && (
          <button type="button" onClick={() => updateParams({ priority: null, tag: null })} className="inline-flex h-9 items-center gap-1 rounded-[11px] px-2 text-[12.5px] font-medium text-t5 hover:text-foreground">
            <X size={13} /> Clear
          </button>
        )}
      </div>
    </div>
  );
}
