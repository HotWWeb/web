import { useCallback, useEffect, useRef, useState } from "react";
import { clampView } from "@/timeline/layout";
import type { Range } from "@/timeline/placement";

const ANIMATION_MS = 380;

/** The part of the timeline in view. `jump` moves at once, `glide` animates there. */
export function useTimelineView(limits: Range) {
  const [view, setView] = useState(limits);
  const current = useRef(limits);
  /** Where the view is heading, so a glide that interrupts another builds on where that one was going. */
  const target = useRef(limits);
  const frame = useRef(0);

  const show = useCallback((next: Range) => {
    current.current = clampView(next, limits);
    setView(current.current);
  }, [limits]);

  const jump = useCallback((change: (view: Range) => Range) => {
    cancelAnimationFrame(frame.current);
    show(change(current.current));
    target.current = current.current;
  }, [show]);

  const glide = useCallback((change: (view: Range) => Range) => {
    cancelAnimationFrame(frame.current);
    const from = current.current;
    const to = clampView(change(target.current), limits);
    target.current = to;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return show(to);
    const began = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - began) / ANIMATION_MS));
      const eased = 1 - (1 - progress) ** 3;
      show({ start: from.start + (to.start - from.start) * eased, end: from.end + (to.end - from.end) * eased });
      if (progress < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, [limits, show]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  return { view, jump, glide };
}
