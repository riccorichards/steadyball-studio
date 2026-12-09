/**
 * Plays as data: the players' start spots, their runs, and the ball's events (pass, dribble, touch,
 * shot). The engine works out the ball's path from the events, so no beat writes ball maths again.
 *
 * Times here are ACTION seconds (the play's own clock, 0 = the first event can start); the beat
 * maps reel time to action time through its slow-motion windows (actionClock).
 *
 * The ball is always where the last event left it: the first event starts at its player's foot
 * (`foot`, default 0.7 m from the player towards where the ball goes), every later event starts
 * where the previous one ended. A pass to a player ends 0.7 m in front of him, towards the passer.
 */
import type { BallEvent, PlayDef, Slowmo } from "@pss/schema";
import { clamp, ease as builtinEase, move, warp, type EaseResolver } from "./maths";
import type { Pt } from "./page";

const FOOT = 0.7;
const add = (a: Pt, b: readonly number[]): Pt => [a[0] + b[0]!, a[1] + b[1]!];
const toward = (a: Pt, b: Pt, m: number): Pt => {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  return [a[0] + (dx / l) * m, a[1] + (dy / l) * m];
};
const eventEnd = (e: BallEvent) => e.at + e.d + (e.type === "shot" && e.net ? NET_SECONDS : 0);
/** how long the ball takes to roll on into the net after a shot */
export const NET_SECONDS = 0.15;

export interface PassLine {
  /** action seconds the line starts */
  at: number;
  from: Pt;
  /** the head of the line (the ball, held at the end once the event is over) */
  head: (m: number) => Pt;
  kind: "dashed" | "zone";
}
export interface CompiledPlay {
  /** action seconds: when the last run or ball event ends */
  length: number;
  ids: string[];
  pos: Record<string, (m: number) => Pt>;
  ball: { pos: (m: number) => Pt; h: (m: number) => number } | null;
  lines: PassLine[];
  /** action seconds of every strike (pass, shot): the kick sound */
  kicks: number[];
  /** players with a trail: the trail starts at their first run */
  trails: { id: string; from: Pt; at: number }[];
}

/** A player's position by action time: start spot, then each run in turn. */
export function playerPath(at: Pt, runs: PlayDef["players"][number]["runs"] = [], E: EaseResolver = builtinEase): (m: number) => Pt {
  const sorted = [...runs].sort((a, b) => a.at - b.at);
  const legs: { t0: number; t1: number; f: (m: number) => Pt }[] = [];
  let here: Pt = at;
  for (const r of sorted) {
    legs.push({ t0: r.at, t1: r.at + r.d, f: move(here, r.to as Pt, r.at, r.at + r.d, r.ease ?? "power1.inOut", E) });
    here = r.to as Pt;
  }
  return (m) => {
    let p: Pt = at;
    for (const l of legs) {
      if (m < l.t0) return p;
      p = l.f(m);
    }
    return p;
  };
}

