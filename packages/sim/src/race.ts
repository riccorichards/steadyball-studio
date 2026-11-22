/**
 * Passing into space (D20): who gets to the ball first, and can anyone cut the pass out?
 *
 * Deliberately simple and deterministic, so a coach can predict it:
 *  - the ball travels in a straight line at a constant speed (20 m/s on the ground, 13 m/s lofted);
 *  - a player needs a reaction time, then runs straight at a constant speed and can reach 1 m;
 *  - attackers already facing the right way react fastest; defenders must first read the pass.
 * The first player to reach the target spot gets the ball. A ground pass is cut out when an
 * opponent can reach a point on its line before the ball does. A lofted pass can only be cut
 * out in its first few metres (it flies over everyone else).
 */
import { angleDiff, angleTo, dist, type P } from "@pss/geometry";
import type { Lesson } from "@pss/schema";
import { MAX_SPEED_MPS } from "./constants";
import type { SimState } from "./state";

export const BALL_SPEED_GROUND_MPS = 20;
export const BALL_SPEED_LOFTED_MPS = 13;
export const REACH_M = 1.0;
export const MAX_PASS_M = 45;
/** Seconds before a player reacts: base + extra × (how far they must turn / 180°). */
export const REACT_ATTACK = { base: 0.15, turn: 0.35 };
export const REACT_DEFEND = { base: 0.5, turn: 0.3 };
/** From a standstill a player covers the first ACCEL_M metres at this average speed. */
const START_SPEED_MPS = 5.5;
const ACCEL_M = 5;
const LOFTED_EXPOSED_M = 3;

export interface RaceRunner {
  id: string;
  /** Seconds to reach the spot (within REACH_M). */
  t: number;
  delay: number;
  speed: number;
}

export interface PassRace {
  from: string;
  to: P;
  lofted: boolean;
  /** Seconds the ball needs to reach `to`. */
  ballS: number;
  runners: RaceRunner[];
  /** Who gets the ball at the spot (null: nobody can, e.g. off the pitch). */
  winner: string | null;
  /** Metres to spare for the line of the pass: the closest any opponent gets to cutting it out (negative = cut out). */
  clearM: number;
  /** Set when the pass is cut out: who, where and when. */
  cutOut: { id: string; at: P; s: number } | null;
}

const inBox = (p: P, team: "home" | "away") => p.x >= 20.4 && p.x <= 79.6 && (team === "away" ? p.y >= 84.3 : p.y <= 15.7);

/** Top speed: a behaviour's own speed (a slower defender), otherwise 7 m/s. */
function topSpeed(lesson: Pick<Lesson, "scene">, id: string): number {
  const b = lesson.scene.players.find((p) => p.id === id)?.behaviour;
  const own = b && (b.kind === "follow" || b.kind === "press" || b.kind === "engage") ? b.speedMps : undefined;
  return Math.min(own ?? MAX_SPEED_MPS, MAX_SPEED_MPS);
}

interface Run {
  delay: number;
  /** Top speed. */
  speed: number;
  d: number;
  /** Already running that way (an attacker on the move): no acceleration phase. */
  flying: boolean;
}

/** Reaction and speed of one player running to `target`. */
function runner(lesson: Pick<Lesson, "scene">, s: SimState, id: string, target: P, attacking: boolean): Run {
  const p = s.players[id]!;
  const d = dist(p.at, target);
  const off = d < 1e-6 ? 0 : Math.abs(angleDiff(p.facing, angleTo(p.at, target)));
  const r = attacking ? REACT_ATTACK : REACT_DEFEND;
  return { delay: r.base + (r.turn * off) / 180, speed: topSpeed(lesson, id), d, flying: attacking && off <= 45 };
}

/** Seconds to run `m` metres: slower over the first metres from a standstill. */
function runTime(m: number, r: Run): number {
  if (m <= 0) return 0;
  if (r.flying) return m / r.speed;
  const start = Math.min(r.speed, START_SPEED_MPS);
  return m <= ACCEL_M ? m / start : ACCEL_M / start + (m - ACCEL_M) / r.speed;
}

