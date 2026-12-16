/**
 * The scene's small maths, moved unchanged from cinematic/pitch-map/assets/pitch-map.js: eases,
 * keyframed tracks, the camera spline, slow-motion time warps and moves. No DOM here, so the check
 * and the tests use the same numbers the render draws.
 */
import type { Pt } from "./page";

export type Ease = (p: number) => number;
export type EaseResolver = (name: string) => Ease;

/** GSAP 3's eases by name (power1-4, sine, expo, circ, back(s)), the same formulas, so the scene
 *  draws the same with or without GSAP loaded. In the render the browser passes gsap.parseEase. */
export const ease: EaseResolver = (name) => {
  if (name === "linear" || name === "none") return (p) => p;
  const m = /^(power([0-4])|quad|cubic|quart|quint|sine|expo|circ|back(?:\(([\d.]+)\))?)(?:\.(in|out|inOut))?$/.exec(
    name.replace(/^back\.(in|out|inOut)\(([\d.]+)\)$/, "back($2).$1"),
  );
  if (!m) throw new Error(`Unknown ease "${name}"`);
  const fam = m[1]!, type = (m[4] ?? "out") as "in" | "out" | "inOut";
  let easeIn: Ease;
  if (m[2] != null || ["quad", "cubic", "quart", "quint"].includes(fam)) {
    const power = m[2] != null ? Number(m[2]) + 1 : { quad: 2, cubic: 3, quart: 4, quint: 5 }[fam as "quad"];
    easeIn = power === 1 ? (p) => p : (p) => p ** power;
  } else if (fam === "sine") easeIn = (p) => (p === 1 ? 1 : -Math.cos(p * (Math.PI / 2)) + 1);
  else if (fam === "expo") easeIn = (p) => (p ? 2 ** (10 * (p - 1)) : 0);
  else if (fam === "circ") easeIn = (p) => -(Math.sqrt(1 - p * p) - 1);
  else {
    const s = m[3] != null ? Number(m[3]) : 1.70158;
    easeIn = (p) => (p ? p * p * ((s + 1) * p - s) : 0);
  }
  if (type === "in") return easeIn;
  if (type === "out") return (p) => 1 - easeIn(1 - p);
  return (p) => (p < 0.5 ? easeIn(p * 2) / 2 : 1 - easeIn((1 - p) * 2) / 2);
};

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export function lerp(a: number, b: number, k: number): number;
export function lerp(a: readonly number[], b: readonly number[], k: number): number[];
export function lerp(a: number | readonly number[], b: number | readonly number[], k: number): number | number[] {
  if (Array.isArray(a)) return a.map((v, i) => v + ((b as number[])[i]! - v) * k);
  return (a as number) + ((b as number) - (a as number)) * k;
}

/** A keyframed number: keys [t, value, ease]; holds before the first and after the last. */
export interface Track {
  (t: number): number;
  /** go from the current value at t to v at t + d (calls must be in time order) */
  to(t: number, v: number, d?: number, easeName?: string): Track;
}
export function track(initial: number, E: EaseResolver = ease): Track {
  const keys: [number, number, Ease][] = [];
  const f = ((t: number) => {
    if (!keys.length || t <= keys[0]![0]) return keys.length ? keys[0]![1] : initial;
    for (let i = 1; i < keys.length; i++) {
      if (t <= keys[i]![0]) {
        const a = keys[i - 1]!, b = keys[i]!;
        const p = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
        return lerp(a[1], b[1], b[2](clamp(p, 0, 1)));
      }
    }
    return keys[keys.length - 1]![1];
  }) as Track;
  f.to = (t, v, d = 0.35, easeName = "power2.out") => {
    const now = f(t);
    keys.push([t, now, E("linear")], [t + Math.max(d, 0.001), v, E(easeName)]);
    keys.sort((a, b) => a[0] - b[0]);
    return f;
  };
  return f;
}

/** A camera pose: [target mx, target my, yaw deg, elevation deg, distance m]. */
export type Pose = [number, number, number, number, number];
/** A camera key: [t, pose, hold]. */
export type CamKey = [number, Pose, boolean];

/** Cubic Hermite through camera keys: velocity stays continuous, so the camera never stops at a seam. */
export function spline(keys: readonly CamKey[]): (t: number) => Pose {
  const n = keys.length, m: number[][] = [];
  for (let i = 0; i < n; i++) {
    const a = keys[Math.max(0, i - 1)]!, b = keys[Math.min(n - 1, i + 1)]!;
    // a key marked "hold" has zero velocity: the camera rests on it
    m.push(keys[i]![2] ? keys[i]![1].map(() => 0) : keys[i]![1].map((_, j) => (b[1][j]! - a[1][j]!) / (b[0] - a[0] || 1)));
  }
  return (t) => {
    if (t <= keys[0]![0]) return keys[0]![1];
    if (t >= keys[n - 1]![0]) return keys[n - 1]![1];
    let i = 0;
    while (t > keys[i + 1]![0]) i++;
    const t0 = keys[i]![0], h = keys[i + 1]![0] - t0, s = (t - t0) / h;
    const s2 = s * s, s3 = s2 * s;
    const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
    return keys[i]![1].map((p0, j) => h00 * p0 + h10 * h * m[i]![j]! + h01 * keys[i + 1]![1][j]! + h11 * h * m[i + 1]![j]!) as Pose;
  };
}

