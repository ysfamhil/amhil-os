"use client";

import { useSyncExternalStore } from "react";
import { LAST_BACKUP_KEY } from "@/lib/workspace-tables";

/*
 * When this browser last downloaded a full backup. Kept in localStorage only: another browser or device has
 * its own (or none), and clearing site data forgets it. The page says so wherever it shows the date.
 */

const EVENT = "amhil-last-backup-change";

function read(): string | null {
  try {
    return localStorage.getItem(LAST_BACKUP_KEY);
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener(EVENT, onChange);
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** The ISO time of the last full backup downloaded in this browser, null if none, undefined while rendering on the server. */
export function useLastBackup(): string | null | undefined {
  return useSyncExternalStore(subscribe, read, () => undefined);
}

export function rememberBackup(at: Date = new Date()) {
  try {
    localStorage.setItem(LAST_BACKUP_KEY, at.toISOString());
  } catch {
    /* private mode: nothing to remember */
  }
  window.dispatchEvent(new Event(EVENT));
}
