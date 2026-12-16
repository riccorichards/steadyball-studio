/**
 * Playbook mode (docs/pm/specs/playbook-recorder.md): a recorded take becomes a take of a play file,
 * in the cinema play format. Players' drags go through strokesToBlocks (RDP 0.8 m: a straight move
 * or a smoothed run); the ball's gestures (a pass, a dribble, a shot) become ball events.
 * Spots here are page metres [mx from the left touchline, my from our goal line]; we attack up.
 */
import { fromM, toM } from "@pss/geometry";
import type { BallEvent, PlayTake } from "@pss/schema";
import { strokesToBlocks, type Sample } from "./recorder";

export type Spot = [number, number];
/** What the ball did, decided when Ricco lets it go (the page knows who stood where). */
export type BallGesture =
  /** dragged from the holder onto a player (to: his id), or onto open grass (to: the spot) */
  | { kind: "pass"; from: string; to: string | Spot; t0: number; t1: number }
  /** the holder was dragged: the ball ran at his foot */
  | { kind: "dribble"; by: string; t0: number; t1: number }
  /** dropped on their goal */
  | { kind: "shot"; from: string; to: Spot; t0: number; t1: number };

/** their goal: posts at mx 30.34 and 37.66 on my 105 */
export const GOAL = { x0: 30.34, x1: 37.66, my: 105 };
/** a drop this close past (or on) their goal line, between the posts (1 m spare), is a shot */
export function onGoal(at: Spot): boolean {
  return at[1] >= GOAL.my - 2.5 && at[0] >= GOAL.x0 - 1 && at[0] <= GOAL.x1 + 1;
}
/** a drop within this many metres of a player is a pass to him */
export const CATCH_M = 2.2;

const P = (s: Spot) => fromM({ mx: s[0], my: s[1] });
const S = (p: { x: number; y: number }): Spot => {
  const m = toM(p);
  return [round2(m.mx), round2(m.my)];
};
const round2 = (v: number) => Math.round(v * 100) / 100;
const sec = (ms: number) => Math.round(ms) / 1000;

/** A recorded drag sample in metres (the page's), ms since Record. */
export interface MetreSample { id: string; stroke: number; t: number; at: Spot }

/**
 * The take: each player's runs and the ball's events. The wait before the first drag is cut to
 * `lead` seconds (default 0.3), so a take starts when the action does.
 */
export function recordingToTake(samples: readonly MetreSample[], gestures: readonly BallGesture[], opts: { lead?: number } = {}): PlayTake {
  const first = Math.min(...samples.map((s) => s.t), ...gestures.map((g) => g.t0));
  const shift = Number.isFinite(first) ? Math.max(0, first - (opts.lead ?? 0.3) * 1000) : 0;
  const blocks = strokesToBlocks(samples.map((s): Sample => ({ id: s.id, stroke: s.stroke, t: s.t - shift, at: P(s.at) })));
  const runs: NonNullable<PlayTake["runs"]> = {};
  for (const b of [...blocks].sort((x, y) => x.start - y.start)) {
    const list = (runs[b.lane] ??= []);
    if (b.step.kind === "move") {
      list.push({ to: S(b.step.to as { x: number; y: number }), at: sec(b.start), d: Math.max(0.05, sec(b.step.ms)), ease: "power1.inOut" });
    } else if (b.step.kind === "run_path") {
      // one straight leg per point, each lasting its share of the run's length
      const pts = (b.step.path as { x: number; y: number }[]).map(S);
      const lens = pts.slice(1).map((p, i) => Math.hypot(p[0] - pts[i]![0], p[1] - pts[i]![1]));
      const total = lens.reduce((a, c) => a + c, 0) || 1;
      let t = b.start;
      lens.forEach((l, i) => {
        const ms = (b.step as { ms: number }).ms * (l / total);
        if (l < 0.01) return;
        list.push({ to: pts[i + 1]!, at: sec(t), d: Math.max(0.01, sec(ms)), ease: "linear" });
        t += ms;
      });
    }
  }
  const ball: BallEvent[] = [...gestures]
    .sort((a, b) => a.t0 - b.t0)
    .map((g): BallEvent => {
      const at = sec(g.t0 - shift), d = Math.max(0.2, sec(g.t1 - g.t0));
      if (g.kind === "dribble") return { type: "dribble", by: g.by, at, d };
      if (g.kind === "shot") return { type: "shot", from: g.from, to: [round2(Math.min(GOAL.x1 - 0.3, Math.max(GOAL.x0 + 0.3, g.to[0]))), GOAL.my], at, d, net: 1.2 };
      return { type: "pass", from: g.from, to: typeof g.to === "string" ? g.to : [round2(g.to[0]), round2(g.to[1])], at, d };
    });
  return { ...(Object.keys(runs).length ? { runs } : {}), ...(ball.length ? { ball } : {}) };
}

/** Who the ball goes to when it is dropped at `at`: a player within CATCH_M (not the passer), their goal, or the grass. */
export function dropTarget(at: Spot, players: readonly { id: string; at: Spot }[], passer: string): { kind: "pass"; to: string | Spot } | { kind: "shot"; to: Spot } {
  let best: { id: string; d: number } | null = null;
  for (const p of players) {
    if (p.id === passer) continue;
    const d = Math.hypot(p.at[0] - at[0], p.at[1] - at[1]);
    if (d <= CATCH_M && (!best || d < best.d)) best = { id: p.id, d };
  }
  if (best) return { kind: "pass", to: best.id };
  if (onGoal(at)) return { kind: "shot", to: at };
  return { kind: "pass", to: at };
}
