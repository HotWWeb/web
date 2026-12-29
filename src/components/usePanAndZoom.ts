import { useEffect, type RefObject } from "react";
import { toPosition, zoomView } from "@/timeline/layout";
import type { Range } from "@/timeline/placement";
import { isPageZoomed } from "./pageZoom";

const DRAG_THRESHOLD = 5;
/** How long a flicked timeline keeps moving, and the speeds, in pixels a millisecond, at which that starts and stops. */
const GLIDE_MS = 325;
const FLICK = 0.25;
const STOPPED = 0.02;
/** A finger that rests this long before lifting is not a flick. */
const REST_MS = 60;

/** Works on the part of an element right of its names, if they are beside it. Drag or scroll sideways to move; pinch, or Ctrl/⌘ and scroll, to zoom. Vertical scrolling is left alone, and so is everything while the page is magnified, so that it can be put back. */
export function usePanAndZoom(ref: RefObject<HTMLElement | null>, jump: (change: (view: Range) => Range) => void, gutter: number) {
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const pointers = new Map<number, number>();
    let travelled = 0;
    let dragging = false;
    let speed = 0;
    let movedAt = 0;
    let coasting = 0;

    const localX = (clientX: number) => clientX - element.getBoundingClientRect().left - gutter;
    const width = () => element.clientWidth - gutter;
    const pan = (pixels: number) =>
      jump((view) => {
        const shift = (pixels / width()) * (view.end - view.start);
        return { start: view.start - shift, end: view.end - shift };
      });
    const zoom = (factor: number, x: number) =>
      jump((view) => zoomView(view, factor, toPosition({ view, width: width() }, x)));

    const coast = () => {
      let last = performance.now();
      const step = (now: number) => {
        const passed = Math.max(0, now - last);
        last = now;
        pan(speed * passed);
        speed *= Math.exp(-passed / GLIDE_MS);
        coasting = Math.abs(speed) > STOPPED ? requestAnimationFrame(step) : 0;
      };
      coasting = requestAnimationFrame(step);
    };
    const stop = () => {
      cancelAnimationFrame(coasting);
      const wasCoasting = coasting > 0;
      coasting = 0;
      speed = 0;
      return wasCoasting;
    };

    const onWheel = (event: WheelEvent) => {
      stop();
      if (isPageZoomed()) return;
      if (event.ctrlKey || event.metaKey) {
        event.preventDefault();
        zoom(Math.exp(-Math.max(-60, Math.min(60, event.deltaY)) * 0.01), localX(event.clientX));
        return;
      }
      const sideways = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
      if (Math.abs(sideways) > Math.abs(event.shiftKey ? 0 : event.deltaY)) {
        event.preventDefault();
        pan(-sideways);
      }
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse" ? event.button !== 0 : isPageZoomed()) return;
      if (!pointers.size) {
        travelled = 0;
        // A tap that stops a moving timeline does nothing else.
        dragging = stop();
      }
      pointers.set(event.pointerId, localX(event.clientX));
    };
    const onPointerMove = (event: PointerEvent) => {
      const before = pointers.get(event.pointerId);
      if (before === undefined) return;
      const x = localX(event.clientX);
      pointers.set(event.pointerId, x);
      travelled += Math.abs(x - before);
      if (!dragging && travelled < DRAG_THRESHOLD && pointers.size === 1) return;
      if (!dragging) {
        dragging = true;
        for (const id of pointers.keys()) element.setPointerCapture(id);
      }
      const other = [...pointers].find(([id]) => id !== event.pointerId)?.[1];
      if (other === undefined) {
        const passed = Math.max(1, event.timeStamp - movedAt);
        speed = movedAt && passed < REST_MS ? 0.7 * ((x - before) / passed) + 0.3 * speed : 0;
        movedAt = event.timeStamp;
        return pan(x - before);
      }
      speed = 0;
      const gap = Math.max(20, Math.abs(before - other));
      zoom(Math.max(20, Math.abs(x - other)) / gap, (x + other) / 2);
      pan((x - before) / 2);
    };
    const onPointerEnd = (event: PointerEvent) => {
      if (!pointers.delete(event.pointerId) || pointers.size) return;
      const flicked = event.type === "pointerup" && event.pointerType === "touch" && event.timeStamp - movedAt < REST_MS && Math.abs(speed) > FLICK;
      if (flicked && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) coast();
    };
    // A drag that ends on an event must not also open it.
    const onClick = (event: MouseEvent) => {
      if (!dragging) return;
      dragging = false;
      event.stopPropagation();
      event.preventDefault();
    };

    element.addEventListener("wheel", onWheel, { passive: false });
    element.addEventListener("pointerdown", onPointerDown);
    element.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerEnd);
    window.addEventListener("pointercancel", onPointerEnd);
    element.addEventListener("click", onClick, true);
    return () => {
      stop();
      element.removeEventListener("wheel", onWheel);
      element.removeEventListener("pointerdown", onPointerDown);
      element.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerEnd);
      window.removeEventListener("pointercancel", onPointerEnd);
      element.removeEventListener("click", onClick, true);
    };
  }, [ref, jump, gutter]);
}
