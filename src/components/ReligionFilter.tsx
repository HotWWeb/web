import { isTold, toggleShown } from "@/timeline/filter";
import type { Tradition } from "@/timeline/types";
import styles from "./TimelineExplorer.module.css";

interface Props {
  traditions: Tradition[];
  /** None means all of them. */
  chosen: string[];
  onChange: (chosen: string[]) => void;
}

/** Picks which religions the timeline, map and list show. */
export function ReligionFilter({ traditions, chosen, onChange }: Props) {
  const all = traditions.map(({ id }) => id);
  const first = traditions.filter(({ shownFirst }) => shownFirst).map(({ id }) => id);
  const isFirst = chosen.length === first.length && first.every((id) => chosen.includes(id));
  return (
    <>
      <button type="button" className={styles.religions} popoverTarget="religion-filter"><span><span>Choose </span>religions</span></button>
      <div id="religion-filter" popover="auto" className={styles.religionList} role="group" aria-label="Religions to show">
        <div className={styles.presets}>
          <button type="button" disabled={isFirst} onClick={() => onChange(first)}>Main {first.length}</button>
          <button type="button" disabled={!chosen.length} onClick={() => onChange([])}>All {all.length}</button>
        </div>
        {traditions.map(({ id, name }) => {
          const isShown = isTold([id], chosen);
          const isLast = isShown && chosen.length === 1;
          return (
            <div key={id} className={styles.religion} data-tradition={id}>
              <label>
                <input type="checkbox" checked={isShown} disabled={isLast} onChange={() => onChange(toggleShown(chosen, id, all))} />
                <i />
                {name}
              </label>
              <button type="button" disabled={isLast} aria-label={`Only ${name}`} onClick={() => onChange([id])}>Only</button>
            </div>
          );
        })}
      </div>
    </>
  );
}
