"use client";

import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { NoteHtml } from "@/components/notes/note-html";
import { Badge } from "@/components/ui/badge";
import { Panel, PanelLink, outlineButton } from "./panel";
import type { DashboardData } from "@/lib/dashboard";

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-GB", { month: "short", day: "numeric" });
}

export function NotesWidget({ data, onAddNote, className }: { data: DashboardData; onAddNote: () => void; className?: string }) {
  const router = useRouter();
  const notes = data.notes.recent;

  return (
    <Panel
      id="notes"
      title="Recent notes"
      className={className}
      actions={
        <>
          <PanelLink href="/app/notes">All notes</PanelLink>
          <button type="button" onClick={onAddNote} className={outlineButton}>
            <Plus size={14} /> Note
          </button>
        </>
      }
    >
      {notes.length === 0 ? (
        <p className="rounded-[12px] bg-surface2 p-4 text-[13.5px] text-t5">No notes yet.</p>
      ) : (
        <ul className="border-t border-line">
          {notes.map((note) => (
            <li key={note.id} className="border-b border-line2 last:border-b-0">
              <button type="button" onClick={() => router.push(`/app/notes?q=${encodeURIComponent(note.title)}`)} className="w-full min-w-0 py-2.5 text-left">
                <span className="flex items-start justify-between gap-3">
                  <span className="min-w-0 text-[13.5px] font-medium [overflow-wrap:anywhere]">{note.title}</span>
                  <span className="shrink-0 text-[12px] text-t6">{formatDate(note.created_at)}</span>
                </span>
                {note.content && (
                  // A two-line preview; the whole note opens on click.
                  <NoteHtml
                    className="mt-0.5 line-clamp-2 text-[12.5px] text-t6 [overflow-wrap:anywhere] [&_ol]:list-decimal [&_ol]:pl-4 [&_ul]:list-disc [&_ul]:pl-4"
                    content={note.content}
                  />
                )}
                {note.tags.length > 0 && (
                  <span className="mt-1.5 flex flex-wrap items-center gap-1">
                    {note.tags.map((tag) => (
                      <Badge key={tag}>#{tag}</Badge>
                    ))}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
