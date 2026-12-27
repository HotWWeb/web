import { formatDate } from "@/timeline/dates";
import type { Scale } from "@/timeline/layout";
import type { PlacedSpan } from "@/timeline/placement";
import type { TimelineEvent } from "@/timeline/types";
import { onScreen, rangeBox } from "./laneGeometry";
import styles from "./Timeline.module.css";

interface Props {
  span: PlacedSpan;
  scale: Scale;
  top: number;
  /** Too low for a name. */
  slim?: boolean;
  /** The tradition telling it, when that is not the one whose line it is on. */
  teller?: string;
  /** Who else tells it. */
  also?: string;
  selected: boolean;
  onSelect: (event: TimelineEvent) => void;
}

/** Something that lasted, such as a reign or a dynasty. */
export function SpanBar({ span, scale, top, slim, teller, also, selected, onSelect }: Props) {
  const { event } = span;
  const { from, to, style } = rangeBox(scale, span);
  if (!onScreen(scale, from, to)) return null;
  const named = !slim && to - from > 34;
  const text = `${event.title}, ${formatDate(event.date)}${also ? `\n${also}` : ""}`;
  return (
    <button
      type="button"
      className={styles.span}
      data-tradition={teller}
      data-selected={selected}
      data-slim={slim}
      data-traditional={event.date.precision === "traditional"}
      data-tip={text}
      aria-label={text}
      style={{ ...style, paddingLeft: style.paddingLeft + (named ? 7 : 0), top }}
      onClick={() => onSelect(event)}
    >
      {named && event.title}
    </button>
  );
}
