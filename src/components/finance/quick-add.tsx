"use client";

import { useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import clsx from "clsx";
import { Check, Loader2, Repeat2, Sparkles, Zap } from "lucide-react";
import { Modal } from "@/components/ui/modal";
import { createExpense } from "@/lib/actions/expenses";
import { createIncome } from "@/lib/actions/income";
import { EXPENSE_TAGS } from "@/lib/tags";
import { guessTag, parseQuickEntry, sameTagThisWeek, type ExpenseLite } from "@/lib/finance-insights";
import { money, tagColor } from "./finance-format";

const ordinal = (n: number) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? "th" : ["th", "st", "nd", "rd"][n % 10] ?? "th"}`;

/**
 * Add an expense (or income, with a leading +) in one line: "120 cafe". The tag is guessed from past entries
 * and can be changed with one tap; recent expenses can be repeated. Saving uses the same actions as the forms.
 */
export function QuickAdd({ history, today }: { history: ExpenseLite[]; today: string }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<string | null>(null);
  const [kind, setKind] = useState<"auto" | "expense" | "income">("auto");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<{ text: string; key: number } | null>(null);
  const [added, setAdded] = useState<ExpenseLite[]>([]);

  const parsed = parseQuickEntry(text);
  const isIncome = kind === "income" || (kind === "auto" && Boolean(parsed?.income));
  const guess = parsed && !isIncome ? guessTag(parsed.description, history) : null;
  const tag = picked ?? guess;

  const repeats = useMemo(() => {
    const seen = new Set<string>();
    const out: ExpenseLite[] = [];
    for (const e of history) {
      const key = `${e.amount}|${(e.description ?? "").toLowerCase()}`;
      if (!e.description || seen.has(key)) continue;
      seen.add(key);
      out.push(e);
      if (out.length === 4) break;
    }
    return out;
  }, [history]);

  function reset() {
    setText("");
    setPicked(null);
    setKind("auto");
    setError(null);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!parsed || pending) return;
    setError(null);
    setPending(true);
    try {
      const description = parsed.description || null;
      if (isIncome) {
        await createIncome({ amount: parsed.amount, description, status: "Paid", date: today });
        const text = `+${money(parsed.amount)} MAD income saved. Nice.`;
        setSaved((s) => ({ text, key: (s?.key ?? 0) + 1 }));
      } else {
        await createExpense({ amount: parsed.amount, description, category: tag, date: today });
        const entry: ExpenseLite = { id: `new-${added.length}`, amount: parsed.amount, date: today, category: tag, description };
        const nth = sameTagThisWeek([...history, ...added, entry], tag, today);
        setAdded((a) => [...a, entry]);
        const text = `${money(parsed.amount)} MAD saved${tag ? ` to ${tag}` : ""}. ${nth > 1 ? `That's your ${ordinal(nth)} ${tag ?? "untagged"} expense this week.` : "First one this week."}`;
        setSaved((s) => ({ text, key: (s?.key ?? 0) + 1 }));
      }
      reset();
      router.refresh();
      inputRef.current?.focus();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save that entry.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSaved(null);
          setOpen(true);
        }}
        className="inline-flex h-9 items-center gap-1.5 rounded-[11px] bg-accent px-3 text-[13px] font-semibold text-on-accent shadow-card transition-[opacity,transform] hover:-translate-y-px hover:opacity-95"
      >
        <Zap size={15} aria-hidden="true" /> Quick add
      </button>

      <Modal
        open={open}
        onClose={() => {
          if (pending) return;
          setOpen(false);
          reset();
        }}
        title="Quick add"
        size="sm"
      >
        <form onSubmit={submit} className="flex flex-col gap-3">
          <label htmlFor="quick-entry" className="text-[13px] text-t4">
            Type an amount and what it was for. Start with <b className="font-semibold text-foreground">+</b> for income.
          </label>
          <input
            ref={inputRef}
            id="quick-entry"
            autoFocus
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setSaved(null);
            }}
            placeholder="120 cafe"
            autoComplete="off"
            className="h-14 w-full rounded-[14px] border border-line3 bg-background px-4 text-[20px] font-semibold tracking-[-0.02em] placeholder:font-normal placeholder:text-t8 focus:border-[var(--accent-ink)]"
          />

          {parsed ? (
            <div className="flex flex-col gap-2.5 rounded-[14px] border border-line bg-surface2 p-3">
              <div className="flex flex-wrap items-center gap-2 text-[13px]">
                <span role="radiogroup" aria-label="Kind" className="inline-flex rounded-[9px] border border-line3 p-0.5">
                  {(["expense", "income"] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      role="radio"
                      aria-checked={(k === "income") === isIncome}
                      onClick={() => setKind(k)}
                      className={clsx("rounded-[7px] px-2 py-0.5 text-[12px] font-semibold capitalize", (k === "income") === isIncome ? (k === "income" ? "bg-[var(--g12)] text-green" : "bg-r13 text-red") : "text-t5")}
                    >
                      {k}
                    </button>
                  ))}
                </span>
                <b className={clsx("text-[15px] font-semibold tabular-nums", isIncome ? "text-green" : "text-foreground")}>
                  {isIncome ? "+" : "−"}
                  {money(parsed.amount)} MAD
                </b>
                <span className="min-w-0 truncate text-t4">{parsed.description || "no description"}</span>
              </div>
              {!isIncome && (
                <div>
                  <p className="mb-1.5 flex items-center gap-1 text-[12px] text-t5">
                    {guess && !picked ? (
                      <>
                        <Sparkles size={12} aria-hidden="true" className="text-[var(--accent-ink)]" /> Guessed from your past entries
                      </>
                    ) : (
                      "Tag"
                    )}
                  </p>
                  <div role="radiogroup" aria-label="Tag" className="flex flex-wrap gap-1.5">
                    {EXPENSE_TAGS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        role="radio"
                        aria-checked={tag === t}
                        onClick={() => setPicked(tag === t ? null : t)}
                        className={clsx(
                          "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors",
                          tag === t ? "border-transparent bg-foreground text-background" : "border-line3 text-t3 hover:bg-surface3"
                        )}
                      >
                        <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: tagColor(t) }} />
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            repeats.length > 0 && (
              <div>
                <p className="mb-1.5 flex items-center gap-1 text-[12px] text-t5">
                  <Repeat2 size={12} aria-hidden="true" /> Repeat a recent one
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {repeats.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => {
                        setText(`${r.amount} ${r.description}`);
                        setPicked(r.category && r.category !== "Other" ? r.category : null);
                        setSaved(null);
                        inputRef.current?.focus();
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line3 px-2.5 py-1 text-[12px] text-t3 transition-colors hover:bg-surface3 hover:text-foreground"
                    >
                      <b className="font-semibold tabular-nums text-foreground">{money(r.amount)}</b> {r.description}
                    </button>
                  ))}
                </div>
              </div>
            )
          )}

          {saved && (
            <p key={saved.key} role="status" className="flex items-center gap-2 rounded-[12px] bg-[var(--g12)] px-3 py-2 text-[13px] font-medium text-green">
              <Check size={15} aria-hidden="true" /> {saved.text}
            </p>
          )}
          {error && <p role="alert" className="text-[13px] text-red">{error}</p>}

          <div className="mt-1 flex items-center justify-between gap-3">
            <span className="text-[12px] text-t6">Dated today. Edit details later in the list.</span>
            <button
              type="submit"
              disabled={!parsed || pending}
              className="inline-flex h-10 items-center gap-1.5 rounded-[12px] bg-accent px-4 text-[13.5px] font-semibold text-on-accent transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-40"
            >
              {pending ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Save
            </button>
          </div>
        </form>
      </Modal>
    </>
  );
}
