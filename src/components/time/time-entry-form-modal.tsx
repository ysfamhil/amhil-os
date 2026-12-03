"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import clsx from "clsx";
import { Modal } from "@/components/ui/modal";
import { Field, Select, TextInput } from "@/components/ui/field";
import { todayISODate } from "@/lib/dates";
import { createTimeEntry, updateTimeEntry } from "@/lib/actions/time-entries";
import type { TimeEntry } from "@/types/database";

const QUICK = [15, 30, 45, 60, 90, 120];
const DEFAULT_CATEGORIES = ["Work", "Learning", "Personal", "Other"];

export interface TaskOption {
  id: string;
  title: string;
}

export function TimeEntryFormModal({
  open,
  onClose,
  entry,
  tasks,
  categories = DEFAULT_CATEGORIES,
  today = todayISODate(),
}: {
  open: boolean;
  onClose: () => void;
  entry?: TimeEntry | null;
  tasks: TaskOption[];
  /** Category choices; defaults to Work, Learning, Personal and Other. */
  categories?: string[];
  today?: string;
}) {
  const router = useRouter();
  const isEditing = Boolean(entry);

  const [date, setDate] = useState(entry?.date ?? today);
  const [hours, setHours] = useState(entry?.duration_minutes != null ? String(Math.floor(entry.duration_minutes / 60)) : "0");
  const [minutes, setMinutes] = useState(entry?.duration_minutes != null ? String(entry.duration_minutes % 60) : "30");
  const [category, setCategory] = useState(entry?.category ?? "Work");
  const [taskId, setTaskId] = useState(entry?.task_id ?? "");
  const [description, setDescription] = useState(entry?.description ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);

    const hoursValue = Number(hours) || 0;
    const minutesValue = Number(minutes) || 0;
    if (minutesValue < 0 || minutesValue > 59) {
      setError("Minutes must be between 0 and 59");
      return;
    }
    if (hoursValue < 0) {
      setError("Hours can't be negative");
      return;
    }
    const durationValue = hoursValue * 60 + minutesValue;
    if (durationValue <= 0) {
      setError("Duration must be greater than zero");
      return;
    }

    setPending(true);
    try {
      const payload = {
        date,
        duration_minutes: durationValue,
        category: category || null,
        task_id: taskId || null,
        description: description || null,
      };

      if (isEditing && entry) {
        await updateTimeEntry(entry.id, payload);
      } else {
        await createTimeEntry(payload);
      }
      router.refresh();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setPending(false);
    }
  }

  const total = (Number(hours) || 0) * 60 + (Number(minutes) || 0);
  const options = category && !categories.includes(category) ? [...categories, category] : categories;

  function setTotal(m: number) {
    setHours(String(Math.floor(m / 60)));
    setMinutes(String(m % 60));
  }

  return (
    <Modal open={open} onClose={onClose} title={isEditing ? "Edit time entry" : "Log time"} size="md">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <Field label="What did you work on?" htmlFor="time-description">
          <TextInput id="time-description" value={description ?? ""} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. Proposal draft" autoFocus maxLength={500} />
        </Field>

        <div className="flex flex-col gap-2">
          <span className="text-[13px] font-medium">How long?</span>
          <div className="flex flex-wrap gap-1.5">
            {QUICK.map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setTotal(m)}
                aria-pressed={total === m}
                className={clsx("h-8 rounded-[10px] px-3 text-[12.5px] font-medium tabular-nums transition-colors", total === m ? "bg-foreground text-background" : "bg-surface2 text-t4 hover:text-foreground")}
              >
                {m < 60 ? `${m}m` : m % 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m / 60}h`}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Hours" htmlFor="time-hours">
              <TextInput id="time-hours" type="number" inputMode="numeric" min={0} value={hours} onChange={(e) => setHours(e.target.value)} required />
            </Field>
            <Field label="Minutes" htmlFor="time-minutes">
              <TextInput id="time-minutes" type="number" inputMode="numeric" min={0} max={59} value={minutes} onChange={(e) => setMinutes(e.target.value)} required />
            </Field>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field label="Date" htmlFor="time-date">
            <TextInput id="time-date" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} required />
          </Field>
          <Field label="Category" htmlFor="time-category">
            <Select id="time-category" value={category ?? ""} onChange={(e) => setCategory(e.target.value)}>
              {options.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Task (optional)" htmlFor="time-task">
            <Select id="time-task" value={taskId ?? ""} onChange={(e) => setTaskId(e.target.value)}>
              <option value="">No task</option>
              {tasks.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        {error && <p className="text-sm text-danger">{error}</p>}

        <div className="flex items-center justify-between gap-2 border-t border-line pt-4">
          <span className="text-[12.5px] tabular-nums text-t5">{total > 0 ? `${Math.floor(total / 60) ? `${Math.floor(total / 60)}h ` : ""}${total % 60 ? `${total % 60}m` : ""}`.trim() : ""}</span>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="h-9 rounded-[11px] px-3 text-[13px] font-semibold text-t4 hover:bg-surface2 hover:text-foreground">
              Cancel
            </button>
            <button type="submit" disabled={pending} className="h-9 rounded-[11px] bg-accent px-3.5 text-[13px] font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:opacity-50">
              {pending ? "Saving…" : isEditing ? "Save changes" : "Log time"}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
