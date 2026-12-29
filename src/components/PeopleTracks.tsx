import { formatDate } from "@/timeline/dates";
import type { FollowedJourney } from "@/timeline/journeys";
import { stackSpans, toPixel, type Scale } from "@/timeline/layout";
import type { Journey, Person } from "@/timeline/types";
import { BASIS_NOTES } from "./notes";
import styles from "./Timeline.module.css";

const BAR_ROW = 28;
const PADDING = 6;
const MIN_BAR = 10;
/** The row for the name on a phone, where it is above the bars and not beside them. */
const NAME_ROW = 22;

/** One followed person's journeys, stacked where their years overlap. */
export interface Track {
  person: Person;
  slot: number;
  rows: FollowedJourney[][];
}

export const buildTrack = (person: Person, slot: number, journeys: FollowedJourney[]): Track => ({
  person,
  slot,
  rows: stackSpans(journeys.filter(({ journey }) => journey.people.includes(person.id)).sort((a, b) => a.start - b.start)),
});

const trackHeight = ({ rows }: Track, phone: boolean) => Math.max(1, rows.length) * BAR_ROW + 2 * PADDING - 4 + (phone ? NAME_ROW : 0);

export const tracksHeight = (tracks: Track[], phone: boolean) => tracks.reduce((sum, track) => sum + trackHeight(track, phone), 0);

interface Props {
  tracks: Track[];
  phone: boolean;
  scale: Scale;
  selectedId: string | null;
  onSelect: (journey: Journey) => void;
}

/** The followed people's journeys, on the same scale as the events below them. */
export function PeopleTracks({ tracks, phone, scale, selectedId, onSelect }: Props) {
  return tracks.map((track) => (
    <section key={track.person.id} className={styles.track} data-person={track.slot} style={{ height: trackHeight(track, phone) }} aria-label={`Journeys of ${track.person.name}`}>
      <h3 title={track.person.name}><span>{track.person.name}</span></h3>
      <div className={styles.plot}>
        {track.rows.flatMap((row, i) =>
          row.map(({ journey, start, end }) => {
            const from = toPixel(scale, start);
            const to = Math.max(toPixel(scale, end), from + MIN_BAR);
            if (to < 0 || from > scale.width) return null;
            // Kept inside the view, so the title stays readable on a bar that runs past the edge.
            const left = Math.max(from, -4);
            const width = Math.min(to, scale.width + 4) - left;
            const text = `${journey.title}, ${formatDate(journey.date)}. ${BASIS_NOTES[journey.basis].name}`;
            return (
              <button
                key={journey.id}
                type="button"
                className={styles.journey}
                data-basis={journey.basis}
                data-selected={journey.id === selectedId}
                data-tip={text}
                aria-label={text}
                style={{ left, width, top: PADDING + (phone ? NAME_ROW : 0) + i * BAR_ROW }}
                onClick={() => onSelect(journey)}
              >
                {width > 40 && journey.title}
              </button>
            );
          }),
        )}
      </div>
    </section>
  ));
}
