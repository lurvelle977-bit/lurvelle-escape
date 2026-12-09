"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import { Car } from "lucide-react";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import Image from "next/image";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Tour } from "@/content/tours";
import { cn } from "@/lib/cn";
import { prefersReducedMotion } from "@/lib/motion";
import { HOME_LOCATION } from "./data/filters";
import { MAP_STYLE } from "./data/mapStyle";
import { clusterPoints } from "./lib/cluster";
import { lineUpTo, pointAlong } from "./lib/day";
import { getRoute, isInCity } from "./lib/geo";
import { fromIso, pixelsPerUnit, toIso } from "./lib/projection";

// Pixels at each edge that floating panels cover; the camera frames the map inside what is left
export type MapInset = { left: number; right: number; top: number; bottom: number };

type DestinationsMapProps = {
  tours: Tour[];
  visibleIds: string[];
  activeId: string | null;
  hoveredId: string | null;
  // Set when a cluster was clicked: the camera frames these destinations
  focusIds: string[] | null;
  // How far along the route from Lisbon the car is (0 to 1), or null when no car should show
  routeProgress: number | null;
  inset: MapInset;
  className?: string;
  onSelect: (id: string) => void;
  onFocusCluster: (ids: string[]) => void;
};

// Pins closer than this (in screen pixels) merge into a numbered bubble
const CLUSTER_PX = 56;
// Breathing room around the framed destinations, in pixels
const PADDING = 40;
// Never zoom in tighter than this for a normal view, so a single nearby tour doesn't fill the screen; bubbles zoom further so their members separate
const MAX_ZOOM = 9.2;
const CLUSTER_MAX_ZOOM = 11.5;
// Camera flight time, and how the route draws itself after a destination opens
const FLY_MS = 700;
const ROUTE_DELAY_MS = 200;
const ROUTE_DRAW_MS = 700;
// The map can't be dragged away from the Iberian coast
const MAX_BOUNDS: [[number, number], [number, number]] = [
  [-13.5, 34.5],
  [-2.5, 44.5],
];
// Site gold, written out because map layers can't read CSS variables
const GOLD = "#c6a15b";
const GOLD_LIGHT = "#dcbd82";

const easeOut = (t: number) => 1 - (1 - t) ** 4;

const routeFeature = (coordinates: [number, number][]): GeoJSON.Feature<GeoJSON.LineString> => ({
  type: "Feature",
  properties: {},
  geometry: { type: "LineString", coordinates },
});

