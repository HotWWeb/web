import { useEffect, useSyncExternalStore } from "react";

/** Whether the whole page is magnified by a pinch, which is not the timeline's own zoom. */
export const isPageZoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;

const subscribe = (notify: () => void) => {
  window.visualViewport?.addEventListener("resize", notify);
  return () => window.visualViewport?.removeEventListener("resize", notify);
};

export const usePageZoomed = () => useSyncExternalStore(subscribe, isPageZoomed, () => false);

/** On a phone's layout, keeps a trackpad pinch on the bars from magnifying the page, as the styles do for fingers. */
export function useSteadyBars(phone: boolean) {
  useEffect(() => {
    if (!phone) return;
    const onWheel = (event: WheelEvent) => {
      const onBar = event.target instanceof Element && event.target.closest("[data-bar]") && !event.target.closest(":popover-open");
      if (event.ctrlKey && onBar && !isPageZoomed()) event.preventDefault();
    };
    window.addEventListener("wheel", onWheel, { passive: false });
    return () => window.removeEventListener("wheel", onWheel);
  }, [phone]);
}
