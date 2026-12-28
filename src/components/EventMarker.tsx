import { formatDate } from "@/timeline/dates";
import type { Marker } from "@/timeline/layout";
import type { Range } from "@/timeline/placement";
import type { TimelineEvent } from "@/timeline/types";
import { clusterRange, describeCluster, nameCluster } from "./laneGeometry";
import styles from "./Timeline.module.css";

interface Props {
  marker: Marker;
  /** The middle of the marker, from the top. */
  y: number;
  /** Whether it is a tradition's story of the beginning. */
  dawn?: boolean;
  /** The tradition telling it, when that is not the one whose line it is on. */
  teller?: string;
  /** The other tradition it belongs to as much, on a line between two bands. */
  partner?: string;
  /** Who else tells it. */
  also?: string;
  selectedId: string | null;
  onSelect: (event: TimelineEvent) => void;
  onZoomTo: (range: Range) => void;
}

/** One event, or a count of events too close to tell apart, which zooms in on them. */
export function EventMarker({ marker, y, dawn, teller, partner, also, selectedId, onSelect, onZoomTo }: Props) {
  const [{ event }] = marker.points;
  const cluster = marker.points.length > 1;
  const text = cluster ? describeCluster(marker.points) : dawn ? `Dawn of time: ${event.title}${also ? `\n${also}` : ""}` : `${event.title}, ${formatDate(event.date)}${also ? `\n${also}` : ""}`;
  const names = nameCluster(marker.points);
  return (
    <button
      type="button"
      className={styles.marker}
      data-tradition={teller}
      data-precision={cluster ? "cluster" : dawn ? "dawn" : event.date.precision}
      data-selected={marker.points.some((point) => point.event.id === selectedId)}
      data-tip={cluster ? `${text}\n${names}` : text}
      aria-label={cluster ? `${text}. Zoom in. ${names}` : text}
      style={{ left: marker.x, top: y }}
      onClick={() => (cluster ? onZoomTo(clusterRange(marker)) : onSelect(event))}
    >
      <span>{partner && <i data-tradition={partner} />}{cluster && marker.points.length}</span>
    </button>
  );
}
