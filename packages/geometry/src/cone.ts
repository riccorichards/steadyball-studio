import { COVER_SHADOW_DEFAULTS, EPS } from "./constants";
import { fromM, toM } from "./convert";
import { bearingVec } from "./measure";
import { polygon } from "./shapes";
import type { P, Polygon } from "./types";

export interface ShadowOpts {
  lengthM?: number;
  halfAngle?: number;
  baseWidthM?: number;
}

/**
 * D2: the cover shadow behind a presser, shaded away from the ball.
 * A trapezoid: `baseWidthM` wide at the presser, widening by `halfAngle` each side
 * over `lengthM`. Empty polygon when ball and presser coincide.
 */
export function shadowCone(presser: P, ball: P, opts: ShadowOpts = {}): Polygon {
  const L = opts.lengthM ?? COVER_SHADOW_DEFAULTS.lengthM;
  const half = opts.halfAngle ?? COVER_SHADOW_DEFAULTS.halfAngle;
  const h0 = (opts.baseWidthM ?? COVER_SHADOW_DEFAULTS.baseWidthM) / 2;
  const A = toM(presser);
  const B = toM(ball);
  const dx = A.mx - B.mx;
  const dy = A.my - B.my;
  const len = Math.hypot(dx, dy);
  if (len < EPS) return polygon([]);
  const ux = dx / len;
  const uy = dy / len;
  const px = uy; // perpendicular (right of the axis)
  const py = -ux;
  const h1 = h0 + L * Math.tan((half * Math.PI) / 180);
  const at = (along: number, side: number) =>
    fromM({ mx: A.mx + ux * along + px * side, my: A.my + uy * along + py * side });
  return polygon([at(0, h0), at(L, h1), at(L, -h1), at(0, -h0)]);
}

/**
 * A vision sector from `at`, centred on `facing`, approximated with straight edges.
 * halfAngle ≥ 180 gives a full disc (no apex).
 */
export function sectorPolygon(at: P, facing: number, halfAngle: number, rangeM: number, steps = 24): Polygon {
  const A = toM(at);
  const pts: P[] = [];
  const full = halfAngle >= 180;
  const span = full ? 360 : 2 * halfAngle;
  const n = Math.max(2, steps);
  if (!full) pts.push(at);
  for (let i = 0; i <= n; i++) {
    if (full && i === n) break;
    const v = bearingVec(facing - (full ? 180 : halfAngle) + (span * i) / n);
    pts.push(fromM({ mx: A.mx + v.mx * rangeM, my: A.my + v.my * rangeM }));
  }
  return polygon(pts);
}
