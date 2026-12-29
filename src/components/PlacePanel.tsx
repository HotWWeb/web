import { formatDate } from "@/timeline/dates";
import type { PlaceEvents } from "@/timeline/map";
import type { TimelineEvent } from "@/timeline/types";
import { Panel } from "./Panel";
import styles from "./EventPanel.module.css";

interface Props {
  group: PlaceEvents;
  onSelect: (event: TimelineEvent) => void;
  onClose: () => void;
}

export function PlacePanel({ group: { place, events }, onSelect, onClose }: Props) {
  return (
    <Panel label="Events at this place" subject={place.id} onClose={onClose}>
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
    </Panel>
  );
}
