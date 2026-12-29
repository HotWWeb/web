import { formatDate } from "@/timeline/dates";
import type { TimelineEvent } from "@/timeline/types";
import { CERTAINTY_NOTES, PRECISION_NOTES } from "./notes";
import { Panel } from "./Panel";
import styles from "./EventPanel.module.css";

interface Props {
  event: TimelineEvent;
  /** The tradition telling it. */
  teller: string;
  names: { era: string; region: string; traditions: string[]; works: ReadonlyMap<string, string>; places: ReadonlyMap<string, string> };
  onPrevious?: () => void;
  onNext?: () => void;
  onClose: () => void;
  /** Left out when the event is not on the map, or the map is already showing. */
  onShowMap?: () => void;
}

export function EventPanel({ event, teller, names, onPrevious, onNext, onClose, onShowMap }: Props) {
  return (
    <Panel label="Event details" tradition={teller} subject={event.id} steps={{ onPrevious, onNext }} onClose={onClose}>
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
    </Panel>
  );
}
