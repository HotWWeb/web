import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { clampView, wholeView } from "@/timeline/layout";
import type { Range } from "@/timeline/placement";

const ANIMATION_MS = 380;
/** The room for half a mark at each end of the timeline, in pixels. */
const EDGE = 18;

const onResize = (notify: () => void) => {
  window.addEventListener("resize", notify);
  return () => window.removeEventListener("resize", notify);
};

/** The same room as a share of the view. It is a little less on screen, because the names are beside the timeline. */
export const useEdgeMargin = () => useSyncExternalStore(onResize, () => EDGE / Math.max(320, window.innerWidth), () => EDGE / 1280);

/** The part of the timeline in view. `jump` moves at once, `glide` animates there. Both can move to new limits. */
export function useTimelineView(limits: Range, margin: number) {
  /** Nothing while all the years are in view, so that they still fit when the window changes size. */
  const [moved, setMoved] = useState<Range | null>(null);
  const current = useRef<Range | null>(null);
  /** Where the view is heading, so a glide that interrupts another builds on where that one was going. */
  const target = useRef<Range | null>(null);
  const frame = useRef(0);

  const show = useCallback((next: Range | null) => {
    current.current = next;
    setMoved(next);
  }, []);

  const settle = useCallback((next: Range, within: Range) => {
    const whole = wholeView(within, margin);
    target.current = next.end - next.start < (whole.end - whole.start) * 0.9999 ? next : null;
    show(target.current);
  }, [margin, show]);

  const jump = useCallback((change: (view: Range) => Range, within = limits) => {
    cancelAnimationFrame(frame.current);
    settle(clampView(change(current.current ?? wholeView(limits, margin)), within, margin), within);
  }, [limits, margin, settle]);

  const glide = useCallback((change: (view: Range) => Range, within = limits) => {
    cancelAnimationFrame(frame.current);
    const from = current.current ?? wholeView(limits, margin);
    const to = clampView(change(target.current ?? from), within, margin);
    target.current = to;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return settle(to, within);
    const began = performance.now();
    const step = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - began) / ANIMATION_MS));
      const eased = 1 - (1 - progress) ** 3;
      if (progress === 1) return settle(to, within);
      show({ start: from.start + (to.start - from.start) * eased, end: from.end + (to.end - from.end) * eased });
      frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);
  }, [limits, margin, settle, show]);

  useEffect(() => () => cancelAnimationFrame(frame.current), []);

  return { view: moved ?? wholeView(limits, margin), jump, glide };
}
