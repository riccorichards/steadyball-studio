import { dist, listStaticLandmarks, shapeCentroid, X_TO_M, Y_TO_M, type P } from "@pss/geometry";

export const SNAP_M = 1.5;

interface SnapTarget {
  label: string;
  /** A point, or a vertical (x) / horizontal (y) line in normalized units. */
  p?: P;
  x?: number;
  y?: number;
}

const TARGETS: SnapTarget[] = (() => {
  const t: SnapTarget[] = [];
  for (const d of listStaticLandmarks()) {
    if (d.shape.kind === "point") t.push({ label: d.label, p: d.shape.p });
    if (d.group === "zones") t.push({ label: `${d.label} centre`, p: shapeCentroid(d.shape) });
  }
  // Channel and lane lines across the pitch, thirds and box edges along it.
  for (const [x, label] of [
    [20, "Left wing line"],
    [36, "Left half-space line"],
    [64, "Right half-space line"],
    [80, "Right wing line"],
    [50, "Centre line"],
  ] as const)
    t.push({ label, x });
  for (const [y, label] of [
    [100 / 3, "Defensive third line"],
    [50, "Halfway line"],
    [200 / 3, "Final third line"],
    [84.286, "Edge of the box"],
    [15.714, "Edge of own box"],
  ] as const)
    t.push({ label, y });
  return t;
})();

/**
 * Snap a dropped point to the nearest landmark within 1.5 m. Points beat lines;
 * a point near two lines snaps to both (their crossing).
 */
export function snapPoint(p: P, enabled = true): { at: P; label?: string } {
  if (!enabled) return { at: p };
  let best: { at: P; label: string; d: number } | null = null;
  for (const t of TARGETS) {
    if (!t.p) continue;
    const d = dist(p, t.p);
    if (d <= SNAP_M && (!best || d < best.d)) best = { at: t.p, label: t.label, d };
  }
  if (best) return { at: best.at, label: best.label };
  let x = p.x;
  let y = p.y;
  const labels: string[] = [];
  let bx = SNAP_M;
  let by = SNAP_M;
  for (const t of TARGETS) {
    if (t.x !== undefined && Math.abs(t.x - p.x) * X_TO_M <= bx) {
      bx = Math.abs(t.x - p.x) * X_TO_M;
      x = t.x;
      labels[0] = t.label;
    }
    if (t.y !== undefined && Math.abs(t.y - p.y) * Y_TO_M <= by) {
      by = Math.abs(t.y - p.y) * Y_TO_M;
      y = t.y;
      labels[1] = t.label;
    }
  }
  const label = labels.filter(Boolean).join(" × ");
  return label ? { at: { x, y }, label } : { at: p };
}
