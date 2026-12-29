import { useEffect, useState, type RefObject } from "react";

/** The size before the browser has measured the element, used for the first render. */
export const INITIAL = { width: 1200, height: 560 };

export function useElementSize(ref: RefObject<HTMLElement | null>) {
  const [size, setSize] = useState(INITIAL);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      if (width && height) setSize({ width, height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [ref]);
  return size;
}
