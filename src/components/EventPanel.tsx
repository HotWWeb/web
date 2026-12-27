import { useEffect, useRef } from "react";
import { formatDate } from "@/timeline/dates";
import type { DatePrecision, LocationCertainty, TimelineEvent } from "@/timeline/types";
import styles from "./EventPanel.module.css";

const PRECISION_NOTES: Record<DatePrecision, string> = {
  exact: "Well-attested date",
  approximate: "Approximate date",
  traditional: "Traditional date, resting on scripture or religious tradition without firm outside evidence",
  undated: "No agreed date, so it is placed by its order in the story",
};

const CERTAINTY_NOTES: Record<LocationCertainty, string> = {
  known: "known site",
  traditional: "traditional or disputed site",
  approximate: "approximate area",
};

interface Props {
  event: TimelineEvent;
  names: { era: string; region: string; traditions: string[]; works: ReadonlyMap<string, string>; places: ReadonlyMap<string, string> };
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
  /** Left out when the event is not on the map, or the map is already showing. */
  onShowMap?: () => void;
}

export function EventPanel({ event, names, onPrevious, onNext, onClose, onShowMap }: Props) {
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [event.id]);

  return (
    <aside className={styles.panel} aria-label="Event details" data-tradition={event.traditions[0]}>
      <div className={styles.bar}>
        <button type="button" onClick={onPrevious} disabled={!onPrevious}>Previous</button>
        <button type="button" onClick={onNext} disabled={!onNext}>Next</button>
        <button type="button" className={styles.close} onClick={onClose}>Close</button>
      </div>
      <div ref={body} className={styles.body} aria-live="polite">
        <p className={styles.date}>{formatDate(event.date)}</p>
        <h2>{event.title}</h2>
        <p>{event.summary}</p>
        {event.note && <p className={styles.note}>{event.note}</p>}
        {onShowMap && <button type="button" className={styles.mapLink} onClick={onShowMap}>Show on map</button>}
        <dl>
          <dt>Date</dt>
          <dd>{PRECISION_NOTES[event.date.precision]}</dd>
          <dt>Place</dt>
          <dd>{event.place ? `${event.place} (${names.region})` : names.region}</dd>
          <dt>On the map</dt>
          {!event.locations?.length && <dd>Not shown, because no location is known</dd>}
          {event.locations?.map(({ place, certainty }, i) => (
            <dd key={i}>
              {event.route && `${i + 1}. `}{names.places.get(place)}
              <small>{CERTAINTY_NOTES[certainty]}</small>
            </dd>
          ))}
          <dt>Era</dt>
          <dd>{names.era}</dd>
          <dt>{names.traditions.length > 1 ? "Traditions" : "Tradition"}</dt>
          <dd>{names.traditions.join(", ")}</dd>
          <dt>{event.sources.length > 1 ? "Sources" : "Source"}</dt>
          {event.sources.map(({ work, ref }) => (
            <dd key={work + ref}>
              {ref}
              <small>{names.works.get(work)}</small>
            </dd>
          ))}
        </dl>
      </div>
    </aside>
  );
}
