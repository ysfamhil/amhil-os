/* Shared classes for the Settings and Data & Backup cards: the app's tokens, so both themes work. */

export const settingsInput =
  "h-11 w-full min-w-0 rounded-[12px] border border-line3 bg-background px-3.5 text-[14px] text-foreground outline-none transition-[border-color,box-shadow] placeholder:text-t7 hover:border-line4 focus:border-[var(--accent-ink)] focus:ring-4 focus:ring-[var(--a16)] disabled:cursor-not-allowed disabled:opacity-60";

export const settingsLabel = "text-[13px] font-medium text-t3";

export const primaryButton =
  "inline-flex h-10 items-center justify-center gap-2 rounded-[11px] bg-accent px-4 text-[13.5px] font-semibold text-on-accent transition-colors hover:bg-accent-hi disabled:cursor-not-allowed disabled:opacity-50";

export const dangerButton =
  "inline-flex h-10 items-center justify-center gap-2 rounded-[11px] border border-[color-mix(in_srgb,var(--red)_40%,transparent)] px-4 text-[13.5px] font-semibold text-red transition-colors hover:bg-r13 disabled:cursor-not-allowed disabled:opacity-50";
