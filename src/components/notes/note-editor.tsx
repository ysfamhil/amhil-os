"use client";

import { useCallback, useEffect, useRef, useState, type KeyboardEvent } from "react";
import clsx from "clsx";
import { ArrowLeft, Check, Hash, Loader2, Pin, PinOff, Trash2, X } from "lucide-react";
import { RichTextEditor } from "@/components/notes/rich-text-editor";
import { createNote, updateNote } from "@/lib/actions/notes";
import { noteText, parseTags, words } from "@/lib/write-insights";
import type { NoteWithRelations } from "@/lib/queries/notes";

const AUTOSAVE_MS = 900;
type Status = "idle" | "dirty" | "saving" | "saved" | "needs-title" | "error";

interface Draft {
  title: string;
  content: string;
  tags: string[];
  task_id: string;
  goal_id: string;
}

const fromNote = (n: NoteWithRelations | null): Draft => ({
  title: n?.title ?? "",
  content: n?.content ?? "",
  tags: n?.tags ?? [],
  task_id: n?.task_id ?? "",
  goal_id: n?.goal_id ?? "",
});

/**
 * One note, full height, saving itself as you type. Links to tasks or goals are kept as they are but not shown. A new note is a draft until it has a title; the first save
 * creates it. The parent keys this by note id (or "new"), so props are only read on mount.
 */