/** Slow motion: reel time -> action time through [reelT, actionT] points (piecewise linear;
 *  a slope under 1 is slow motion). Holds before the first and after the last point. */
export function warp(points: readonly [number, number][]): (t: number) => number {
  return (t) => {
    if (t <= points[0]![0]) return points[0]![1];
    for (let i = 1; i < points.length; i++) {
      if (t <= points[i]![0]) {
        const a = points[i - 1]!, b = points[i]!;
        return a[1] + ((t - a[0]) / (b[0] - a[0])) * (b[1] - a[1]);
      }
    }
    return points[points.length - 1]![1];
  };
}

/** a point moving from a to b over action time [t0, t1] with an ease */
export function move(a: Pt, b: Pt, t0: number, t1: number, easeName = "linear", E: EaseResolver = ease): (m: number) => Pt {
  const e = E(easeName);
  return (m) => lerp(a, b, e(clamp((m - t0) / (t1 - t0), 0, 1))) as Pt;
}

/* ── the camera and the projection (the scene's, without the SVG) ── */

const D2R = Math.PI / 180;
const dot = (a: number[], b: number[]) => a[0]! * b[0]! + a[1]! * b[1]! + a[2]! * b[2]!;
const cross = (a: number[], b: number[]) => [a[1]! * b[2]! - a[2]! * b[1]!, a[2]! * b[0]! - a[0]! * b[2]!, a[0]! * b[1]! - a[1]! * b[0]!];
const norm = (a: number[]) => {
  const l = Math.hypot(a[0]!, a[1]!, a[2]!) || 1;
  return [a[0]! / l, a[1]! / l, a[2]! / l];
};
export const PITCH = { w: 68, l: 105 };
/** page metres (mx, my[, h]) -> world metres. The world has their goal line at y = 0 and z up; that
 *  frame is mirror-handed, so x is flipped (68 - mx) to keep our left on the screen's left when the
 *  camera looks up the pitch from behind our goal (the page: left and right are our team's). */
export const V = (p: readonly number[]): [number, number, number] => [PITCH.w - p[0]!, PITCH.l - p[1]!, p[2] ?? 0];

export interface Lens {
  cx: number;
  cy: number;
  f: number;
}
export const LENS: Lens = { cx: 510, cy: 1040, f: 1150 };
export const NEAR = 0.6;
/** player height in metres (the figure is scaled to it) */
export const PLAYER_H = 2.8;

export interface Camera {
  C: number[];
  f: number[];
  r: number[];
  u: number[];
  lens: Lens;
}
export function camera(k: Pose, lens: Lens = LENS): Camera {
  const [tmx, tmy, yaw, elev, dist] = k;
  const [tx, ty] = V([tmx, tmy]);
  const yr = yaw * D2R, er = elev * D2R;
  const C = [tx + dist * Math.cos(er) * Math.sin(yr), ty + dist * Math.cos(er) * Math.cos(yr), dist * Math.sin(er)];
  const f = norm([tx - C[0]!, ty - C[1]!, -C[2]!]);
  const r = norm([f[1]!, -f[0]!, 0]);
  const u = cross(r, f);
  return { C, f, r, u, lens };
}
export const toCam = (cam: Camera, pv: readonly number[]): [number, number, number] => {
  const v = [pv[0]! - cam.C[0]!, pv[1]! - cam.C[1]!, (pv[2] ?? 0) - cam.C[2]!];
  return [dot(v, cam.r), dot(v, cam.u), dot(v, cam.f)];
};
export const scr = (cam: Camera, c: readonly number[]): Pt => [cam.lens.cx + (cam.lens.f * c[0]!) / c[2]!, cam.lens.cy - (cam.lens.f * c[1]!) / c[2]!];
/** page metres (with an optional height) -> screen pixels, or null behind the near plane */
export function project(cam: Camera, p: readonly number[]): Pt | null {
  const c = toCam(cam, V(p));
  return c[2] > NEAR ? scr(cam, c) : null;
}

/** a camera pose that frames a page rectangle: centre, and a distance that fits its width */
export function frame(rect: readonly number[], o: { shift?: number; yaw?: number; elev?: number; fill?: number } = {}, lens: Lens = LENS): Pose {
  const w = Math.max(rect[1]! - rect[0]!, (rect[3]! - rect[2]!) * 0.9);
  return [(rect[0]! + rect[1]!) / 2, (rect[2]! + rect[3]!) / 2 + (o.shift ?? 0), o.yaw ?? 0, o.elev ?? 55, (lens.f * w) / ((o.fill ?? 0.7) * 1080)];
}
