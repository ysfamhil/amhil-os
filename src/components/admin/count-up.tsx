"use client";

import { useEffect, useRef } from "react";

/**
 * A number that counts up from zero when it first appears. The final value is rendered on the server, so
 * the figure is right without JavaScript and for screen readers; the animation only rewrites the visible text.
 */
export function CountUp({ value, duration = 900, suffix = "" }: { value: number; duration?: number; suffix?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || value === 0 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const show = (n: number) => `${n}${suffix}`;
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = show(Math.round(value * eased));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    el.textContent = show(0);
    frame = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(frame);
      el.textContent = show(value);
    };
  }, [value, duration, suffix]);

  return (
    // Keyed by the value, so when it changes React swaps in a fresh element instead of updating text this rewrote.
    <span key={`${value}${suffix}`} ref={ref} className="tabular-nums">
      {`${value}${suffix}`}
    </span>
  );
}
