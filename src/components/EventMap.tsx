"use client";

import type { FeatureCollection } from "geojson";
import mapboxgl, { type GeoJSONSource, type Map as MapboxMap } from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { useEffect, useMemo, useRef, useState } from "react";
import type { FollowedJourney } from "@/timeline/journeys";
import { boundsOf, eventPlaces, keepWorldInView, wholeWorldZoom, type PlaceEvents, type Point } from "@/timeline/map";
import type { Place, TimelineEvent } from "@/timeline/types";
import { addJourneyLayers, drawJourneys, JOURNEY_TARGETS } from "./journeyLayers";
import styles from "./EventMap.module.css";

const TOKEN = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
const STYLES = { light: "mapbox://styles/mapbox/light-v11", dark: "mapbox://styles/mapbox/dark-v11" };
const FONT = ["DIN Pro Medium", "Arial Unicode MS Regular"];
/** Today's roads, borders, towns and parks would mislead on a map of the ancient world. Seas and rivers stay. */
const MODERN_LAYERS = new Set([
  "admin", "road", "motorway_junction", "structure", "building", "aeroway", "transit_stop_label",
  "airport_label", "place_label", "poi_label", "housenum_label", "landuse", "landuse_overlay",
]);

interface Props {
  groups: PlaceEvents[];
  places: ReadonlyMap<string, Place>;
  /** The map moves to show all of these whenever they change. */
  framePlaces: Place[];
  selectedEvent?: TimelineEvent;
  selectedPlaceId: string | null;
  onSelectPlace: (id: string) => void;
  journeys: FollowedJourney[];
  selectedJourneyId: string | null;
  onSelectJourney: (id: string) => void;
}

/** Mapbox cannot read CSS variables, so this resolves them to plain colours. */
function readColours(container: HTMLElement) {
  const probe = container.appendChild(document.createElement("i"));
  const read = (variable: string, data: { tradition?: string; person?: string } = {}) => {
    probe.dataset.tradition = data.tradition ?? "";
    probe.dataset.person = data.person ?? "";
    probe.style.color = `var(${variable})`;
    return getComputedStyle(probe).color;
  };
  const readTone = (data: Parameters<typeof read>[1]) => {
    container.append(probe);
    const colour = read("--tone", data);
    probe.remove();
    return colour;
  };
  const colours = {
    ink: read("--ink"),
    background: read("--bg"),
    shared: read("--tone"),
    tradition: (id: string) => readTone({ tradition: id }),
    person: (slot: number) => readTone({ person: String(slot) }),
  };
  probe.remove();
  return colours;
}

const emptyCollection = (): FeatureCollection => ({ type: "FeatureCollection", features: [] });

function addLayers(map: MapboxMap, { ink, background }: ReturnType<typeof readColours>) {
  for (const layer of map.getStyle()?.layers ?? []) {
    if ("source-layer" in layer && MODERN_LAYERS.has(layer["source-layer"] ?? "")) map.setLayoutProperty(layer.id, "visibility", "none");
  }
  map.addSource("places", {
    type: "geojson",
    data: emptyCollection(),
    cluster: true,
    clusterRadius: 34,
    clusterMaxZoom: 14,
    clusterProperties: { events: ["+", ["get", "events"]] },
  });
  map.addSource("route", { type: "geojson", data: emptyCollection() });
  map.addSource("selection", { type: "geojson", data: emptyCollection() });

  map.addLayer({
    id: "route", type: "line", source: "route",
    layout: { "line-cap": "round", "line-join": "round" },
    paint: { "line-color": ink, "line-width": 2.5, "line-dasharray": [1, 2] },
  });
  // Below the circles, so a ring never hides an event count.
  map.addLayer({
    id: "selection", type: "circle", source: "selection",
    paint: { "circle-color": "transparent", "circle-radius": 19, "circle-stroke-width": 3, "circle-stroke-color": ink },
  });
  map.addLayer({
    id: "clusters", type: "circle", source: "places", filter: ["has", "point_count"],
    paint: { "circle-color": ink, "circle-radius": 16, "circle-stroke-width": 2, "circle-stroke-color": background },
  });
  map.addLayer({
    id: "places", type: "circle", source: "places", filter: ["!", ["has", "point_count"]],
    paint: { "circle-color": ["get", "colour"], "circle-radius": 13, "circle-stroke-width": 2, "circle-stroke-color": background },
  });
  map.addLayer({
    id: "counts", type: "symbol", source: "places",
    layout: { "text-field": ["to-string", ["get", "events"]], "text-size": 13, "text-font": FONT, "text-allow-overlap": true },
    paint: { "text-color": background },
  });
  map.addLayer({
    id: "names", type: "symbol", source: "places", filter: ["!", ["has", "point_count"]],
    layout: { "text-field": ["get", "name"], "text-size": 14, "text-font": FONT, "text-anchor": "left", "text-offset": [1.2, 0], "text-justify": "left", "text-optional": true },
    paint: { "text-color": ink, "text-halo-color": background, "text-halo-width": 1.5 },
  });
  addJourneyLayers(map, { ink, background, font: FONT });
  // Names every chosen place, including those merged into a cluster. Neighbours move aside to make room.
  map.addLayer({
    id: "selection-names", type: "symbol", source: "selection",
    layout: { "text-field": ["get", "name"], "text-size": 15, "text-font": FONT, "text-variable-anchor": ["left", "right", "top", "bottom"], "text-radial-offset": 1.5, "text-justify": "auto" },
    paint: { "text-color": ink, "text-halo-color": background, "text-halo-width": 2 },
  });
}