/** Metres covered in `t` seconds of running. */
function runDist(t: number, r: Run): number {
  if (t <= 0) return 0;
  if (r.flying) return t * r.speed;
  const start = Math.min(r.speed, START_SPEED_MPS);
  const tA = ACCEL_M / start;
  return t <= tA ? t * start : ACCEL_M + (t - tA) * r.speed;
}

const timeTo = (r: Run) => r.delay + runTime(Math.max(0, r.d - REACH_M), r);

/** Goalkeepers only come for balls inside their own box. */
const takesPart = (s: SimState, id: string, spot: P) => {
  const p = s.players[id]!;
  return !p.isGK || inBox(spot, p.team === "home" ? "home" : "away");
};

export function ballSpeed(lesson: Pick<Lesson, "interaction">): { lofted: boolean; speed: number } {
  const lofted = !!lesson.interaction.pass?.lofted;
  return { lofted, speed: lesson.interaction.pass?.speedMps ?? (lofted ? BALL_SPEED_LOFTED_MPS : BALL_SPEED_GROUND_MPS) };
}

/** The race for a pass from the ball carrier to `to`, from state `s` (the freeze). */
export function passRace(lesson: Pick<Lesson, "scene" | "interaction">, s: SimState, to: P): PassRace | null {
  const from = s.ball.holder;
  if (!from || !s.players[from]) return null;
  const src = s.players[from]!.at;
  const passer = s.players[from]!;
  const { lofted, speed } = ballSpeed(lesson);
  const len = dist(src, to);
  const ballS = len / speed;

  const runners: RaceRunner[] = [];
  for (const id of Object.keys(s.players).sort()) {
    if (id === from || !takesPart(s, id, to)) continue;
    const r = runner(lesson, s, id, to, s.players[id]!.team === passer.team);
    runners.push({ id, t: timeTo(r), delay: r.delay, speed: r.speed });
  }
  runners.sort((a, b) => a.t - b.t || a.id.localeCompare(b.id));
  const onPitch = to.x >= 0 && to.x <= 100 && to.y >= 0 && to.y <= 100;

  // Can an opponent cut it out on the way? Sample the line every 0.5 m.
  let clearM = Infinity;
  let cutOut: PassRace["cutOut"] = null;
  const lastS = Math.max(0, len - REACH_M);
  const exposedUntil = lofted ? Math.min(LOFTED_EXPOSED_M, lastS) : lastS;
  for (let m = 1.5; m <= exposedUntil + 1e-9; m += 0.5) {
    const u = len < 1e-9 ? 0 : m / len;
    const at = { x: src.x + (to.x - src.x) * u, y: src.y + (to.y - src.y) * u };
    const tBall = m / speed;
    for (const id of Object.keys(s.players).sort()) {
      const o = s.players[id]!;
      if (o.team === passer.team || !takesPart(s, id, at)) continue;
      const r = runner(lesson, s, id, at, false);
      // Metres this opponent is short of the ball's line when the ball gets there.
      const spare = r.d - REACH_M - runDist(tBall - r.delay, r);
      if (spare < clearM) clearM = spare;
      if (spare < 0 && !cutOut) cutOut = { id, at, s: tBall };
    }
    if (cutOut) break;
  }
  if (!Number.isFinite(clearM)) clearM = 99;

  return { from, to, lofted, ballS, runners, winner: onPitch ? runners[0]?.id ?? null : null, clearM, cutOut };
}

/** Metres the given player beats the fastest opponent to the ball by (negative = an opponent is first). */
export function raceMarginM(race: PassRace, s: SimState, who: string): number {
  const me = race.runners.find((r) => r.id === who);
  if (!me) return -99;
  const team = s.players[who]!.team;
  const opp = race.runners.find((r) => s.players[r.id]!.team !== team);
  if (!opp) return 99;
  return (opp.t - me.t) * MAX_SPEED_MPS;
}
