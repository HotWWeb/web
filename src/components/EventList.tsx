import { formatDate } from "@/timeline/dates";
import type { Lane } from "@/timeline/placement";
import type { TimelineEvent } from "@/timeline/types";
import styles from "./EventList.module.css";

interface Props {
  lanes: Lane[];
  traditionNames: ReadonlyMap<string, string>;
  /** Ids of the events that pass the filters. */
  visible: ReadonlySet<string>;
  selectedId: string | null;
  onSelect: (event: TimelineEvent) => void;
}

export function EventList({ lanes, traditionNames, visible, selectedId, onSelect }: Props) {
  return (
    <div className={styles.list}>
      {lanes.map((lane) => {
        const byEra = Map.groupBy(lane.events.filter(({ event }) => visible.has(event.id)), ({ era }) => era);
        const present = lane.eras.filter(({ era }) => byEra.has(era.id));
        if (!present.length) return null;
        return (
          <section key={lane.tradition} data-tradition={lane.tradition}>
            <h2>{traditionNames.get(lane.tradition) ?? lane.tradition}</h2>
            {present.map(({ era }) => (
              <section key={era.id} className={styles.era}>
                <h3>{era.name}</h3>
                <ol>
                  {byEra.get(era.id)!.map(({ event }) => (
                    <li key={event.id}>
                      <button type="button" aria-pressed={event.id === selectedId} onClick={() => onSelect(event)}>
                        <span className={styles.date}>{formatDate(event.date)}</span>
                        <span>
                          <strong>{event.title}</strong>
                          <span className={styles.summary}>{event.summary}</span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ol>
              </section>
            ))}
          </section>
        );
      })}
    </div>
  );
}
