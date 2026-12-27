import { formatDate } from "@/timeline/dates";
import type { PlaceEvents } from "@/timeline/map";
import type { TimelineEvent } from "@/timeline/types";
import styles from "./EventPanel.module.css";

interface Props {
  group: PlaceEvents;
  onSelect: (event: TimelineEvent) => void;
  onClose: () => void;
}

export function PlacePanel({ group: { place, events }, onSelect, onClose }: Props) {
  return (
    <aside className={styles.panel} aria-label="Events at this place">
      <div className={styles.bar}>
        <button type="button" className={styles.close} onClick={onClose}>Close</button>
      </div>
      <div className={styles.body}>
        <h2>{place.name}</h2>
        <p className={styles.note}>{events.length === 1 ? "1 event" : `${events.length} events`}</p>
        <ol className={styles.events}>
          {events.map((event) => (
            <li key={event.id}>
              <button type="button" onClick={() => onSelect(event)}>
                <strong>{event.title}</strong>
                <small>{formatDate(event.date)}</small>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </aside>
  );
}