const setData = (map: MapboxMap, source: string, data: FeatureCollection) => map.getSource<GeoJSONSource>(source)?.setData(data);

const toPoint = ({ lng, lat }: Place): Point => [lng, lat];

const placeCollection = (places: Place[]): FeatureCollection => ({
  type: "FeatureCollection",
  features: places.map((place) => ({ type: "Feature", properties: { name: place.name }, geometry: { type: "Point", coordinates: toPoint(place) } })),
});

function frame(map: MapboxMap | null, points: Point[], maxZoom: number) {
  const bounds = boundsOf(points);
  if (!map || !bounds) return;
  const { clientWidth, clientHeight } = map.getContainer();
  // Names sit beside their places, so the sides need more room.
  const x = Math.min(130, clientWidth * 0.15);
  const y = Math.min(70, clientHeight * 0.15);
  map.fitBounds(bounds, { padding: { left: x, right: x, top: y, bottom: y }, maxZoom, duration: 700 });
}

export default function EventMap({ groups, places, framePlaces, selectedEvent, selectedPlaceId, onSelectPlace, journeys, selectedJourneyId, onSelectJourney }: Props) {
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapboxMap | null>(null);
  const selectPlace = useRef(onSelectPlace);
  const selectJourney = useRef(onSelectJourney);
  /** Counts style loads. A new style starts empty, so its layers and data are added again. */
  const [styleLoads, setStyleLoads] = useState(0);
  const [problem, setProblem] = useState<string | null>(() =>
    mapboxgl.supported() ? null : "This browser can't show the map because WebGL is turned off or missing.",
  );

  useEffect(() => {
    selectPlace.current = onSelectPlace;
    selectJourney.current = onSelectJourney;
  }, [onSelectPlace, onSelectJourney]);

  useEffect(() => {
    if (!TOKEN || !container.current || !mapboxgl.supported()) return;
    const element = container.current;
    const dark = window.matchMedia("(prefers-color-scheme: dark)");
    const styleNow = () => (dark.matches ? STYLES.dark : STYLES.light);
    const size = () => ({ width: element.clientWidth, height: element.clientHeight });
    const map = new mapboxgl.Map({
      container: element, accessToken: TOKEN, style: styleNow(), center: [35.2, 32], zoom: 4, minZoom: wholeWorldZoom(size()),
      // Shaped like a wide screen, so the whole world fits once. Up close it matches Mapbox's usual projection.
      projection: "equirectangular", renderWorldCopies: false,
    });
    mapRef.current = map;
    map.addControl(new mapboxgl.NavigationControl({ showCompass: false }), "top-right");
    map.dragRotate.disable();
    map.touchZoomRotate.disableRotation();

    let styled = false;
    map.on("style.load", () => {
      styled = true;
      setProblem(null);
      // Continues the sea past the edges of the world.
      const sea = map.getPaintProperty("water", "fill-color");
      if (typeof sea === "string") element.style.backgroundColor = sea;
      addLayers(map, readColours(element));
      setStyleLoads((count) => count + 1);
    });
    map.on("error", ({ error }) => {
      const status = "status" in error ? error.status : undefined;
      if (status === 401 || status === 403) setProblem("Mapbox refused the access token. Check that it is correct and allows this site's address.");
      else if (!styled) setProblem("The map could not load. Check the connection and reload the page.");
    });
    map.on("moveend", () => {
      const { lng, lat } = map.getCenter();
      const [toLng, toLat] = keepWorldInView([lng, lat], map.getZoom(), size());
      if (Math.abs(toLng - lng) > 0.01 || Math.abs(toLat - lat) > 0.01) map.easeTo({ center: [toLng, toLat], duration: 250 });
    });
    map.on("click", "places", ({ features }) => {
      const id = features?.[0]?.properties?.id;
      if (id) selectPlace.current(id);
    });
    map.on("click", "clusters", ({ features }) => {
      const { cluster_id: id, point_count: count } = features?.[0]?.properties ?? {};
      map.getSource<GeoJSONSource>("places")?.getClusterLeaves(id, count, 0, (error, leaves) => {
        if (error || !leaves) return;
        frame(map, leaves.flatMap(({ geometry }) => (geometry.type === "Point" ? [geometry.coordinates as Point] : [])), 15);
      });
    });
    map.on("click", JOURNEY_TARGETS, ({ features }) => {
      const id = features?.[0]?.properties?.journey;
      if (id) selectJourney.current(id);
    });
    for (const layer of ["places", "clusters", ...JOURNEY_TARGETS]) {
      map.on("mouseenter", layer, () => { map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", layer, () => { map.getCanvas().style.cursor = ""; });
    }

    const changeStyle = () => map.setStyle(styleNow());
    dark.addEventListener("change", changeStyle);
    const observer = new ResizeObserver(() => {
      map.resize();
      map.setMinZoom(wholeWorldZoom(size()));
    });
    observer.observe(element);
    return () => {
      dark.removeEventListener("change", changeStyle);
      observer.disconnect();
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!mapRef.current || !container.current || !styleLoads) return;
    const colours = readColours(container.current);
    setData(mapRef.current, "places", {
      type: "FeatureCollection",
      features: groups.map(({ place, events }) => {
        const traditions = new Set(events.flatMap((event) => event.traditions));
        const colour = traditions.size === 1 ? colours.tradition([...traditions][0]) : colours.shared;
        return {
          type: "Feature",
          properties: { id: place.id, name: place.name, events: events.length, colour },
          geometry: { type: "Point", coordinates: toPoint(place) },
        };
      }),
    });
  }, [groups, styleLoads]);

  useEffect(() => {
    if (!mapRef.current || !container.current || !styleLoads) return;
    drawJourneys(mapRef.current, journeys, places, selectedJourneyId, readColours(container.current).person);
  }, [journeys, places, selectedJourneyId, styleLoads]);

  const selectedPlaces = useMemo(() => {
    if (selectedEvent) return eventPlaces(selectedEvent, places);
    const place = selectedPlaceId ? places.get(selectedPlaceId) : undefined;
    return place ? [place] : [];
  }, [selectedEvent, selectedPlaceId, places]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleLoads) return;
    // A route can visit a place twice, but its name is shown once.
    setData(map, "selection", placeCollection([...new Set(selectedPlaces)]));
    setData(map, "route", selectedEvent?.route
      ? { type: "FeatureCollection", features: [{ type: "Feature", properties: {}, geometry: { type: "LineString", coordinates: selectedPlaces.map(toPoint) } }] }
      : emptyCollection());
  }, [selectedPlaces, selectedEvent, styleLoads]);

  const ready = styleLoads > 0;
  useEffect(() => {
    if (ready) frame(mapRef.current, framePlaces.map(toPoint), 9);
  }, [framePlaces, ready]);
  useEffect(() => {
    if (ready && selectedEvent) frame(mapRef.current, eventPlaces(selectedEvent, places).map(toPoint), 8);
  }, [selectedEvent, places, ready]);

  if (!TOKEN) {
    return (
      <div className={styles.message}>
        <p>The map needs a Mapbox public token. Add <code>NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN</code> to <code>.env.local</code> and restart the site.</p>
      </div>
    );
  }
  return (
    <div className={styles.frame}>
      <div ref={container} className={styles.map} role="region" aria-label="Map of events. The list view has the same events as text." />
      {problem && <div className={styles.message} role="alert"><p>{problem}</p></div>}
    </div>
  );
}
