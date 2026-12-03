"use client";

import { useEffect, useRef } from "react";
import { money } from "./finance-format";

/**
 * An amount that counts up when it first appears. The final figure is rendered on the server, so it is right
 * without JavaScript and for screen readers; the animation only rewrites the visible text.
 */
export function MoneyUp({ value, sign = false, duration = 950 }: { value: number; sign?: boolean; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const show = (n: number) => `${sign && n > 0 ? "+" : ""}${money(n)}`;

  useEffect(() => {
    const el = ref.current;
    if (!el || value === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const text = (n: number) => `${sign && n > 0 ? "+" : ""}${money(n)}`;
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      el.textContent = text(value * (1 - Math.pow(1 - t, 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    el.textContent = text(0);
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      el.textContent = text(value);
    };
  }, [value, sign, duration]);

  return <span ref={ref}>{show(value)}</span>;
}
