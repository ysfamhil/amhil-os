"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Bold, Italic, List, ListOrdered, Underline } from "lucide-react";
import clsx from "clsx";
import { sanitizeNoteHtml } from "@/lib/note-html";

const TOOLBAR_ACTIONS = [
  { command: "bold", label: "Bold", icon: Bold },
  { command: "italic", label: "Italic", icon: Italic },
  { command: "underline", label: "Underline", icon: Underline },
  { command: "insertUnorderedList", label: "Bullet list", icon: List },
  { command: "insertOrderedList", label: "Numbered list", icon: ListOrdered },
] as const;

export function RichTextEditor({
  value,
  onChange,
  placeholder,
  variant = "boxed",
  toolbarSlot,
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  /** "page": no frame and a tall writing area, for the Notes workspace. */
  variant?: "boxed" | "page";
  /** Where to render the formatting buttons instead of above the text (e.g. a page's header bar). */
  toolbarSlot?: HTMLElement | null;
}) {
  const editorRef = useRef<HTMLDivElement>(null);
  const isFirstRender = useRef(true);
  const [isEmpty, setIsEmpty] = useState(!value);

  useEffect(() => {
    if (editorRef.current && isFirstRender.current) {
      // An empty or block-less contentEditable confuses execCommand's block
      // resolution (e.g. insertUnorderedList can grab the wrong "current
      // block" and reorder content). Always seed a real block element so
      // every line is a proper <div>, matching what typing+Enter produces.
      editorRef.current.innerHTML = sanitizeNoteHtml(value) || "<div><br></div>";
      isFirstRender.current = false;
    }
  }, [value]);

  function handleInput(e: React.FormEvent<HTMLDivElement>) {
    onChange(e.currentTarget.innerHTML);
    setIsEmpty(e.currentTarget.textContent === "");
  }

  function runCommand(command: string) {
    // From a toolbar outside the text, put the cursor in the text first.
    const el = editorRef.current;
    if (el && !el.contains(document.getSelection()?.anchorNode ?? null)) {
      el.focus();
      const range = document.createRange();
      range.selectNodeContents(el);
      range.collapse(false);
      document.getSelection()?.removeAllRanges();
      document.getSelection()?.addRange(range);
    }
    document.execCommand("defaultParagraphSeparator", false, "div");
    document.execCommand(command);
    onChange(editorRef.current?.innerHTML ?? "");
  }

  const toolbar = (
    <div role="toolbar" aria-label="Formatting" className={clsx("flex items-center gap-0.5", variant === "page" ? (toolbarSlot ? "" : "mb-3 w-fit rounded-[10px] bg-surface2 p-0.5") : "border-b border-border p-1")}>
        {TOOLBAR_ACTIONS.map(({ command, label, icon: Icon }) => (
          <button
            key={command}
            type="button"
            aria-label={label}
            onMouseDown={(e) => {
              e.preventDefault();
              runCommand(command);
            }}
            className="flex h-7 w-7 items-center justify-center rounded-md text-muted transition-colors hover:bg-border/40 hover:text-foreground"
          >
            <Icon size={14} />
          </button>
        ))}
      </div>
  );

  return (
    <div className={clsx(variant === "page" ? "flex flex-1 flex-col" : "overflow-hidden rounded-lg border border-border bg-background focus-within:border-accent")}>
      {!toolbarSlot && toolbar}
      <div className={clsx("relative", variant === "page" && "flex-1")}>
        {isEmpty && placeholder && (
          <span className={clsx("pointer-events-none absolute text-muted", variant === "page" ? "left-0 top-1 text-[15.5px]" : "left-3 top-2 text-sm")}>{placeholder}</span>
        )}
        <div
          ref={editorRef}
          contentEditable
          suppressContentEditableWarning
          onInput={handleInput}
          className={clsx(
            variant === "page" ? "min-h-[240px] py-1 text-[15.5px] leading-[1.75] outline-none" : "min-h-[140px] px-3 py-2 text-sm outline-none",
            "[&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5"
          )}
        />
      </div>
      {toolbarSlot && createPortal(toolbar, toolbarSlot)}
    </div>
  );
}
