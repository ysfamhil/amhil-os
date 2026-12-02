"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Upload, Loader2, CheckCircle2, FileJson } from "lucide-react";
import { tableLabel } from "@/lib/workspace-tables";
import { primaryButton } from "./settings-ui";
import { MAX_BACKUP_BYTES, type RestorePreview, type WorkspaceCounts } from "@/lib/workspace-backup";

type RestoreResponse = {
  error?: string;
  preview?: RestorePreview;
  restored?: WorkspaceCounts;
};

const UNKNOWN_OUTCOME = "تعذّر تأكيد نتيجة الاستعادة. تحقّق من مساحة العمل قبل المحاولة مرة أخرى.";
class RestoreOutcomeUnknown extends Error {}

async function uploadBackup(file: File, mode: "preview" | "restore") {
  let response: Response;
  try {
    response = await fetch(`/app/settings/data/restore?mode=${mode}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: file,
      redirect: "error",
    });
  } catch (error) {
    if (mode === "restore") throw new RestoreOutcomeUnknown();
    throw error;
  }

  if (mode === "restore" && response.status >= 500) throw new RestoreOutcomeUnknown();
  const result = await response.json().catch(() => null) as RestoreResponse | null;
  if (!response.ok) throw new Error(result?.error ?? "The backup request failed.");
  if (mode === "restore" && !result?.restored) throw new RestoreOutcomeUnknown();
  if (!result) throw new Error("The server did not return a restore preview.");
  return result;
}

export function DataImport() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<RestorePreview | null>(null);
  const [restored, setRestored] = useState<WorkspaceCounts | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [outcomeUnknown, setOutcomeUnknown] = useState(false);

  function clear() {
    setFile(null);
    setPreview(null);
    setRestored(null);
    setError(null);
    setOutcomeUnknown(false);
  }

  async function handleFile(selected: File) {
    clear();
    setFile(selected);
    if (selected.size > MAX_BACKUP_BYTES) {
      setError("Backup files must be 3 MiB or smaller.");
      return;
    }
    await checkEligibility(selected);
  }

  async function checkEligibility(selected: File) {
    setError(null);
    setPreview(null);
    setPending(true);
    try {
      const result = await uploadBackup(selected, "preview");
      if (!result.preview) throw new Error("The server did not return a restore preview.");
      setPreview(result.preview);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not validate this backup.");
    } finally {
      setPending(false);
    }
  }

  async function handleRestore() {
    if (!file || !preview?.empty || pending) return;
    setError(null);
    setPending(true);
    try {
      const result = await uploadBackup(file, "restore");
      if (!result.restored) throw new RestoreOutcomeUnknown();
      setRestored(result.restored);
      setOutcomeUnknown(false);
      router.refresh();
    } catch (err) {
      if (err instanceof RestoreOutcomeUnknown) {
        setPreview(null);
        setOutcomeUnknown(true);
      } else {
        setError(err instanceof Error ? err.message : "Could not restore this backup.");
      }
    } finally {
      setPending(false);
    }
  }

  const [dragging, setDragging] = useState(false);
  const totalPreview = preview ? Object.values(preview.counts).reduce((t, n) => t + n, 0) : 0;

  return (
    <div className="flex flex-1 flex-col gap-3">
      {!file && (
        <label
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const dropped = e.dataTransfer.files?.[0];
            if (dropped) void handleFile(dropped);
          }}
          className={clsx(
            "relative flex flex-1 cursor-pointer flex-col items-center justify-center gap-2 rounded-[16px] border-2 border-dashed px-4 py-8 text-center transition-colors",
            dragging ? "border-[var(--accent-ink)] bg-a08" : "border-line3 hover:border-line5 hover:bg-surface2"
          )}
        >
          <span className="flex h-11 w-11 items-center justify-center rounded-[13px] bg-surface3 text-t3">
            <Upload size={19} aria-hidden="true" />
          </span>
          <span className="text-[14px] font-semibold">{dragging ? "Drop the backup here" : "Drop a JSON backup, or choose a file"}</span>
          <span className="text-[12.5px] text-t5">AMHIL OS backup · up to 3 MiB · into an empty workspace only</span>
          <input
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={(event) => {
              const selected = event.target.files?.[0];
              if (selected) void handleFile(selected);
            }}
          />
        </label>
      )}

      {file && (
        <div className="flex flex-1 flex-col gap-3">
          <div className="flex items-center gap-3 rounded-[14px] border border-line bg-surface2 px-3.5 py-2.5">
            <FileJson size={18} className="shrink-0 text-t4" aria-hidden="true" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13.5px] font-semibold">{file.name}</span>
              <span className="block text-[12px] text-t5">{(file.size / 1024).toFixed(file.size < 10240 ? 1 : 0)} KiB</span>
            </span>
            <button type="button" disabled={pending} onClick={clear} className="shrink-0 text-[12.5px] font-semibold text-t4 hover:text-foreground disabled:opacity-50">
              Choose another
            </button>
          </div>

          {pending && (
            <p role="status" className="flex items-center gap-2 text-[13px] text-t5">
              <Loader2 size={14} className="animate-spin" />
              {preview ? "Restoring…" : "Checking the backup…"}
            </p>
          )}
          {error && <p role="alert" className="text-[13px] text-red">{error}</p>}
          {outcomeUnknown && (
            <p role="alert" lang="ar" dir="rtl" className="text-[13px] text-amber">{UNKNOWN_OUTCOME}</p>
          )}
          {outcomeUnknown && (
            <button type="button" disabled={pending} onClick={() => void checkEligibility(file)}
              className="self-start text-[13px] font-semibold text-accent hover:underline disabled:opacity-50">
              Check workspace eligibility
            </button>
          )}

          {preview && !restored && (
            <div className="flex flex-1 flex-col gap-3">
              <p className="text-[13.5px]">
                <b className="font-semibold">Version {preview.version} backup</b>
                <span className="text-t5"> · {totalPreview} records would be restored</span>
              </p>
              <div className="max-h-56 overflow-y-auto rounded-[12px] border border-line">
                <table className="w-full text-left text-[13px]">
                  <thead className="sticky top-0 bg-surface2 text-[11px] uppercase tracking-[0.07em] text-t5">
                    <tr><th scope="col" className="px-3 py-2 font-semibold">What</th><th scope="col" className="px-3 py-2 text-right font-semibold">Records</th></tr>
                  </thead>
                  <tbody>
                    {Object.entries(preview.counts).filter(([, n]) => n > 0).map(([table, count]) => (
                      <tr key={table} className="border-t border-line2"><td className="px-3 py-1.5">{tableLabel(table)}</td><td className="px-3 py-1.5 text-right tabular-nums">{count}</td></tr>
                    ))}
                    {totalPreview === 0 && <tr><td colSpan={2} className="px-3 py-3 text-t5">This backup holds no records.</td></tr>}
                  </tbody>
                </table>
              </div>
              {preview.omitted.length > 0 && (
                <p className="text-[12.5px] text-amber">Missing from this backup: {preview.omitted.map(tableLabel).join(", ")}.</p>
              )}
              {preview.warnings.map((warning) => <p key={warning} className="text-[12.5px] text-amber">{warning}</p>)}
              {!preview.empty && (
                <p className="rounded-[12px] bg-am13 px-3 py-2 text-[13px] text-foreground">
                  Restore only works into an empty workspace. Download a backup of what you have, then reset it below, before restoring.
                </p>
              )}
              <div className="mt-auto">
                <button type="button" onClick={handleRestore} disabled={!preview.empty || pending} className={primaryButton}>
                  <Upload size={15} /> Confirm restore
                </button>
              </div>
            </div>
          )}

          {restored && (
            <p role="status" className="flex items-center gap-1.5 text-[13.5px] text-green">
              <CheckCircle2 size={15} /> Restored {Object.values(restored).reduce((total, count) => total + count, 0)} records.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
