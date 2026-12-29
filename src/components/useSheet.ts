import { useRef, useState, type MouseEvent, type PointerEvent } from "react";
import { isPageZoomed } from "./pageZoom";

const DRAG_THRESHOLD = 6;
/** A flick, in pixels a millisecond, counts even when it is short. */
const FLICK = 0.5;
const SWIPE = 60;

interface Options {
  onClose: () => void;
  onPrevious?: () => void;
  onNext?: () => void;
}

/** Drags a sheet between its two heights, or closed, and swipes sideways through what it shows. */
export function useSheet({ onClose, onPrevious, onNext }: Options) {
  const sheet = useRef<HTMLDivElement>(null);
  const [tall, setTall] = useState(false);
  const start = useRef<{ y: number; time: number; height: number; moved: boolean } | null>(null);
  const dragged = useRef(false);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const settle = (event: PointerEvent, cancelled: boolean) => {
    const from = start.current;
    start.current = null;
    if (!from?.moved || !sheet.current) return;
    const { style, offsetHeight, parentElement } = sheet.current;
    style.height = "";
    style.transition = "";
    if (cancelled) return;
    const low = parentElement!.offsetHeight;
    const speed = (event.clientY - from.y) / Math.max(1, event.timeStamp - from.time);
    if (offsetHeight < low * 0.6 || (!tall && speed > FLICK)) return onClose();
    setTall(speed < -FLICK || (speed < FLICK && offsetHeight > (low + window.innerHeight) / 2));
  };

  const drag = {
    onPointerDown: (event: PointerEvent) => {
      dragged.current = false;
      // Beside the view, on a larger screen, there is nothing to drag.
      if (!sheet.current || isPageZoomed() || getComputedStyle(sheet.current).position !== "absolute") return;
      start.current = { y: event.clientY, time: event.timeStamp, height: sheet.current.offsetHeight, moved: false };
    },
    onPointerMove: (event: PointerEvent) => {
      const from = start.current;
      if (!from || !sheet.current) return;
      const by = event.clientY - from.y;
      if (!from.moved && Math.abs(by) < DRAG_THRESHOLD) return;
      if (!from.moved) event.currentTarget.setPointerCapture(event.pointerId);
      from.moved = dragged.current = true;
      sheet.current.style.transition = "none";
      sheet.current.style.height = `${from.height - by}px`;
    },
    onPointerUp: (event: PointerEvent) => settle(event, false),
    onPointerCancel: (event: PointerEvent) => settle(event, true),
    // A drag that ends on a button must not also press it.
    onClickCapture: (event: MouseEvent) => {
      if (dragged.current) event.stopPropagation();
      dragged.current = false;
    },
  };

  const swipe = {
    onPointerDown: (event: PointerEvent) => {
      touch.current = event.pointerType === "touch" && event.isPrimary && !isPageZoomed() ? { x: event.clientX, y: event.clientY } : null;
    },
    onPointerUp: (event: PointerEvent) => {
      if (!touch.current || !event.isPrimary) return;
      const across = event.clientX - touch.current.x;
      const down = event.clientY - touch.current.y;
      touch.current = null;
      if (Math.abs(across) > SWIPE && Math.abs(across) > 2 * Math.abs(down)) (across < 0 ? onNext : onPrevious)?.();
    },
    onPointerCancel: () => { touch.current = null; },
  };

  return { sheet, tall, toggle: () => setTall(!tall), drag, swipe };
}
