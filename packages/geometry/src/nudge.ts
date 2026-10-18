import { EPS, MIN_PLAYER_GAP_M } from "./constants";
import { fromM, onPitch, toM } from "./convert";
import { dist } from "./measure";
import type { P } from "./types";

export interface NudgeOpts {
  stepM?: number;
  maxM?: number;
  angles?: number;
}

/**
 * Overlap auto-nudge: the closest on-pitch spot at least `minGap` metres from all `others`.
 * Searches rings outward, starting in the direction away from the nearest player.
 * Deterministic. Returns `p` unchanged if it is already free, or if nothing is found.
 */
export function nearestFreeSpot(
  p: P,
  others: readonly P[],
  minGap: number = MIN_PLAYER_GAP_M,
  opts: NudgeOpts = {},
): P {
  const ok = (q: P) => onPitch(q) && others.every((o) => dist(q, o) >= minGap - EPS);
  if (ok(p)) return p;

  const step = opts.stepM ?? 0.25;
  const maxR = opts.maxM ?? 12;
  const n = opts.angles ?? 32;
  const Pm = toM(p);

  let nearest: P | undefined;
  let nd = Infinity;
  for (const o of others) {
    const d = dist(p, o);
    if (d < nd) {
      nd = d;
      nearest = o;
    }
  }
  let base = 0;
  if (nearest && nd > EPS) {
    const N = toM(nearest);
    base = Math.atan2(Pm.mx - N.mx, Pm.my - N.my);
  }

  // Fan out from the base direction: 0, +1, −1, +2, −2, …
  const order: number[] = [0];
  for (let k = 1; order.length < n; k++) {
    order.push(k);
    if (order.length < n) order.push(-k);
  }

  for (let r = step; r <= maxR + EPS; r += step) {
    for (const k of order) {
      const a = base + (k * 2 * Math.PI) / n;
      const q = fromM({ mx: Pm.mx + r * Math.sin(a), my: Pm.my + r * Math.cos(a) });
      if (ok(q)) return q;
    }
  }
  return p;
}