export function NoteEditor({
  note,
  pinned,
  onTogglePin,
  onCreated,
  onDelete,
  onBack,
}: {
  note: NoteWithRelations | null;
  pinned: boolean;
  onTogglePin: (id: string) => void;
  onCreated: (id: string) => void;
  onDelete: (note: NoteWithRelations) => void;
  onBack: () => void;
}) {
  const [draft, setDraft] = useState<Draft>(() => fromNote(note));
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);
  const [tagInput, setTagInput] = useState("");
  const idRef = useRef<string | null>(note?.id ?? null);
  const draftRef = useRef(draft);
  const dirtyRef = useRef(false);
  const savingRef = useRef(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const [toolbarSlot, setToolbarSlot] = useState<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!note) titleRef.current?.focus();
  }, [note]);

  const flush = useCallback(async function run(): Promise<void> {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (savingRef.current || !dirtyRef.current) return;
    const d = draftRef.current;
    if (!d.title.trim()) {
      setStatus("needs-title");
      return;
    }
    savingRef.current = true;
    dirtyRef.current = false;
    setStatus("saving");
    const payload = { title: d.title, content: d.content || null, tags: d.tags, task_id: d.task_id || null, goal_id: d.goal_id || null };
    let failed = false;
    try {
      if (idRef.current) {
        await updateNote(idRef.current, payload);
      } else {
        const created = await createNote(payload);
        idRef.current = created.id;
        onCreated(created.id);
      }
    } catch (err) {
      failed = true;
      dirtyRef.current = true;
      setError(err instanceof Error ? err.message : "Couldn't save");
      setStatus("error");
    } finally {
      savingRef.current = false;
    }
    if (failed) return;
    if (dirtyRef.current) void run();
    else setStatus("saved");
  }, [onCreated]);

  function update(patch: Partial<Draft>, now = false) {
    const next = { ...draftRef.current, ...patch };
    draftRef.current = next;
    dirtyRef.current = true;
    setDraft(next);
    setStatus("dirty");
    setError(null);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => void flush(), now ? 0 : AUTOSAVE_MS);
  }

  // Save when the tab is hidden or the editor closes; warn before leaving with unsaved text.
  useEffect(() => {
    const onVisibility = () => document.visibilityState === "hidden" && void flush();
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if ((dirtyRef.current && draftRef.current.title.trim()) || savingRef.current) e.preventDefault();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeunload", onBeforeUnload);
      void flush();
    };
  }, [flush]);

  function addTags(raw: string) {
    const extra = parseTags(raw).filter((t) => !draftRef.current.tags.includes(t));
    if (extra.length) update({ tags: [...draftRef.current.tags, ...extra] }, true);
    setTagInput("");
  }

  function onTagKey(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      addTags(tagInput);
    } else if (e.key === "Backspace" && !tagInput && draft.tags.length) {
      update({ tags: draft.tags.slice(0, -1) }, true);
    }
  }

  const count = words(noteText(draft.content));
  const id = idRef.current;

  const createdOn = note ? new Date(note.created_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : null;

  return (
    <article className="flex min-h-[70vh] flex-1 flex-col @4xl:min-h-0">
      <header className="flex h-12 shrink-0 items-center gap-2 border-b border-line px-3 sm:px-6">
        <button type="button" onClick={onBack} aria-label="Back to notes" className="-ml-1 rounded-[9px] p-1.5 text-t5 hover:bg-surface2 hover:text-foreground @4xl:hidden">
          <ArrowLeft size={17} />
        </button>
        <span className="hidden text-[12px] text-t6 sm:inline">{note ? `Created ${createdOn}` : "New note"}</span>
        {status !== "idle" && <span aria-hidden="true" className="hidden h-3.5 w-px bg-line3 sm:inline" />}
        <Saving status={status} error={error} onRetry={() => void flush()} />
        <span className="ml-auto flex items-center gap-1">
          <div ref={setToolbarSlot} className="contents" />
          {id && <span aria-hidden="true" className="mx-1.5 h-4 w-px bg-line3" />}
          {id && (
            <button
              type="button"
              onClick={() => onTogglePin(id)}
              aria-pressed={pinned}
              title={pinned ? "Unpin" : "Pin to the top"}
              className={clsx(
                "inline-flex h-8 items-center gap-1.5 rounded-[9px] px-2.5 text-[12px] font-medium transition-colors",
                pinned ? "bg-[color-mix(in_srgb,var(--domain-notes)_15%,transparent)] text-[var(--domain-notes)]" : "text-t5 hover:bg-surface2 hover:text-foreground"
              )}
            >
              {pinned ? <PinOff size={14} aria-hidden="true" /> : <Pin size={14} aria-hidden="true" />}
              <span className="hidden sm:inline">{pinned ? "Pinned" : "Pin"}</span>
            </button>
          )}
          {id && note && (
            <button type="button" onClick={() => onDelete(note)} aria-label="Delete note" title="Delete" className="inline-flex h-8 w-8 items-center justify-center rounded-[9px] text-t5 hover:bg-r13 hover:text-red">
              <Trash2 size={15} />
            </button>
          )}
        </span>
      </header>

      <div className="scroll-thin flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className="flex w-full max-w-[820px] flex-1 flex-col px-4 pb-8 pt-7 sm:px-6">
          <input
            ref={titleRef}
            value={draft.title}
            onChange={(e) => update({ title: e.target.value })}
            placeholder="Untitled"
            aria-label="Note title"
            maxLength={200}
            className="w-full bg-transparent text-[24px] font-bold leading-tight tracking-[-0.025em] outline-none placeholder:text-t8 sm:text-[28px]"
          />

          <div className="mt-3 flex flex-1 flex-col">
            <RichTextEditor variant="page" toolbarSlot={toolbarSlot} value={draft.content} onChange={(content) => update({ content })} placeholder="Start writing…" />
          </div>
        </div>
      </div>

      <footer className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-line px-4 py-2 sm:px-6 text-[11.5px] text-t6">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-1.5">
          <Hash size={13} aria-hidden="true" className="shrink-0 text-t7" />
          {draft.tags.map((t) => (
            <span key={t} className="inline-flex items-center gap-0.5 rounded-full bg-[color-mix(in_srgb,var(--domain-notes)_15%,transparent)] py-0.5 pl-2 pr-1 text-[12px] font-medium text-[var(--domain-notes)]">
              {t}
              <button type="button" aria-label={`Remove tag ${t}`} onClick={() => update({ tags: draft.tags.filter((x) => x !== t) }, true)} className="rounded-full p-0.5 opacity-70 hover:bg-surface2 hover:opacity-100">
                <X size={11} />
              </button>
            </span>
          ))}
          <input
            value={tagInput}
            onChange={(e) => setTagInput(e.target.value)}
            onKeyDown={onTagKey}
            onBlur={() => tagInput && addTags(tagInput)}
            placeholder={draft.tags.length ? "Add tag" : "Add tags, press Enter"}
            aria-label="Add a tag"
            className="min-w-[110px] flex-1 bg-transparent py-1 text-[12.5px] text-foreground outline-none placeholder:text-t7"
          />
        </div>
        <span className="shrink-0 tabular-nums">
          {count === 0 ? "No words yet" : `${count.toLocaleString()} word${count === 1 ? "" : "s"}`}
          {note && <span className="sm:hidden"> · {createdOn}</span>}
        </span>
      </footer>
    </article>
  );
}

function Saving({ status, error, onRetry }: { status: Status; error: string | null; onRetry: () => void }) {
  return (
    <span aria-live="polite" className="flex items-center gap-1.5 text-[12px] text-t6">
      {status === "saving" && (
        <>
          <Loader2 size={13} className="animate-spin" /> Saving…
        </>
      )}
      {status === "dirty" && "Editing…"}
      {status === "saved" && (
        <>
          <Check size={13} className="text-green" /> Saved
        </>
      )}
      {status === "needs-title" && <span className="text-amber">Add a title to save this note</span>}
      {status === "error" && (
        <>
          <span className="text-red">{error ?? "Couldn't save"}</span>
          <button type="button" onClick={onRetry} className="font-semibold text-foreground underline underline-offset-2">
            Retry
          </button>
        </>
      )}
    </span>
  );
}
