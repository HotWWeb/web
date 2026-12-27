import { formatDate } from "@/timeline/dates";
import { BASES, MAX_FOLLOWED, type Followed, type FollowedJourney } from "@/timeline/journeys";
import type { Basis, Journey, PeopleGroup, Person } from "@/timeline/types";
import { BasisLine } from "./BasisLine";
import { BASIS_NOTES } from "./notes";
import styles from "./EventPanel.module.css";

interface Props {
  /** As each tradition tells them, so someone shared is in a group of each. */
  people: Person[];
  personOf: (followed: Followed) => Person | undefined;
  groups: PeopleGroup[];
  followed: Followed[];
  /** Those that pass the basis filter, in story order. */
  journeys: FollowedJourney[];
  bases: ReadonlySet<Basis>;
  onToggle: (personId: string, teller: string) => void;
  onToggleBasis: (basis: Basis) => void;
  onSelect: (journey: Journey) => void;
  onClose: () => void;
}

export function PeoplePanel({ people, personOf, groups, followed, journeys, bases, onToggle, onToggleBasis, onSelect, onClose }: Props) {
  const isFollowed = (id: string) => followed.some((person) => person.id === id);
  const members = (group: PeopleGroup) => people.filter((person) => person.group === group.id);
  const full = followed.length >= MAX_FOLLOWED;

  return (
    <aside className={styles.panel} aria-label="People and their journeys">
      <div className={styles.bar}>
        <button type="button" className={styles.close} onClick={onClose}>Close</button>
      </div>
      <div className={styles.body}>
        <h2>People</h2>
        <p>Follow up to {MAX_FOLLOWED} people along the timeline and across the map.</p>

        {followed.length > 0 && (
          <>
            <select
              className={styles.add}
              aria-label="Add a person"
              value=""
              disabled={full}
              onChange={(event) => {
                const [teller, id] = event.target.value.split("/");
                onToggle(id, teller);
              }}
            >
              <option value="">{full ? "Remove someone to add another" : "Add a person"}</option>
              {groups.map((group) => (
                <optgroup key={group.id} label={group.name}>
                  {members(group).map(({ id, name }) => <option key={id} value={`${group.tradition}/${id}`} disabled={isFollowed(id)}>{name}</option>)}
                </optgroup>
              ))}
            </select>
            <fieldset className={styles.bases}>
              <legend>Show journeys known from</legend>
              {BASES.map((basis) => (
                <label key={basis}>
                  <input type="checkbox" checked={bases.has(basis)} onChange={() => onToggleBasis(basis)} />
                  <BasisLine basis={basis} />
                  {BASIS_NOTES[basis].name}
                </label>
              ))}
            </fieldset>
          </>
        )}

        {followed.map((item) => {
          const { id, slot, teller } = item;
          const person = personOf(item);
          if (!person) return null;
          const own = journeys.filter(({ journey }) => journey.people.includes(id));
          return (
            <section key={id} className={styles.person} data-person={slot}>
              <div className={styles.personName}>
                <h3>{person.name}</h3>
                <button type="button" aria-label={`Remove ${person.name}`} onClick={() => onToggle(id, teller)}>Remove</button>
              </div>
              <p>{person.summary}</p>
              {!own.length && <p className={styles.note}>None of their journeys match the choices above.</p>}
              <ol className={styles.events}>
                {own.map(({ journey }) => (
                  <li key={journey.id}>
                    <button type="button" onClick={() => onSelect(journey)}>
                      <strong>{journey.title}</strong>
                      <small>{formatDate(journey.date)}</small>
                      <small className={styles.basis}><BasisLine basis={journey.basis} />{BASIS_NOTES[journey.basis].name}</small>
                    </button>
                  </li>
                ))}
              </ol>
            </section>
          );
        })}

        {!followed.length && groups.map((group) => (
          <section key={group.id} className={styles.group}>
            <h3>{group.name}</h3>
            <ul className={styles.events}>
              {members(group).map(({ id, name }) => (
                <li key={id}><button type="button" onClick={() => onToggle(id, group.tradition)}><strong>{name}</strong></button></li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </aside>
  );
}
