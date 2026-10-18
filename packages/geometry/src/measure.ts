import { EPS, VISION_HALF_ANGLE } from "./constants";
import { toM } from "./convert";
import type { M, P } from "./types";

/** Distance in metres. */
export function dist(a: P, b: P): number {
  const A = toM(a);
  const B = toM(b);
  return Math.hypot(B.mx - A.mx, B.my - A.my);
}

export function distM(a: M, b: M): number {
  return Math.hypot(b.mx - a.mx, b.my - a.my);
}

/** Normalize degrees into (−180, 180]. */
export function normAngle(deg: number): number {
  const r = ((((deg + 180) % 360) + 360) % 360) - 180;
  return r === -180 ? 180 : r;
}

/** Bearing in metre space: 0 = towards y = 100, 90 = towards x = 100. */
export function angleTo(from: P, to: P): number {
  const A = toM(from);
  const B = toM(to);
  return normAngle((Math.atan2(B.mx - A.mx, B.my - A.my) * 180) / Math.PI);
}

/** Signed turn from a to b, in (−180, 180]. */
export function angleDiff(a: number, b: number): number {
  return normAngle(b - a);
}

/** Unit vector in metre space for a bearing. */
export function bearingVec(deg: number): M {
  const r = (deg * Math.PI) / 180;
  return { mx: Math.sin(r), my: Math.cos(r) };
}

/** Can a player facing `facing` see `target`? */
export function sees(
  player: { at: P; facing?: number },
  target: P,
  halfAngle: number = VISION_HALF_ANGLE,
): boolean {
  return visionMargin(player, target, halfAngle) >= -EPS;
}

/** Degrees of slack left before `target` leaves the vision cone (negative = outside). */
export function visionMargin(
  player: { at: P; facing?: number },
  target: P,
  halfAngle: number = VISION_HALF_ANGLE,
): number {
  if (dist(player.at, target) < EPS) return halfAngle;
  const off = Math.abs(angleDiff(player.facing ?? 0, angleTo(player.at, target)));
  return halfAngle - off;
}

/** Distance in metres from p to segment ab, plus where along it (t in 0..1). */
export function pointSegment(p: P, a: P, b: P): { d: number; t: number } {
  const Pm = toM(p);
  const A = toM(a);
  const B = toM(b);
  return pointSegmentM(Pm, A, B);
}

export function pointSegmentM(p: M, a: M, b: M): { d: number; t: number } {
  const vx = b.mx - a.mx;
  const vy = b.my - a.my;
  const len2 = vx * vx + vy * vy;
  let t = len2 < EPS ? 0 : ((p.mx - a.mx) * vx + (p.my - a.my) * vy) / len2;
  t = Math.max(0, Math.min(1, t));
  return { d: Math.hypot(a.mx + t * vx - p.mx, a.my + t * vy - p.my), t };
}

export type Blocker = P & { id?: string };

/**
 * Smallest distance (m) from any blocker centre to segment ab.
 * `min` is Infinity when there are no blockers.
 */
export function segmentClearance(
  a: P,
  b: P,
  blockers: readonly Blocker[],
): { min: number; blocker?: string; t?: number } {
  let best: { min: number; blocker?: string; t?: number } = { min: Infinity };
  for (const bl of blockers) {
    const { d, t } = pointSegment(bl, a, b);
    if (d < best.min) best = bl.id === undefined ? { min: d, t } : { min: d, blocker: bl.id, t };
  }
  return best;
}
