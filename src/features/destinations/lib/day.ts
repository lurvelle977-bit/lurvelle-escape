// Time and distance maths for the day scrubber: where the car is, and what the clock says, at any moment of a tour.

// Every tour starts with a pickup in Lisbon at this time (minutes after midnight)
export const PICKUP_MINUTES = 9 * 60;

export type DayPhase = "outbound" | "onsite" | "return" | "home";

// "09:05"
export function formatClock(totalMinutes: number) {
  const minutes = Math.round(totalMinutes) % (24 * 60);
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

// The day is: drive out, time at the destination, drive back. `progress` runs from 0 (pickup) to 1 (back in Lisbon).
// `routeFraction` is how far along the route from Lisbon the car is (0 = Lisbon, 1 = the destination).
export function dayAt(progress: number, driveSeconds: number, totalSeconds: number): { phase: DayPhase; routeFraction: number; clock: string } {
  const seconds = Math.min(Math.max(progress, 0), 1) * totalSeconds;
  const backStart = totalSeconds - driveSeconds;
  let phase: DayPhase;
  let routeFraction: number;
  if (seconds >= totalSeconds) {
    phase = "home";
    routeFraction = 0;
  } else if (seconds <= driveSeconds) {
    phase = "outbound";
    routeFraction = seconds / driveSeconds;
  } else if (seconds < backStart) {
    phase = "onsite";
    routeFraction = 1;
  } else {
    phase = "return";
    routeFraction = 1 - (seconds - backStart) / driveSeconds;
  }
  return { phase, routeFraction, clock: formatClock(PICKUP_MINUTES + seconds / 60) };
}

// The start of a polyline up to `fraction` of its length (used to draw a route progressively)
export function lineUpTo(points: [number, number][], fraction: number): [number, number][] {
  const end = pointAlong(points, fraction);
  if (!end || points.length < 2) return end ? [end] : [];
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let remaining = Math.min(Math.max(fraction, 0), 1) * total;
  const kept: [number, number][] = [points[0]];
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i]) break;
    remaining -= lengths[i];
    kept.push(points[i + 1]);
  }
  kept.push(end);
  return kept;
}

// The point `fraction` of the way along a polyline, measured by length (null for an empty line)
export function pointAlong(points: [number, number][], fraction: number): [number, number] | null {
  if (points.length === 0) return null;
  const lengths = points.slice(1).map(([x, y], i) => Math.hypot(x - points[i][0], y - points[i][1]));
  const total = lengths.reduce((sum, length) => sum + length, 0);
  if (total === 0) return points[0];
  let remaining = Math.min(Math.max(fraction, 0), 1) * total;
  for (let i = 0; i < lengths.length; i++) {
    if (remaining <= lengths[i] || i === lengths.length - 1) {
      const t = lengths[i] === 0 ? 0 : Math.min(remaining / lengths[i], 1);
      return [points[i][0] + (points[i + 1][0] - points[i][0]) * t, points[i][1] + (points[i + 1][1] - points[i][1]) * t];
    }
    remaining -= lengths[i];
  }
  return points[points.length - 1];
}
