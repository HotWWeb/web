import { useEffect, useRef, type ReactNode } from "react";
import { useSheet } from "./useSheet";
import styles from "./EventPanel.module.css";

interface Props {
  label: string;
  /** Colours the panel. */
  tradition?: string;
  person?: number;
  /** What it is about. It starts from the top again when this changes. */
  subject?: string;
  /** Whether there are others to step through. */
  steps?: { onPrevious?: () => void; onNext?: () => void };
  onClose: () => void;
  children: ReactNode;
}

/** Details beside the view. On a small screen they are a sheet, to drag up for more or down to close. */
export function Panel({ label, tradition, person, subject, steps, onClose, children }: Props) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [subject]);
  const { sheet, tall, toggle, drag, swipe } = useSheet({ onClose, ...steps });

  return (
    <aside className={styles.panel} aria-label={label} data-tradition={tradition} data-person={person}>
      <div ref={sheet} className={styles.sheet} data-tall={tall}>
        <div className={styles.top} {...drag}>
          <button type="button" className={styles.grip} aria-label={tall ? "Show less" : "Show more"} aria-expanded={tall} onClick={toggle} />
          <div className={styles.bar}>
            {steps && <button type="button" onClick={steps.onPrevious} disabled={!steps.onPrevious}>Previous</button>}
            {steps && <button type="button" onClick={steps.onNext} disabled={!steps.onNext}>Next</button>}
            <button type="button" className={styles.close} onClick={onClose}>Close</button>
          </div>
        </div>
        <div ref={body} className={styles.body} aria-live={steps && "polite"} {...swipe}>{children}</div>
      </div>
    </aside>
  );
}
