// Groups map points that would overlap on screen into one numbered bubble.

export type MapPoint = { id: string; x: number; y: number };

export type MapItem =
  | { kind: "pin"; id: string; x: number; y: number }
  | { kind: "cluster"; ids: string[]; x: number; y: number };

// `pxPerUnit` is the current zoom (screen pixels per map unit); points closer than `thresholdPx` merge.
// The `keepApart` point (the selected destination) is never merged, so it always shows its photo.
export function clusterPoints(points: MapPoint[], pxPerUnit: number, thresholdPx: number, keepApart: string | null): MapItem[] {
  const items: MapItem[] = [];
  const free = points.filter((p) => p.id !== keepApart);
  const taken = new Set<string>();

  for (const leader of free) {
    if (taken.has(leader.id)) continue;
    const group = free.filter((p) => !taken.has(p.id) && Math.hypot(p.x - leader.x, p.y - leader.y) * pxPerUnit < thresholdPx);
    group.forEach((p) => taken.add(p.id));
    if (group.length === 1) {
      items.push({ kind: "pin", id: leader.id, x: leader.x, y: leader.y });
    } else {
      const x = group.reduce((sum, p) => sum + p.x, 0) / group.length;
      const y = group.reduce((sum, p) => sum + p.y, 0) / group.length;
      items.push({ kind: "cluster", ids: group.map((p) => p.id), x, y });
    }
  }

  const kept = points.find((p) => p.id === keepApart);
  if (kept) items.push({ kind: "pin", id: kept.id, x: kept.x, y: kept.y });
  return items;
}
