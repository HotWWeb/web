import type { Named } from "@/timeline/types";
import styles from "./TimelineExplorer.module.css";

interface Props {
  traditions: Named[];
  /** None means all of them. */
  chosen: string[];
  onChange: (chosen: string[]) => void;
}

/** Picks one or more religions to show. */
export function ReligionFilter({ traditions, chosen, onChange }: Props) {
  const names = traditions.filter(({ id }) => chosen.includes(id)).map(({ name }) => name);
  const label = names.length > 1 ? `${names.length} religions` : names[0] ?? "All religions";
  const toggle = (id: string) => onChange(chosen.includes(id) ? chosen.filter((other) => other !== id) : [...chosen, id]);
  return (
    <>
      <button type="button" className={styles.religions} popoverTarget="religion-filter" title={names.join(", ")}>
        <span>{label}</span>
      </button>
      <div id="religion-filter" popover="auto" className={styles.religionList} role="group" aria-label="Religions">
        <button type="button" disabled={!chosen.length} onClick={() => onChange([])}>Show all religions</button>
        {traditions.map(({ id, name }) => (
          <label key={id} data-tradition={id}>
            <input type="checkbox" checked={chosen.includes(id)} onChange={() => toggle(id)} />
            <i />
            {name}
          </label>
        ))}
      </div>
    </>
  );
}
