"use client";

import { useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import clsx from "clsx";
import { ArrowDownWideNarrow, ChevronDown, Hash, Pin, Plus, Search, StickyNote, X } from "lucide-react";
import { EmptyState } from "@/components/ui/empty-state";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { financeMotion as styles, order } from "@/components/finance/finance-visuals";
import { NoteEditor } from "@/components/notes/note-editor";
import { deleteNote } from "@/lib/actions/notes";
import { ago, noteBucket, noteText, type NoteBucket } from "@/lib/write-insights";
import type { NoteWithRelations } from "@/lib/queries/notes";

/* Pinned notes live on this device (the notes table has no pin column). */
const PIN_KEY = "amhil-note-pins";
const PIN_EVENT = "amhil-note-pins";
function readPins(): string {
  try {
    return localStorage.getItem(PIN_KEY) ?? "[]";
  } catch {
    return "[]";
  }
}
function subscribePins(cb: () => void) {
  window.addEventListener(PIN_EVENT, cb);
  window.addEventListener("storage", cb);
  return () => {
    window.removeEventListener(PIN_EVENT, cb);
    window.removeEventListener("storage", cb);
  };
}
function usePins(): [Set<string>, (id: string) => void] {
  const raw = useSyncExternalStore(subscribePins, readPins, () => "[]");
  const pins = useMemo(() => {
    try {
      return new Set<string>(JSON.parse(raw) as string[]);
    } catch {
      return new Set<string>();
    }
  }, [raw]);
  const toggle = useCallback(
    (id: string) => {
      const next = new Set(pins);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      try {
        localStorage.setItem(PIN_KEY, JSON.stringify([...next]));
      } catch {
        /* private mode: pins last for this visit only */
      }
      window.dispatchEvent(new Event(PIN_EVENT));
    },
    [pins]
  );
  return [pins, toggle];
}

const subscribeNoop = () => () => {};
type Sort = "edited" | "created" | "title";
const BUCKETS: NoteBucket[] = ["Pinned", "Today", "This week", "This month", "Older"];

/** Notes as a list on the left and the open note on the right; on small screens one at a time. */
export function NotesWorkspace({ notes, today }: { notes: NoteWithRelations[]; today: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pins, togglePin] = usePins();
  const [openId, setOpenId] = useState<string | null>(() => (searchParams.get("new") === "1" ? "new" : searchParams.get("note")));
  // The editor's identity: a note id, or "new-n" for a draft. It stays put when a draft's first save gives it an id,
  // so the editor isn't remounted (and focus isn't lost) mid-typing.
  const [editorKey, setEditorKey] = useState(() => (searchParams.get("new") === "1" ? "new-0" : searchParams.get("note") ?? ""));
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [filter, setFilter] = useState<"all" | "pinned">("all");
  const [tag, setTag] = useState("");
  const [sort, setSort] = useState<Sort>("edited");
  const [deleting, setDeleting] = useState<NoteWithRelations | null>(null);
  // "now" for the relative times; the server snapshot keeps hydration stable.
  const now = useSyncExternalStore(subscribeNoop, () => Math.floor(Date.now() / 60_000) * 60_000, () => Date.parse(`${today}T12:00:00Z`));

  const tags = useMemo(() => {
    const count = new Map<string, number>();
    for (const n of notes) for (const t of n.tags) count.set(t, (count.get(t) ?? 0) + 1);
    return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  }, [notes]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = notes.filter((n) => {
      if (filter === "pinned" && !pins.has(n.id)) return false;
      if (tag && !n.tags.includes(tag)) return false;
      return !q || `${n.title} ${noteText(n.content)} ${n.tags.join(" ")}`.toLowerCase().includes(q);
    });
    return list.sort((a, b) => (sort === "title" ? a.title.localeCompare(b.title) : sort === "created" ? b.created_at.localeCompare(a.created_at) : b.updated_at.localeCompare(a.updated_at)));
  }, [notes, filter, tag, query, sort, pins]);

  const groups = useMemo(() => {
    if (sort === "title") return [{ key: "A–Z", rows: shown }];
    const map = new Map<NoteBucket, NoteWithRelations[]>();
    for (const n of shown) {
      const b = noteBucket((sort === "created" ? n.created_at : n.updated_at).slice(0, 10), today, pins.has(n.id));
      map.set(b, [...(map.get(b) ?? []), n]);
    }
    return BUCKETS.filter((b) => map.has(b)).map((b) => ({ key: b, rows: map.get(b)! }));
  }, [shown, sort, today, pins]);

  const open = openId && openId !== "new" ? notes.find((n) => n.id === openId) ?? null : null;
  // A just-created draft stays open while the refreshed list (which will include it) is on its way.
  const editing = openId === "new" || Boolean(open) || (Boolean(openId) && editorKey.startsWith("new-"));
  const startNew = () => {
    setEditorKey(`new-${Date.now()}`);
    setOpenId("new");
  };
  const openNote = (id: string) => {
    setEditorKey(id);
    setOpenId(id);
  };
  const onCreated = useCallback((id: string) => setOpenId(id), []);

  if (notes.length === 0 && openId !== "new") {
    return (
      <EmptyState
        icon={StickyNote}
        title="No notes yet"
        description="Ideas, checklists, call notes, anything worth keeping. Tag them to find them again."
        action={
          <button type="button" onClick={startNew} className="inline-flex h-9 items-center gap-1.5 rounded-[11px] bg-accent px-3 text-[13px] font-semibold text-on-accent">
            <Plus size={15} aria-hidden="true" /> New note
          </button>
        }
      />
    );
  }

  const pinnedCount = notes.filter((n) => pins.has(n.id)).length;

  let index = 0;
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-[18px] border border-line bg-surface shadow-card @4xl:grid @4xl:h-[calc(100dvh-232px)] @4xl:min-h-[480px] @4xl:flex-none @4xl:grid-cols-[minmax(290px,340px)_minmax(0,1fr)]">
      <section aria-label="All notes" className={clsx("flex min-h-0 min-w-0 flex-col @4xl:border-r @4xl:border-line", editing && "hidden @4xl:flex")}>
        <div className="flex flex-col gap-2.5 border-b border-line p-3">
          <div className="flex items-center gap-2">
            <label className="relative min-w-0 flex-1">
              <span className="sr-only">Search notes</span>
              <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-t6" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes" className="h-9 w-full rounded-[11px] bg-surface2 pl-9 pr-8 text-[13px] placeholder:text-t7" />
              {query && (
                <button type="button" onClick={() => setQuery("")} aria-label="Clear search" className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full p-1 text-t6 hover:text-foreground">
                  <X size={13} />
                </button>
              )}
            </label>
            <button type="button" onClick={startNew} aria-label="New note" title="New note" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-accent text-on-accent hover:opacity-90">
              <Plus size={17} aria-hidden="true" />
            </button>
          </div>
          <div className="flex items-center gap-2">
            <div role="radiogroup" aria-label="Show" className="flex rounded-[10px] bg-surface2 p-0.5">
              {([
                { key: "all", label: "All", count: notes.length },
                { key: "pinned", label: "Pinned", count: pinnedCount },
              ] as const).map((c) => (
                <button
                  key={c.key}
                  type="button"
                  role="radio"
                  aria-checked={filter === c.key}
                  onClick={() => setFilter(c.key)}
                  className={clsx("inline-flex h-7 items-center gap-1 rounded-[8px] px-2.5 text-[12px] font-medium transition-colors", filter === c.key ? "bg-surface text-foreground shadow-card" : "text-t5 hover:text-foreground")}
                >
                  {c.key === "pinned" && <Pin size={11} aria-hidden="true" />}
                  {c.label}
                  <span className="tabular-nums text-t6">{c.count}</span>
                </button>
              ))}
            </div>
            {tags.length > 0 && (
              <div className={clsx("relative ml-auto flex h-8 min-w-0 items-center rounded-[10px] transition-colors", tag ? "bg-[color-mix(in_srgb,var(--domain-notes)_15%,transparent)] text-[var(--domain-notes)]" : "bg-surface2 text-t4 hover:text-foreground")}>
                <Hash size={13} aria-hidden="true" className="pointer-events-none absolute left-2.5" />
                <select
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  aria-label="Filter by tag"
                  className={clsx("h-full min-w-0 max-w-[150px] cursor-pointer appearance-none truncate bg-transparent pl-7 text-[12px] font-medium outline-none", tag ? "pr-1" : "pr-7")}
                >
                  <option value="">All tags</option>
                  {tags.map(([t, c]) => (
                    <option key={t} value={t}>
                      {t} ({c})
                    </option>
                  ))}
                </select>
                {tag ? (
                  <button type="button" onClick={() => setTag("")} aria-label="Clear tag filter" className="mr-1 rounded-full p-1 hover:bg-surface2">
                    <X size={12} />
                  </button>
                ) : (
                  <ChevronDown size={13} aria-hidden="true" className="pointer-events-none absolute right-2.5" />
                )}
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between px-4 pb-1 pt-2.5 text-[11.5px] text-t6">
          <span className="tabular-nums">
            {shown.length} note{shown.length === 1 ? "" : "s"}
          </span>
          <label className="flex items-center gap-1">
            <ArrowDownWideNarrow size={13} aria-hidden="true" />
            <span className="sr-only">Sort</span>
            <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="bg-transparent text-[11.5px] font-medium text-t3 outline-none hover:text-foreground">
              <option value="edited">Last edited</option>
              <option value="created">Newest</option>
              <option value="title">A–Z</option>
            </select>
          </label>
        </div>

        <div className="scroll-thin min-h-0 flex-1 overflow-y-auto px-2 pb-3">
          {shown.length === 0 && (
            <div className="mx-2 mt-2 flex flex-col items-center gap-1.5 rounded-[14px] border border-dashed border-line3 px-4 py-8 text-center">
              <Search size={18} aria-hidden="true" className="text-t6" />
              <p className="text-[13px] font-semibold">No notes match</p>
              <button type="button" onClick={() => { setQuery(""); setFilter("all"); setTag(""); }} className="text-[12px] font-semibold text-t4 underline underline-offset-2 hover:text-foreground">
                Clear search and filters
              </button>
            </div>
          )}
          {groups.map((g) => (
            <div key={g.key} className="mt-2 first:mt-0">
              <h3 className="sticky top-0 z-[1] flex items-center gap-2 bg-surface px-2 py-1.5 text-[10.5px] font-semibold uppercase tracking-[0.08em] text-t6">
                {g.key === "Pinned" && <Pin size={10} aria-hidden="true" />}
                {g.key}
                <span className="h-px flex-1 bg-line2" />
                <span className="tabular-nums">{g.rows.length}</span>
              </h3>
              <ul className="flex flex-col divide-y divide-line2">
                {g.rows.map((n) => {
                  const text = noteText(n.content);
                  const active = n.id === openId;
                  return (
                    <li key={n.id}>
                      <button
                        type="button"
                        onClick={() => openNote(n.id)}
                        aria-current={active ? "true" : undefined}
                        style={order(index++)}
                        className={clsx(
                          styles.appear,
                          "relative flex w-full flex-col gap-0.5 rounded-[10px] px-3 py-3 text-left transition-colors",
                          active ? "bg-[color-mix(in_srgb,var(--domain-notes)_13%,transparent)]" : "hover:bg-surface2"
                        )}
                      >
                        {active && <span aria-hidden="true" className="absolute inset-y-3 left-0 w-[3px] rounded-full bg-[var(--domain-notes)]" />}
                        <span className="flex items-baseline gap-2">
                          <span className="min-w-0 flex-1 truncate text-[13.5px] font-semibold">{n.title}</span>
                          <span className="shrink-0 text-[11px] tabular-nums text-t6">{ago(n.updated_at, now)}</span>
                        </span>
                        <span className={clsx("line-clamp-1 text-[12.5px] leading-snug", text ? "text-t5" : "italic text-t7")}>{text || "No text yet"}</span>
                        {n.tags.length > 0 && (
                          <span className="mt-1 flex min-w-0 items-center gap-1.5 overflow-hidden text-[11px]">
                            {n.tags.slice(0, 3).map((t) => (
                              <span key={t} className="shrink-0 font-medium text-[var(--domain-notes)]">
                                #{t}
                              </span>
                            ))}
                            {n.tags.length > 3 && <span className="shrink-0 text-t7">+{n.tags.length - 3}</span>}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      </section>

      <div className={clsx("flex min-h-0 min-w-0 flex-col", !editing && "hidden @4xl:flex")}>
        {editing ? (
          <NoteEditor
            key={editorKey}
            note={open}
            pinned={open ? pins.has(open.id) : false}
            onTogglePin={togglePin}
            onCreated={onCreated}
            onDelete={setDeleting}
            onBack={() => setOpenId(null)}
          />
        ) : (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center">
            <span className="flex h-12 w-12 items-center justify-center rounded-[14px] bg-[color-mix(in_srgb,var(--domain-notes)_14%,transparent)] text-[var(--domain-notes)]">
              <StickyNote size={22} aria-hidden="true" />
            </span>
            <p className="text-[15px] font-semibold">Pick a note, or start a new one</p>
            <p className="max-w-[320px] text-[13px] text-t5">Everything saves as you type. Pin the notes you keep coming back to.</p>
            <button type="button" onClick={startNew} className="mt-1 inline-flex h-9 items-center gap-1.5 rounded-[11px] bg-accent px-3 text-[13px] font-semibold text-on-accent">
              <Plus size={15} aria-hidden="true" /> New note
            </button>
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete note"
        description={`Delete "${deleting?.title}"? This can't be undone.`}
        onConfirm={async () => {
          if (deleting) {
            await deleteNote(deleting.id);
            if (pins.has(deleting.id)) togglePin(deleting.id);
            setOpenId(null);
            router.refresh();
          }
        }}
      />
    </div>
  );
}
