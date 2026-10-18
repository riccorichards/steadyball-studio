import { EPS } from "./constants";
import { clampToPitch, fromM, toM } from "./convert";
import { distM, pointSegmentM } from "./measure";
import type { M, P } from "./types";

export function pathLengthM(path: readonly P[]): number {
  let L = 0;
  for (let i = 1; i < path.length; i++) L += distM(toM(path[i - 1]!), toM(path[i]!));
  return L;
}

/** Ramer–Douglas–Peucker simplification with tolerance in metres. */
export function rdp(path: readonly P[], epsilonM: number): P[] {
  if (path.length < 3) return [...path];
  const pts = path.map(toM);
  const keep = new Array<boolean>(pts.length).fill(false);
  keep[0] = true;
  keep[pts.length - 1] = true;
  const stack: Array<[number, number]> = [[0, pts.length - 1]];
  while (stack.length) {
    const [s, e] = stack.pop()!;
    let maxD = -1;
    let idx = -1;
    for (let i = s + 1; i < e; i++) {
      const d = pointSegmentM(pts[i]!, pts[s]!, pts[e]!).d;
      if (d > maxD) {
        maxD = d;
        idx = i;
      }
    }
    if (idx !== -1 && maxD > epsilonM) {
      keep[idx] = true;
      stack.push([s, idx], [idx, e]);
    }
  }
  return path.filter((_, i) => keep[i]);
}

/** Uniform Catmull-Rom through the points, sampled about every `spacingM` metres. */
export function catmullRom(path: readonly P[], spacingM = 0.5): P[] {
  if (path.length < 3) return [...path];
  const pts = path.map(toM);
  const out: M[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] ?? pts[i]!;
    const p1 = pts[i]!;
    const p2 = pts[i + 1]!;
    const p3 = pts[i + 2] ?? p2;
    const n = Math.max(1, Math.ceil(distM(p1, p2) / spacingM));
    for (let k = 0; k < n; k++) {
      const t = k / n;
      const t2 = t * t;
      const t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) =>
        0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push({ mx: f(p0.mx, p1.mx, p2.mx, p3.mx), my: f(p0.my, p1.my, p2.my, p3.my) });
    }
  }
  out.push(pts[pts.length - 1]!);
  return out.map((m) => clampToPitch(fromM(m)));
}

/** Point at a given distance (m) along the path, clamped to its ends. */
export function pointAtDistanceM(path: readonly P[], dM: number): P {
  if (path.length === 0) throw new Error("pointAtDistanceM: empty path");
  if (dM <= 0 || path.length === 1) return path[0]!;
  let left = dM;
  for (let i = 1; i < path.length; i++) {
    const a = toM(path[i - 1]!);
    const b = toM(path[i]!);
    const seg = distM(a, b);
    if (left <= seg) {
      const t = seg < EPS ? 0 : left / seg;
      return fromM({ mx: a.mx + (b.mx - a.mx) * t, my: a.my + (b.my - a.my) * t });
    }
    left -= seg;
  }
  return path[path.length - 1]!;
}

/** Point at fraction t (0..1) of the path's length in metres. */
export function sampleAt(path: readonly P[], t: number): P {
  return pointAtDistanceM(path, Math.max(0, Math.min(1, t)) * pathLengthM(path));
}

/** n points spread evenly by arc length (n ≥ 2). */
export function resample(path: readonly P[], n: number): P[] {
  if (path.length === 0) return [];
  const L = pathLengthM(path);
  const count = Math.max(2, Math.floor(n));
  return Array.from({ length: count }, (_, i) => pointAtDistanceM(path, (L * i) / (count - 1)));
}

export interface SmoothOpts {
  /** RDP tolerance in metres (default 0.8). */
  epsilon?: number;
  /** If set, resample the result to exactly this many points. */
  samples?: number;
  /** Catmull-Rom sample spacing in metres (default 0.5). */
  spacingM?: number;
}

/** Finger path → judged path: drop duplicates, RDP, then Catmull-Rom. */
export function smoothPath(raw: readonly P[], opts: SmoothOpts = {}): P[] {
  const dedup: P[] = [];
  for (const p of raw) {
    const last = dedup[dedup.length - 1];
    if (!last || distM(toM(last), toM(p)) > 1e-6) dedup.push(p);
  }
  if (dedup.length < 2) return dedup;
  const simple = rdp(dedup, opts.epsilon ?? 0.8);
  const curve = catmullRom(simple, opts.spacingM ?? 0.5);
  return opts.samples ? resample(curve, opts.samples) : curve;
}
