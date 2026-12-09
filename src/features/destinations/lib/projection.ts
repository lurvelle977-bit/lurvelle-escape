// Flat distance helpers for places in Portugal.
// Longitude degrees are shorter than latitude degrees away from the equator, so longitude is scaled by cos(latitude) to get
// "iso" coordinates where one unit is the same distance in both directions. Distances, clustering and the car's progress
// along a route are all measured in these units.

// cos(latitude) at the middle of the tour area (Lisbon is 38.7°N, Porto 41.2°N)
export const COS_LAT = Math.cos((39.5 * Math.PI) / 180);

// Screen pixels per iso unit at a given map zoom (the map uses 512px tiles, so the world is 512 × 2^zoom pixels wide)
export function pixelsPerUnit(zoom: number) {
  return (512 * 2 ** zoom) / (360 * COS_LAT);
}

export function toIso(lon: number, lat: number): [number, number] {
  return [lon * COS_LAT, lat];
}

export function fromIso(x: number, y: number): [number, number] {
  return [x / COS_LAT, y];
}
