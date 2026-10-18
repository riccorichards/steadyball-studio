import { EPS, X_TO_M, Y_TO_M } from "./constants";
import { fromM, toM } from "./convert";
import { dist, pointSegmentM } from "./measure";
import type { M, P, Polygon, Rect, Shape } from "./types";

export const rect = (x0: number, x1: number, y0: number, y1: number): Shape => ({
  kind: "rect",
  x0: Math.min(x0, x1),
  x1: Math.max(x0, x1),
  y0: Math.min(y0, y1),
  y1: Math.max(y0, y1),
});
export const polygon = (pts: P[]): Polygon => ({ kind: "polygon", pts });
export const segment = (a: P, b: P): Shape => ({ kind: "segment", a, b });
export const point = (p: P): Shape => ({ kind: "point", p });
export const circle = (c: P, rM: number): Shape => ({ kind: "circle", c, rM });

export const isArea = (s: Shape): boolean =>
  s.kind === "rect" || s.kind === "circle" || (s.kind === "polygon" && s.pts.length >= 3);

/** Ray-casting point-in-polygon. Scaling preserves the test, so normalized space is fine. */
export function pointInPolygon(p: P, pts: readonly P[]): boolean {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const a = pts[i]!;
    const b = pts[j]!;
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) {
      inside = !inside;
    }
  }
  return inside;
}

function distToPolylineM(p: M, pts: readonly M[], closed: boolean): number {
  if (pts.length === 0) return Infinity;
  if (pts.length === 1) return Math.hypot(pts[0]!.mx - p.mx, pts[0]!.my - p.my);
  let best = Infinity;
  const n = closed ? pts.length : pts.length - 1;
  for (let i = 0; i < n; i++) {
    const a = pts[i]!;
    const b = pts[(i + 1) % pts.length]!;
    best = Math.min(best, pointSegmentM(p, a, b).d);
  }
  return best;
}

/**
 * Signed distance in metres: negative inside an area, positive outside.
 * Points, segments and degenerate polygons are never "inside" (distance ≥ 0).
 */
export function signedDistanceToShape(p: P, s: Shape): number {
  const pm = toM(p);
  switch (s.kind) {
    case "rect": {
      const a = toM({ x: s.x0, y: s.y0 });
      const b = toM({ x: s.x1, y: s.y1 });
      const dx = Math.max(a.mx - pm.mx, pm.mx - b.mx);
      const dy = Math.max(a.my - pm.my, pm.my - b.my);
      const outside = Math.hypot(Math.max(dx, 0), Math.max(dy, 0));
      const inside = Math.min(Math.max(dx, dy), 0);
      return outside + inside;
    }
    case "circle":
      return dist(p, s.c) - s.rM;
    case "polygon": {
      const ptsM = s.pts.map(toM);
      if (s.pts.length < 3) return distToPolylineM(pm, ptsM, false);
      const d = distToPolylineM(pm, ptsM, true);
      return pointInPolygon(p, s.pts) ? -d : d;
    }
    case "segment":
      return pointSegmentM(pm, toM(s.a), toM(s.b)).d;
    case "point":
      return dist(p, s.p);
  }
}

/** Inside (or on) an area; for points and segments, within 1e-9 m. */
export function inShape(p: P, s: Shape): boolean {
  return signedDistanceToShape(p, s) <= EPS;
}

/** Bounding rectangle in normalized coordinates. */
export function shapeBounds(s: Shape): Rect {
  switch (s.kind) {
    case "rect":
      return { x0: s.x0, x1: s.x1, y0: s.y0, y1: s.y1 };
    case "circle": {
      const c = toM(s.c);
      const a = fromM({ mx: c.mx - s.rM, my: c.my - s.rM });
      const b = fromM({ mx: c.mx + s.rM, my: c.my + s.rM });
      return { x0: a.x, x1: b.x, y0: a.y, y1: b.y };
    }
    case "polygon":
    case "segment":
    case "point": {
      const pts = s.kind === "polygon" ? s.pts : s.kind === "segment" ? [s.a, s.b] : [s.p];
      if (pts.length === 0) return { x0: 0, x1: 0, y0: 0, y1: 0 };
      const xs = pts.map((q) => q.x);
      const ys = pts.map((q) => q.y);
      return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) };
    }
  }
}

/** A representative point: centre for rect/circle, vertex mean for polygons. */
export function shapeCentroid(s: Shape): P {
  switch (s.kind) {
    case "rect":
      return { x: (s.x0 + s.x1) / 2, y: (s.y0 + s.y1) / 2 };
    case "circle":
      return s.c;
    case "polygon": {
      const n = s.pts.length || 1;
      return {
        x: s.pts.reduce((t, q) => t + q.x, 0) / n,
        y: s.pts.reduce((t, q) => t + q.y, 0) / n,
      };
    }
    case "segment":
      return { x: (s.a.x + s.b.x) / 2, y: (s.a.y + s.b.y) / 2 };
    case "point":
      return s.p;
  }
}

/** Convex hull (monotone chain), counter-clockwise in metre space. */
export function convexHull(points: readonly P[]): P[] {
  const pts = [...points].sort((a, b) => a.x - b.x || a.y - b.y);
  if (pts.length < 3) return pts;
  const cross = (o: P, a: P, b: P): number => {
    const O = toM(o);
    const A = toM(a);
    const B = toM(b);
    return (A.mx - O.mx) * (B.my - O.my) - (A.my - O.my) * (B.mx - O.mx);
  };
  const lower: P[] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2]!, lower[lower.length - 1]!, p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: P[] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i]!;
    while (upper.length >= 2 && cross(upper[upper.length - 2]!, upper[upper.length - 1]!, p) <= 0) upper.pop();
    upper.push(p);
  }
  return lower.slice(0, -1).concat(upper.slice(0, -1));
}

/** Area in square metres (shoelace). */
export function polygonAreaM2(pts: readonly P[]): number {
  let s = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = toM(pts[i]!);
    const b = toM(pts[(i + 1) % pts.length]!);
    s += a.mx * b.my - b.mx * a.my;
  }
  return Math.abs(s) / 2;
}

/** Area in square metres for any shape (0 for points and segments). */
export function shapeAreaM2(s: Shape): number {
  switch (s.kind) {
    case "rect":
      return (s.x1 - s.x0) * X_TO_M * (s.y1 - s.y0) * Y_TO_M;
    case "circle":
      return Math.PI * s.rM * s.rM;
    case "polygon":
      return s.pts.length < 3 ? 0 : polygonAreaM2(s.pts);
    default:
      return 0;
  }
}
