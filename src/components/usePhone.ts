import { useSyncExternalStore } from "react";

/** A phone held upright. The styles use the same size. */
const PHONE = "(max-width: 700px) and (min-height: 501px)";

const subscribe = (notify: () => void) => {
  const media = window.matchMedia(PHONE);
  media.addEventListener("change", notify);
  return () => media.removeEventListener("change", notify);
};

/** Whether the names go inside the bands, and an open tradition fills the screen. */
export const usePhone = () => useSyncExternalStore(subscribe, () => window.matchMedia(PHONE).matches, () => false);
