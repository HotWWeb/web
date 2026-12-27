import { useEffect, useRef } from "react";
import { formatDate } from "@/timeline/dates";
import type { Telling } from "@/timeline/readings";
import type { Journey, JourneyStop, TimelineEvent } from "@/timeline/types";
import { BasisLine } from "./BasisLine";
import { BASIS_NOTES, CERTAINTY_NOTES } from "./notes";
import styles from "./EventPanel.module.css";

interface Props {
  journey: Journey;
  slot: number;
  names: { places: ReadonlyMap<string, string>; works: ReadonlyMap<string, string> };
  /** The tradition whose telling this is. */
  telling: Telling;
  /** Other accounts of the same years. */
  conflicts: Journey[];
  onSelectEvent: (event: TimelineEvent) => void;
  onSelectJourney: (journey: Journey) => void;
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
  /** Left out when the map is already showing. */
  onShowMap?: () => void;
}

function describeStop({ by, certainty, date }: JourneyStop) {
  return [date && formatDate(date), by && `by ${by}`, CERTAINTY_NOTES[certainty]].filter(Boolean).join(", ");
}

export function JourneyPanel(props: Props) {
  const { journey, slot, names, telling, conflicts, onSelectEvent, onSelectJourney, onPrevious, onNext, onClose, onShowMap } = props;
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (body.current) body.current.scrollTop = 0;
  }, [journey.id]);

  const eventLink = (id?: string) => {
    const event = id ? telling.events.get(id) : undefined;
    return event && <button type="button" className={styles.textLink} onClick={() => onSelectEvent(event)}>Event: {event.title}</button>;
  };

  return (
    <aside className={styles.panel} aria-label="Journey details" data-person={slot}>
      <div className={styles.bar}>
        <button type="button" onClick={onPrevious} disabled={!onPrevious}>Previous</button>
        <button type="button" onClick={onNext} disabled={!onNext}>Next</button>
        <button type="button" className={styles.close} onClick={onClose}>Close</button>
      </div>
      <div ref={body} className={styles.body} aria-live="polite">
        <p className={styles.date}>{formatDate(journey.date)}</p>
        <h2>{journey.title}</h2>
        <p className={styles.basis}><BasisLine basis={journey.basis} />{BASIS_NOTES[journey.basis].detail}</p>
        <p>{journey.summary}</p>
        {journey.note && <p className={styles.note}>{journey.note}</p>}
        {eventLink(journey.event)}
        {onShowMap && <button type="button" className={styles.mapLink} onClick={onShowMap}>Show on map</button>}
        <dl>
          <dt>{journey.people.length > 1 ? "People" : "Person"}</dt>
          <dd>{journey.people.map((id) => telling.people.get(id)?.name ?? id).join(", ")}</dd>
          {conflicts.length > 0 && <dt>Different accounts of the same years</dt>}
          {conflicts.map((other) => (
            <dd key={other.id}><button type="button" className={styles.textLink} onClick={() => onSelectJourney(other)}>{other.title}</button></dd>
          ))}
          <dt>{journey.stops.length > 1 ? "Stops" : "Place"}</dt>
          {journey.stops.map((stop, i) => (
            <dd key={i} className={styles.stop}>
              <strong>{journey.stops.length > 1 && `${i + 1}. `}{names.places.get(stop.place)}</strong>
              <small>{describeStop(stop)}</small>
              {stop.summary}
              {stop.sources?.map(({ work, ref }) => <small key={work + ref}>{ref}, {names.works.get(work)}</small>)}
              {eventLink(stop.event)}
            </dd>
          ))}
        </dl>
        {journey.stops.length > 1 && <p className={styles.note}>Lines on the map join the stops in order. They are not the roads or sea lanes taken.</p>}
      </div>
    </aside>
  );
}
