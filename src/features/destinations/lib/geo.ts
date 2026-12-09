import type { Tour } from "@/content/tours";
import routesJson from "../data/routes.json";
import { HOME_LOCATION } from "../data/filters";

// Driving route from Lisbon, precomputed by scripts/generate-routes.mjs
export type DrivingRoute = {
  points: [number, number][];
  // metres
  distance: number;
  // seconds
  duration: number;
};

// JSON imports widen tuples to number[][], so assert the generated shape
const routes = routesJson as unknown as Record<string, DrivingRoute>;

// Earth radius used by Leaflet (metres)
const EARTH_RADIUS = 6371000;

// Straight-line distance between two points in metres
export function distanceInMeters(lat1: number, lon1: number, lat2: number, lon2: number) {
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

// True when the tour starts inside Lisbon itself (no route line)
export function isInCity(tour: Tour) {
  return Math.hypot(tour.lon - HOME_LOCATION.lon, tour.lat - HOME_LOCATION.lat) < 0.05;
}

export function getRoute(tour: Tour): DrivingRoute | undefined {
  return routes[tour.id];
}

// Drive from Lisbon as display strings: "123 km" and "1 h 30 min". Null inside the city.
// `time` and `seconds` are null when only a straight-line estimate exists (no generated route).
export function getDrive(tour: Tour): { distance: string; time: string | null; seconds: number | null } | null {
  if (isInCity(tour)) return null;
  const route = getRoute(tour);
  if (!route) {
    const km = Math.round(distanceInMeters(HOME_LOCATION.lat, HOME_LOCATION.lon, tour.lat, tour.lon) / 1000);
    return { distance: `≈ ${km} km`, time: null, seconds: null };
  }
  return { distance: `${Math.round(route.distance / 1000)} km`, time: formatDriveTime(route.duration), seconds: route.duration };
}

// "1 h 30 min", "41 min" or "2 h"
export function formatDriveTime(seconds: number) {
  const total = Math.round(seconds / 60);
  const hours = Math.floor(total / 60);
  const minutes = total % 60;
  return [hours && `${hours} h`, (minutes || !hours) && `${minutes} min`].filter(Boolean).join(" ");
}