// The destinations map: a MapLibre map with OpenFreeMap tiles, with photo pins and count bubbles layered on top as real buttons.
// The camera frames whatever is selected inside the space the panels leave free. Pins are positioned straight on the DOM on every
// camera move, so React doesn't re-render per frame.
export default function DestinationsMap({ tours, visibleIds, activeId, hoveredId, focusIds, routeProgress, inset, className, onSelect, onFocusCluster }: DestinationsMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const lastKeyRef = useRef("");
  const hasFramedRef = useRef(false);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [ready, setReady] = useState(false);
  // True once the camera has been placed, so pins don't show for a frame at the wrong spot
  const [framed, setFramed] = useState(false);
  // The zoom the pins are grouped for: the camera's target, or where the visitor zoomed to
  const [clusterZoom, setClusterZoom] = useState(6.5);

  const { left, right, top, bottom } = inset;
  const visibleKey = visibleIds.join(",");
  const focusKey = focusIds?.join(",") ?? "";
  const activeVisible = !!activeId && visibleIds.includes(activeId);

  // Track the container size
  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((previous) => (previous && previous.w === width && previous.h === height ? previous : { w: width, h: height }));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Puts every pin, bubble and marker at its place on screen
  const sync = useCallback(() => {
    const map = mapRef.current;
    const overlay = overlayRef.current;
    if (!map || !overlay) return;
    overlay.querySelectorAll<HTMLElement>("[data-lng]").forEach((element) => {
      const point = map.project([Number(element.dataset.lng), Number(element.dataset.lat)]);
      element.style.left = `${point.x}px`;
      element.style.top = `${point.y}px`;
    });
  }, []);

  // Pins and markers that were just rendered pick up the current camera straight away
  useLayoutEffect(() => {
    sync();
  });

  // Create the map once. The library is loaded on demand because it needs the browser.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    let cancelled = false;
    let instance: MapLibreMap | undefined;

    import("maplibre-gl").then((maplibre) => {
      if (cancelled) return;
      // Next moves the library into a chunk, so it can't find its own worker file: load the copy made in public/ by scripts/copy-maplibre-worker.mjs
      maplibre.setWorkerUrl("/maplibre-gl-worker.mjs");
      const map = new maplibre.Map({
        container: canvas,
        style: MAP_STYLE,
        center: [-8.4, 39.3],
        zoom: 6,
        minZoom: 5,
        maxZoom: 13,
        maxBounds: MAX_BOUNDS,
        attributionControl: { compact: true },
        // The page scrolls past the map: it zooms with ctrl + scroll or two fingers, and drags with one
        cooperativeGestures: true,
        dragRotate: false,
        fadeDuration: 0,
      });
      instance = map;
      mapRef.current = map;
      map.touchZoomRotate.disableRotation();
      map.on("move", sync);
      // Visitor zooms regroup the pins; camera flights set the grouping themselves
      map.on("zoomend", (event) => {
        if (event.originalEvent) setClusterZoom(map.getZoom());
      });
      map.on("load", () => {
        // The route: a soft glow under a solid line, both widening as the map zooms in
        map.addSource("route", { type: "geojson", data: routeFeature([]) });
        map.addLayer({
          id: "route-glow",
          type: "line",
          source: "route",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": GOLD, "line-opacity": 0.28, "line-blur": 4, "line-width": ["interpolate", ["linear"], ["zoom"], 6, 6, 12, 14] },
        });
        map.addLayer({
          id: "route-line",
          type: "line",
          source: "route",
          layout: { "line-cap": "round", "line-join": "round" },
          paint: { "line-color": GOLD_LIGHT, "line-width": ["interpolate", ["linear"], ["zoom"], 6, 2, 12, 4.5] },
        });
        setReady(true);
      });
    });

    return () => {
      cancelled = true;
      mapRef.current = null;
      instance?.remove();
    };
  }, [sync]);

  const points = useMemo(() => tours.map((tour) => ({ id: tour.id, lng: tour.lon, lat: tour.lat })), [tours]);
  const tourById = useMemo(() => new Map(tours.map((tour) => [tour.id, tour])), [tours]);

  // Fly to whatever should be in view: a bubble's members, Lisbon and the selected tour, or every tour that passes the filters.
  // The camera snaps when only the size changed.
  useEffect(() => {
    const map = mapRef.current;
    if (!ready || !map || !size) return;

    const byId = new Map(points.map((p) => [p.id, p]));
    const pick = (ids: string[]) => ids.flatMap((id) => byId.get(id) ?? []).map((p): [number, number] => [p.lng, p.lat]);
    const home: [number, number] = [HOME_LOCATION.lon, HOME_LOCATION.lat];
    let framedPoints: [number, number][];
    if (focusKey) framedPoints = pick(focusKey.split(","));
    else if (activeVisible && activeId) framedPoints = [home, ...pick([activeId])];
    else framedPoints = [home, ...pick(visibleKey ? visibleKey.split(",") : points.map((p) => p.id))];
    if (framedPoints.length === 0) return;

    const lngs = framedPoints.map(([lng]) => lng);
    const lats = framedPoints.map(([, lat]) => lat);
    // Keep each padding inside its half of the map, or the framing fails
    const pad = (edge: number, length: number) => Math.max(0, Math.min(edge + PADDING, length / 2 - 12));
    const camera = map.cameraForBounds(
      [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
      { padding: { left: pad(left, size.w), right: pad(right, size.w), top: pad(top, size.h), bottom: pad(bottom, size.h) }, maxZoom: focusKey ? CLUSTER_MAX_ZOOM : MAX_ZOOM },
    );
    if (!camera || !camera.center || camera.zoom === undefined) return;

    // Group the pins for where the camera is going, so bubbles split while it flies
    const targetZoom = camera.zoom;
    requestAnimationFrame(() => setClusterZoom(targetZoom));

    const key = `${activeId}|${focusKey}|${visibleKey}`;
    const fly = hasFramedRef.current && lastKeyRef.current !== key && !prefersReducedMotion();
    lastKeyRef.current = key;
    if (fly) map.easeTo({ center: camera.center, zoom: camera.zoom, duration: FLY_MS, easing: easeOut });
    else map.jumpTo({ center: camera.center, zoom: camera.zoom });
    if (!hasFramedRef.current) {
      hasFramedRef.current = true;
      requestAnimationFrame(() => setFramed(true));
    }
  }, [ready, size, left, right, top, bottom, points, visibleKey, focusKey, activeId, activeVisible]);

  // Route from Lisbon to the selected tour: the real driving line, or a straight line if none was generated
  const active = activeVisible && activeId ? tourById.get(activeId) : undefined;
  const showRoute = !!active && !isInCity(active);
  const routeLonLat = useMemo<[number, number][]>(() => {
    if (!active || !showRoute) return [];
    const route = getRoute(active);
    return route ? route.points.map(([lat, lon]) => [lon, lat]) : [[HOME_LOCATION.lon, HOME_LOCATION.lat], [active.lon, active.lat]];
  }, [active, showRoute]);
  // Distances along the route are measured in flat units, where a degree of longitude is as long as a degree of latitude
  const routeIso = useMemo(() => routeLonLat.map(([lon, lat]) => toIso(lon, lat)), [routeLonLat]);

  // Draw the route progressively when a destination opens
  useEffect(() => {
    const map = mapRef.current;
    const source = ready ? (map?.getSource("route") as GeoJSONSource | undefined) : undefined;
    if (!source) return;
    if (routeLonLat.length < 2) {
      source.setData(routeFeature([]));
      return;
    }
    if (prefersReducedMotion()) {
      source.setData(routeFeature(routeLonLat));
      return;
    }
    source.setData(routeFeature([]));
    let frame = 0;
    const start = performance.now() + ROUTE_DELAY_MS;
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / ROUTE_DRAW_MS));
      if (t > 0) source.setData(routeFeature(lineUpTo(routeIso, easeOut(t)).map(([x, y]) => fromIso(x, y))));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [ready, routeLonLat, routeIso]);

  // The car rides the route while the visitor scrubs the day; at the destination the photo pin takes over
  const carIso = showRoute && routeProgress !== null && routeProgress < 0.995 ? pointAlong(routeIso, routeProgress) : null;
  const car = carIso ? fromIso(carIso[0], carIso[1]) : null;

  // Pins and bubbles for the current zoom: crowded ones merge, the selected one always stays a photo pin
  const items = useMemo(() => {
    if (!ready) return [];
    const shown = points
      .filter((p) => visibleKey.split(",").includes(p.id))
      .map((p) => {
        const [x, y] = toIso(p.lng, p.lat);
        return { id: p.id, x, y };
      });
    return clusterPoints(shown, pixelsPerUnit(clusterZoom), CLUSTER_PX, activeVisible ? activeId : null);
  }, [ready, points, visibleKey, clusterZoom, activeId, activeVisible]);

  return (
    <div ref={containerRef} role="group" aria-label="Map of destinations" className={cn("relative overflow-hidden", className)}>
      {/* MapLibre styles its container as relative, so the absolute placement is inline */}
      <div ref={canvasRef} style={{ position: "absolute", inset: 0 }} />

      <div ref={overlayRef} className={cn("pointer-events-none absolute inset-0 z-10 overflow-hidden transition-opacity duration-300", framed ? "opacity-100" : "opacity-0")}>
        {/* Pickup point */}
        <span
          aria-hidden="true"
          data-lng={HOME_LOCATION.lon}
          data-lat={HOME_LOCATION.lat}
          className="absolute z-0 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-cream ring-4 ring-cream/20"
        />

        {car && (
          <span
            aria-hidden="true"
            data-lng={car[0]}
            data-lat={car[1]}
            className="absolute z-30 flex size-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-cream text-ink shadow-[0_0_0_5px] shadow-cream/25"
          >
            <Car size={16} strokeWidth={2} />
          </span>
        )}

        {items.map((item) => {
          const [lng, lat] = fromIso(item.x, item.y);
          if (item.kind === "cluster") {
            const names = item.ids.map((id) => tourById.get(id)?.name).filter(Boolean);
            const lit = !!hoveredId && item.ids.includes(hoveredId);
            return (
              <button
                key={item.ids.join("+")}
                type="button"
                data-lng={lng}
                data-lat={lat}
                aria-label={`${item.ids.length} destinations: ${names.join(", ")}. Zoom in`}
                onClick={() => onFocusCluster(item.ids)}
                className="group pointer-events-auto absolute z-10 flex size-12 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center outline-none"
              >
                <span
                  className={cn(
                    "flex size-11 items-center justify-center rounded-full border bg-charcoal/85 text-[14px] font-semibold text-cream tabular-nums backdrop-blur-sm transition-[transform,border-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:scale-105 group-hover:border-gold group-focus-visible:ring-2 group-focus-visible:ring-cream group-active:scale-95",
                    lit ? "scale-105 border-gold" : "border-gold/50",
                  )}
                >
                  {item.ids.length}
                </span>
              </button>
            );
          }

          const tour = tourById.get(item.id);
          if (!tour) return null;
          const on = item.id === activeId;
          const labelled = on || item.id === hoveredId;
          const labelLeft = tour.labelSide === "left";
          return (
            <button
              key={tour.id}
              type="button"
              data-lng={lng}
              data-lat={lat}
              aria-label={tour.name}
              aria-pressed={on}
              onClick={() => onSelect(tour.id)}
              className={cn("group pointer-events-auto absolute flex size-14 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center outline-none", on ? "z-20" : "z-10")}
            >
              {/* Scale, not size, changes with selection, so only transform animates */}
              <span
                className={cn(
                  "relative block size-14 overflow-hidden rounded-full border-2 bg-charcoal transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] group-focus-visible:ring-2 group-focus-visible:ring-cream group-active:scale-[0.72]",
                  on
                    ? "scale-100 border-gold shadow-[0_0_0_6px] shadow-gold/25"
                    : cn("border-gold/70 group-hover:scale-[0.88]", labelled ? "scale-[0.88]" : "scale-[0.78]"),
                )}
              >
                {tour.image && <Image src={tour.image} alt="" fill sizes="56px" loading="eager" className="object-cover" />}
              </span>
              <span
                aria-hidden="true"
                className={cn(
                  "pointer-events-none absolute top-1/2 -translate-y-1/2 rounded-full bg-ink/80 px-2.5 py-1 text-[10.5px] font-semibold tracking-[1.6px] whitespace-nowrap uppercase backdrop-blur-sm transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100",
                  labelLeft ? "right-[calc(100%+2px)]" : "left-[calc(100%+2px)]",
                  labelled ? "text-gold opacity-100" : "text-cream opacity-0",
                )}
              >
                {tour.mapLabel}
              </span>
            </button>
          );
        })}
      </div>

      <p className="pointer-events-none absolute right-4 bottom-10 z-10 flex items-center gap-2 text-[11px] text-muted">
        <span aria-hidden="true" className="size-1.5 rounded-full bg-cream" />
        Pickup in Lisbon
      </p>
    </div>
  );
}
