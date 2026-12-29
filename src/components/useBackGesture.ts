import { useEffect, useEffectEvent } from "react";

interface Watcher {
  onclose: (() => void) | null;
  destroy: () => void;
}

/** Not in every browser, or in TypeScript's own types. */
const watcherType = () => (window as { CloseWatcher?: new () => Watcher }).CloseWatcher;

/** While active, the back gesture or Escape goes back a step here, and does not leave the site. */
export function useBackGesture(active: boolean, onBack: () => void) {
  const goBack = useEffectEvent(onBack);
  useEffect(() => {
    const Type = watcherType();
    if (!active || !Type) return;
    let watcher: Watcher;
    const watch = () => {
      watcher = new Type();
      watcher.onclose = () => {
        goBack();
        watch();
      };
    };
    watch();
    return () => {
      watcher.onclose = null;
      watcher.destroy();
    };
  }, [active]);
}
