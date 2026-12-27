import type { ReactNode } from "react";
import { isFiltering, isTold, NO_FILTERS, type Filters } from "@/timeline/filter";
import type { Era, Named } from "@/timeline/types";
import { ReligionFilter } from "./ReligionFilter";
import styles from "./TimelineExplorer.module.css";

interface Props {
  filters: Filters;
  traditions: Named[];
  eras: Era[];
  regions: Named[];
  onChange: (filters: Filters) => void;
  children?: ReactNode;
}

export function FilterBar({ filters, traditions, eras, regions, onChange, children }: Props) {
  return (
    <div className={styles.filters} role="search">
      <input
        type="search"
        id="event-search"
        aria-label="Search events"
        placeholder="Search events, places, verses"
        value={filters.query}
        onChange={(event) => onChange({ ...filters, query: event.target.value })}
      />
      <ReligionFilter traditions={traditions} chosen={filters.traditions} onChange={(chosen) => onChange({ ...filters, traditions: chosen })} />
      <select id="era-filter" aria-label="Era" value={filters.era} onChange={(event) => onChange({ ...filters, era: event.target.value })}>
        <option value="">All eras</option>
        {traditions.filter(({ id }) => isTold([id], filters.traditions)).map((tradition) => (
          <optgroup key={tradition.id} label={tradition.name}>
            {eras.filter((era) => era.tradition === tradition.id).map((era) => <option key={era.id} value={era.id}>{era.name}</option>)}
          </optgroup>
        ))}
      </select>
      <select id="region-filter" aria-label="Region" value={filters.region} onChange={(event) => onChange({ ...filters, region: event.target.value })}>
        <option value="">All regions</option>
        {regions.map((region) => <option key={region.id} value={region.id}>{region.name}</option>)}
      </select>
      {isFiltering(filters) && <button type="button" onClick={() => onChange(NO_FILTERS)}>Clear</button>}
      {children}
    </div>
  );
}
