import type { Feature, FeatureCollection } from "geojson";
import type { GeoJSONSource, Map as MapboxMap } from "mapbox-gl";
import { BASES, journeyLegs, visitedPlaces, type FollowedJourney } from "@/timeline/journeys";
import { mapLine } from "@/timeline/map";
import type { Place } from "@/timeline/types";
import { BASIS_DASHES } from "./BasisLine";

/** Clicking any of these opens the journey named in the feature's `journey` property. */
export const JOURNEY_TARGETS = ["journey-hits", "journey-stops"];

const LEGS = "journey-legs";
const STOPS = "journey-stops";
const ASSUMED = 0.4;
const FADED = 0.2;

const collection = (features: Feature[] = []): FeatureCollection => ({ type: "FeatureCollection", features });

export function addJourneyLayers(map: MapboxMap, { ink, background, font }: { ink: string; background: string; font: string[] }) {
  map.addSource(LEGS, { type: "geojson", data: collection() });
  map.addSource(STOPS, { type: "geojson", data: collection() });
  // Wider than the lines drawn, so they are easy to click or tap.
  map.addLayer({ id: "journey-hits", type: "line", source: LEGS, paint: { "line-width": 18, "line-opacity": 0 } });
  for (const basis of BASES) {
    const dashes = BASIS_DASHES[basis];
    map.addLayer({
      id: `journey-${basis}`, type: "line", source: LEGS, filter: ["==", ["get", "basis"], basis],
      layout: { "line-cap": "round", "line-join": "round" },
      paint: { "line-color": ["get", "colour"], "line-width": 3, "line-opacity": ["get", "opacity"], ...(dashes && { "line-dasharray": dashes }) },
    });
  }
  map.addLayer({
    id: "journey-directions", type: "symbol", source: LEGS,
    layout: {
      "symbol-placement": "line-center", "text-field": "›", "text-size": 30, "text-font": font, "text-keep-upright": false,
      "text-allow-overlap": true, "text-ignore-placement": true, "text-offset": [0, -0.1],
    },
    paint: { "text-color": ["get", "colour"], "text-opacity": ["get", "opacity"], "text-halo-color": background, "text-halo-width": 1.5 },
  });
  map.addLayer({
    id: STOPS, type: "circle", source: STOPS,
    paint: {
      "circle-color": ["case", ["get", "assumed"], background, ["get", "colour"]], "circle-radius": 6,
      "circle-stroke-width": 2, "circle-stroke-color": ["case", ["get", "assumed"], ["get", "colour"], background],
      "circle-opacity": ["get", "opacity"], "circle-stroke-opacity": ["get", "opacity"],
    },
  });
  map.addLayer({
    id: "journey-names", type: "symbol", source: STOPS, filter: ["!=", ["get", "label"], ""],
    layout: {
      "text-field": ["get", "label"], "text-size": 14, "text-font": font, "text-justify": "auto",
      "text-variable-anchor": ["left", "right", "top", "bottom"], "text-radial-offset": 0.8,
    },
    paint: { "text-color": ink, "text-halo-color": background, "text-halo-width": 2, "text-opacity": ["get", "opacity"] },
  });
}

/** Draws these journeys. The selected one comes to the front with its stops numbered, and the rest fade. */
export function drawJourneys(
  map: MapboxMap,
  journeys: FollowedJourney[],
  places: ReadonlyMap<string, Place>,
  selectedId: string | null,
  colourOf: (slot: number) => string,
) {
  const isSelected = ({ journey }: FollowedJourney) => journey.id === selectedId;
  const someSelected = journeys.some(isSelected);
  const named = new Set<string>();
  const legs: Feature[] = [];
  const stops: Feature[] = [];
  // The selected journey goes first, so that it names the places it shares.
  for (const item of [...journeys].sort((a, b) => Number(isSelected(b)) - Number(isSelected(a)))) {
    const { journey, slot } = item;
    const numbered = isSelected(item) && journey.stops.length > 1;
    const strength = someSelected && !isSelected(item) ? FADED : 1;
    const shared = { journey: journey.id, basis: journey.basis, colour: colourOf(slot) };
    for (const { from, to, assumed } of journeyLegs(journey, places)) {
      legs.push({
        type: "Feature",
        properties: { ...shared, opacity: assumed ? strength * ASSUMED : strength },
        geometry: { type: "MultiLineString", coordinates: mapLine([[from.lng, from.lat], [to.lng, to.lat]]) },
      });
    }
    for (const { place, visits, assumed } of visitedPlaces(journey, places)) {
      const label = named.has(place.id) ? "" : `${numbered ? `${visits.join(", ")}. ` : ""}${place.name}`;
      named.add(place.id);
      stops.push({
        type: "Feature",
        properties: { ...shared, assumed, label, opacity: strength },
        geometry: { type: "Point", coordinates: [place.lng, place.lat] },
      });
    }
  }
  // Later features are drawn on top.
  map.getSource<GeoJSONSource>(LEGS)?.setData(collection(legs.reverse()));
  map.getSource<GeoJSONSource>(STOPS)?.setData(collection(stops.reverse()));
}
