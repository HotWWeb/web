import { useMemo } from "react";
import { formatDate } from "@/timeline/dates";
import type { Era, Named, TimelineEvent } from "@/timeline/types";
import styles from "./EventList.module.css";

interface Props {
  /** In story order. */
  events: TimelineEvent[];
  eras: Era[];
  traditions: Named[];
  selectedId: string | null;
  onSelect: (event: TimelineEvent) => void;
}

export function EventList({ events, eras, traditions, selectedId, onSelect }: Props) {
  const byEra = useMemo(() => Map.groupBy(events, (event) => event.era), [events]);
  return (
    <div className={styles.list}>
      {traditions.map((tradition) => {
        const present = eras.filter((era) => era.tradition === tradition.id && byEra.has(era.id));
        if (!present.length) return null;
        return (
          <section key={tradition.id} data-tradition={tradition.id}>
            <h2>{tradition.name}</h2>
            {present.map((era) => (
              <section key={era.id} className={styles.era}>
                <h3>{era.name}</h3>
                <ol>
                  {byEra.get(era.id)!.map((event) => (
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