export function compilePlay(def: PlayDef, E: EaseResolver = builtinEase): CompiledPlay {
  const pos: Record<string, (m: number) => Pt> = {};
  let length = 0;
  for (const p of def.players) {
    pos[p.id] = playerPath(p.at as Pt, p.runs, E);
    for (const r of p.runs ?? []) length = Math.max(length, r.at + r.d);
  }
  const who = (id: string): ((m: number) => Pt) => {
    const f = pos[id];
    if (!f) throw new Error(`The play has no player "${id}"`);
    return f;
  };
  const events = [...(def.ball ?? [])].sort((a, b) => a.at - b.at);
  const lines: PassLine[] = [];
  const kicks: number[] = [];
  type Leg = { t0: number; t1: number; p: (m: number) => Pt; h?: (m: number) => number };
  const legs: Leg[] = [];
  let ballAt: Pt | null = null;
  for (const e of events) {
    length = Math.max(length, eventEnd(e));
    if (e.type === "dribble") {
      const f = who(e.by);
      // at his foot, 0.6 m ahead in the direction he is running (still: towards their goal)
      const at = (m: number): Pt => {
        const a = f(m - 0.05), b = f(m + 0.05);
        const moving = Math.hypot(b[0] - a[0], b[1] - a[1]) > 1e-4;
        return moving ? toward(f(m), add(f(m), [b[0] - a[0], b[1] - a[1]]), 0.6) : add(f(m), [0, 0.6]);
      };
      legs.push({ t0: e.at, t1: e.at + e.d, p: (m) => at(clamp(m, e.at, e.at + e.d)) });
      ballAt = at(e.at + e.d);
      continue;
    }
    const kicker = e.type === "touch" ? e.by : e.from;
    const kf = who(kicker);
    const to: Pt =
      e.type === "pass" && typeof e.to === "string"
        ? toward(who(e.to)(e.at + e.d), ballAt ?? kf(e.at), FOOT)
        : (e.to as Pt);
    const start: Pt = ballAt ?? ("foot" in e && e.foot ? add(kf(e.at), e.foot) : toward(kf(e.at), to, FOOT));
    const ez = e.ease ?? (e.type === "pass" ? "power1.out" : e.type === "touch" ? "power2.out" : "linear");
    const p = move(start, to, e.at, e.at + e.d, ez, E);
    const lift = e.type === "shot" ? (e.lift ?? 0.25) : 0;
    const t0 = e.at, t1 = e.at + e.d;
    legs.push({ t0, t1, p, h: lift ? (m) => lift * Math.sin(Math.PI * clamp((m - t0) / (t1 - t0), 0, 1)) : undefined });
    ballAt = to;
    if (e.type === "shot" && e.net) {
      const into: Pt = [to[0] - 0.1, to[1] + e.net];
      legs.push({ t0: t1, t1: t1 + NET_SECONDS, p: move(to, into, t1, t1 + NET_SECONDS, "power2.out", E) });
      ballAt = into;
    }
    if (e.type !== "touch") {
      kicks.push(e.at);
      const kind = e.line ?? (e.type === "shot" ? "zone" : "dashed");
      if (kind !== "none") lines.push({ at: e.at, from: start, head: (m) => p(clamp(m, t0, t1)), kind });
    }
  }
  const ball = legs.length
    ? {
        pos: (m: number): Pt => {
          let cur = legs[0]!.p(legs[0]!.t0);
          for (const l of legs) {
            if (m < l.t0) return cur;
            cur = l.p(Math.min(m, l.t1));
          }
          return cur;
        },
        h: (m: number): number => {
          for (const l of legs) if (m > l.t0 && m < l.t1 && l.h) return l.h(m);
          return 0;
        },
      }
    : null;
  const trails = def.players
    .filter((p) => p.trail)
    .map((p) => ({ id: p.id, from: p.at as Pt, at: Math.min(...(p.runs ?? [{ at: 0 }]).map((r) => r.at)) }));
  return { length, ids: def.players.map((p) => p.id), pos, ball, lines, kicks, trails };
}

/**
 * The play's clock: reel seconds -> action seconds. The action starts at `start` (reel seconds),
 * runs at speed 1 except inside each slow-motion window (reel seconds from `beatStart`), and holds
 * once the play is over. Returns the warp and its inverse (action -> reel), for sounds and lines.
 */
export function actionClock(start: number, length: number, beatStart: number, slowmo: readonly Slowmo[] = []) {
  const pts: [number, number][] = [[start, 0]];
  let t = start, m = 0;
  for (const s of [...slowmo].sort((a, b) => a.at - b.at)) {
    const a = Math.max(beatStart + s.at, t), b = beatStart + s.at + s.for;
    if (b <= t || m >= length) continue;
    if (a > t) {
      const run = Math.min(a - t, length - m);
      t += run; m += run;
      pts.push([t, m]);
      if (m >= length) break;
    }
    const slowRun = Math.min(b - t, (length - m) / s.speed);
    t += slowRun; m += slowRun * s.speed;
    pts.push([t, m]);
  }
  if (m < length) pts.push([t + (length - m), length]);
  if (pts.length === 1) pts.push([start + 1, 0]);
  const f = warp(pts);
  const inv = (am: number): number => {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1]!, b = pts[i]!;
      if (am <= b[1] && b[1] > a[1]) return a[0] + ((am - a[1]) / (b[1] - a[1])) * (b[0] - a[0]);
    }
    return pts[pts.length - 1]![0];
  };
  return { at: f, reelAt: inv, points: pts };
}

