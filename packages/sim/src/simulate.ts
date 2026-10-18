import {
  angleTo,
  dist,
  fromM,
  inShape,
  pathLengthM,
  pointAtDistanceM,
  pointSegment,
  resolveLandmark,
  shapeBounds,
  smoothPath,
  toM,
  type P,
} from "@pss/geometry";
import type { Answer, Behaviour, Lesson, Script, Step } from "@pss/schema";
import { cloneState, resolvePoint, snapshot, type SimState } from "./state";

/** Fixed time step: 1/60 s. */
export const TICK_MS = 1000 / 60;
export const MAX_SPEED_MPS = 7;
export const DEFAULT_PASS_MS = 700;
export const RUSH_STOP_M = 1.5;

export type SimEvent =
  | { t: number; kind: "pass"; from: string; to: string | null; intercepted: boolean }
  | { t: number; kind: "received"; by: string }
  | { t: number; kind: "shot"; by: string; result: "goal" | "save" | "wide" }
  | { t: number; kind: "flag"; reason: "offside" };

export interface Frame {
  t: number;
  players: Record<string, { x: number; y: number; facing: number }>;
  ball: { x: number; y: number; holder: string | null };
}

export interface SimResult {
  frames: Frame[];
  events: SimEvent[];
  final: SimState;
  durationMs: number;
}

/** Internal timed action. `start`/`end` are tick indices. */
type Action =
  | { kind: "move"; start: number; end: number; who: string; to: P | (() => P); face?: number | "ball"; from?: P; fromFacing?: number }
  | { kind: "path"; start: number; end: number; who: string; path: P[]; len: number }
  | { kind: "pass"; start: number; end: number; from: string; to: string | P; receiver: string | null; intercept?: string; src?: P; dst?: P }
  | { kind: "shoot"; start: number; end: number; from: string; target: P; result: "goal" | "save" | "wide"; src?: P }
  | { kind: "rush"; start: number; end: number; who: string; at: string; from?: P; dst?: P }
  | { kind: "flag"; start: number; end: number }
  | { kind: "wait"; start: number; end: number };

const ticks = (ms: number) => Math.round(ms / TICK_MS);

interface Ctx {
  lesson: Pick<Lesson, "scene" | "interaction">;
  answer?: Answer;
  state0: SimState;
}

/** Turn a script into timed actions starting at tick t0. Returns the end tick. */
function schedule(script: Script, t0: number, ctx: Ctx, out: Action[]): number {
  let end = t0;
  let cursor = t0;
  for (const st of script.steps) {
    const start = script.mode === "sequential" ? cursor : t0;
    const e = scheduleStep(st, start, ctx, out);
    if (script.mode === "sequential") cursor = e;
    end = Math.max(end, e);
  }
  return script.mode === "sequential" ? cursor : end;
}

function scheduleStep(st: Step, t: number, ctx: Ctx, out: Action[]): number {
  switch (st.kind) {
    case "move": {
      const end = t + ticks(st.ms);
      const target = st.to;
      out.push({
        kind: "move",
        start: t,
        end,
        who: st.who,
        to: "landmark" in target ? () => resolvePoint(target) : target,
        ...(st.face === undefined ? {} : { face: st.face }),
      });
      return end;
    }
    case "run_path": {
      const end = t + ticks(st.ms);
      out.push({ kind: "path", start: t, end, who: st.who, path: st.path, len: pathLengthM(st.path) });
      return end;
    }
    case "pass": {
      const end = t + ticks(st.ms);
      out.push({
        kind: "pass",
        start: t,
        end,
        from: st.from,
        to: st.to,
        receiver: st.interceptedBy ?? (typeof st.to === "string" ? st.to : null),
        ...(st.interceptedBy ? { intercept: st.interceptedBy } : {}),
      });
      return end;
    }
    case "shoot": {
      const end = t + ticks(st.ms);
      const team = ctx.state0.players[st.from]?.team ?? "home";
      const goal: P = team === "home" ? { x: 50, y: 100 } : { x: 50, y: 0 };
      let target = st.target === "goal" ? goal : st.target;
      if (st.result === "wide" && st.target === "goal") target = { x: goal.x + 9, y: goal.y };
      out.push({ kind: "shoot", start: t, end, from: st.from, target, result: st.result });
      return end;
    }
    case "rush": {
      const end = t + ticks(st.ms);
      out.push({ kind: "rush", start: t, end, who: st.who, at: st.at });
      return end;
    }
    case "flag":
      out.push({ kind: "flag", start: t, end: t });
      return t;
    case "wait": {
      const end = t + ticks(st.ms);
      out.push({ kind: "wait", start: t, end });
      return end;
    }
    case "group":
      return schedule(st.script, t, ctx, out);
    case "play_answer":
      return schedulePlayAnswer(t, ctx, out);
  }
}

/** Expand the child's answer into actions. Drag answers are already in place (instant). */
function schedulePlayAnswer(t: number, ctx: Ctx, out: Action[]): number {
  const a = ctx.answer;
  if (!a) return t;
  if (a.type === "path") {
    const path = smoothPath(a.path);
    const len = pathLengthM(path);
    const speed = ctx.lesson.interaction.path?.runSpeedMps ?? MAX_SPEED_MPS;
    const runEnd = t + Math.max(1, ticks((len / speed) * 1000));
    out.push({ kind: "path", start: t, end: runEnd, who: a.who, path, len });
    const holder = ctx.state0.ball.holder;
    const passAfterM = ctx.lesson.interaction.path?.passAfterM;
    if (holder && holder !== a.who && passAfterM !== undefined) {
      const passStart = t + ticks((Math.min(passAfterM, len) / speed) * 1000);
      const passEnd = passStart + ticks(DEFAULT_PASS_MS);
      // Lead pass: aim where the runner will be when the ball arrives.
      const meetM = Math.min(len, ((passEnd - t) * TICK_MS * speed) / 1000);
      out.push({ kind: "pass", start: passStart, end: passEnd, from: holder, to: pointAtDistanceM(path, meetM), receiver: a.who });
      return Math.max(runEnd, passEnd);
    }
    return runEnd;
  }
  if (a.type === "pass_sequence") {
    let cur = t;
    for (let i = 1; i < a.sequence.length; i++) {
      const end = cur + ticks(DEFAULT_PASS_MS);
      out.push({ kind: "pass", start: cur, end, from: a.sequence[i - 1]!, to: a.sequence[i]!, receiver: a.sequence[i]! });
      cur = end;
    }
    return cur;
  }
  return t;
}

const lerp = (a: P, b: P, u: number): P => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u });
const lerpAngle = (a: number, b: number, u: number) => {
  const d = ((((b - a) % 360) + 540) % 360) - 180;
  return a + d * u;
};
/** Smooth start and stop; deterministic. */
const ease = (u: number) => u * u * (3 - 2 * u);

/** Move `from` towards `to` by at most `stepM` metres. */
function stepToward(from: P, to: P, stepM: number): P {
  const d = dist(from, to);
  if (d <= stepM || d < 1e-9) return { ...to };
  return lerp(from, to, stepM / d);
}

function behaviourTarget(b: Behaviour, me: string, s: SimState): { target: P; speed: number } | null {
  const self = s.players[me]!;
  switch (b.kind) {
    case "static":
      return null;
    case "follow":
    case "press": {
      const tgt = s.players[b.target];
      if (!tgt) return null;
      const gap = b.kind === "follow" ? b.gapM : 1.0;
      const d = dist(self.at, tgt.at);
      if (d < 1e-9) return null;
      const A = toM(tgt.at);
      const S = toM(self.at);
      const target = fromM({ mx: A.mx + ((S.mx - A.mx) / d) * gap, my: A.my + ((S.my - A.my) / d) * gap });
      return { target, speed: b.kind === "press" ? b.speedMps : MAX_SPEED_MPS };
    }
    case "holdLine": {
      const ids = [me, ...b.withIds].filter((id) => s.players[id]);
      const y = ids.reduce((t, id) => t + s.players[id]!.at.y, 0) / ids.length;
      return { target: { x: self.at.x, y }, speed: MAX_SPEED_MPS };
    }
    case "cover": {
      const zone = typeof b.zone === "string" ? resolveLandmark(b.zone, snapshot(s)) : { kind: "rect" as const, ...b.zone };
      const r = shapeBounds(zone);
      const ball = s.ball.at;
      const target = { x: Math.min(r.x1, Math.max(r.x0, ball.x)), y: Math.min(r.y1, Math.max(r.y0, ball.y)) };
      return inShape(target, zone) ? { target, speed: 5 } : { target: self.at, speed: 0 };
    }
  }
}

export interface SimulateOpts {
  /** Starting state (default: freeze state of the lesson). */
  start: SimState;
  answer?: Answer;
  /** Opponent behaviours run only in outcomes. */
  behaviours?: boolean;
  /** Keep every frame (default true). Set false for checks that only need the end. */
  frames?: boolean;
}

/** Run a script deterministically at 60 Hz. */
export function simulate(lesson: Pick<Lesson, "scene" | "interaction">, script: Script, opts: SimulateOpts): SimResult {
  const s = cloneState(opts.start);
  const ctx: Ctx = { lesson, state0: s, ...(opts.answer ? { answer: opts.answer } : {}) };
  const actions: Action[] = [];
  const endTick = schedule(script, 0, ctx, actions);
  const frames: Frame[] = [];
  const events: SimEvent[] = [];
  const keep = opts.frames !== false;
  const behaviours = new Map<string, Behaviour>();
  if (opts.behaviours) {
    for (const p of lesson.scene.players) if (p.behaviour && p.behaviour.kind !== "static") behaviours.set(p.id, p.behaviour);
  }
  const dtS = TICK_MS / 1000;
  const playerIds = Object.keys(s.players).sort();

  const record = (tick: number) => {
    if (!keep) return;
    frames.push({
      t: tick * TICK_MS,
      players: Object.fromEntries(playerIds.map((id) => [id, { x: s.players[id]!.at.x, y: s.players[id]!.at.y, facing: s.players[id]!.facing }])),
      ball: { x: s.ball.at.x, y: s.ball.at.y, holder: s.ball.holder },
    });
  };

  record(0);
  for (let tick = 0; tick <= endTick; tick++) {
    const busy = new Set<string>();
    for (const a of actions) {
      if (tick < a.start || tick > a.end) continue;
      const u = a.end === a.start ? 1 : (tick - a.start) / (a.end - a.start);
      switch (a.kind) {
        case "move": {
          const p = s.players[a.who];
          if (!p) break;
          busy.add(a.who);
          if (tick === a.start) {
            a.from = { ...p.at };
            a.fromFacing = p.facing;
            if (typeof a.to === "function") a.to = a.to();
          }
          const to = a.to as P;
          p.at = lerp(a.from!, to, ease(u));
          if (typeof a.face === "number") p.facing = lerpAngle(a.fromFacing!, a.face, ease(u));
          else if (a.face === "ball") p.facing = angleTo(p.at, s.ball.at);
          else if (dist(a.from!, to) > 0.1) p.facing = angleTo(a.from!, to);
          break;
        }
        case "path": {
          const p = s.players[a.who];
          if (!p) break;
          busy.add(a.who);
          const next = pointAtDistanceM(a.path, a.len * u);
          if (dist(p.at, next) > 0.05) p.facing = angleTo(p.at, next);
          p.at = next;
          break;
        }
        case "pass": {
          if (tick === a.start) {
            const from = s.players[a.from];
            a.src = { ...(from?.at ?? s.ball.at) };
            let dst = typeof a.to === "string" ? { ...(s.players[a.to]?.at ?? a.src) } : a.to;
            if (a.intercept && s.players[a.intercept]) {
              dst = pointOnSegment(a.src, dst, s.players[a.intercept]!.at);
            }
            a.dst = dst;
            s.ball.holder = null;
            events.push({ t: tick * TICK_MS, kind: "pass", from: a.from, to: a.receiver, intercepted: !!a.intercept });
          }
          s.ball.at = lerp(a.src!, a.dst!, u);
          if (tick === a.end) {
            s.ball.holder = a.receiver;
            if (a.receiver) events.push({ t: tick * TICK_MS, kind: "received", by: a.receiver });
          }
          break;
        }
        case "shoot": {
          if (tick === a.start) {
            a.src = { ...(s.players[a.from]?.at ?? s.ball.at) };
            s.ball.holder = null;
          }
          s.ball.at = lerp(a.src!, a.target, u);
          if (tick === a.end) events.push({ t: tick * TICK_MS, kind: "shot", by: a.from, result: a.result });
          break;
        }
        case "rush": {
          const p = s.players[a.who];
          const tgt = s.players[a.at];
          if (!p || !tgt) break;
          busy.add(a.who);
          if (tick === a.start) {
            a.from = { ...p.at };
            const d = dist(p.at, tgt.at);
            const stop = Math.max(0, d - RUSH_STOP_M);
            a.dst = d < 1e-9 ? p.at : lerp(p.at, tgt.at, stop / d);
          }
          p.at = lerp(a.from!, a.dst!, ease(u));
          p.facing = angleTo(p.at, tgt.at);
          break;
        }
        case "flag":
          if (tick === a.start) events.push({ t: tick * TICK_MS, kind: "flag", reason: "offside" });
          break;
        case "wait":
          break;
      }
    }
    for (const [id, b] of behaviours) {
      if (busy.has(id)) continue; // D7: a step wins while it runs
      const p = s.players[id]!;
      const bt = behaviourTarget(b, id, s);
      if (!bt || bt.speed <= 0) continue;
      p.at = stepToward(p.at, bt.target, bt.speed * dtS);
      p.facing = angleTo(p.at, s.ball.at);
    }
    if (s.ball.holder && s.players[s.ball.holder]) s.ball.at = { ...s.players[s.ball.holder]!.at };
    if (tick > 0) record(tick);
  }

  return { frames, events, final: s, durationMs: endTick * TICK_MS };
}

/** Closest point on segment ab to p (normalized space via metres). */
function pointOnSegment(a: P, b: P, p: P): P {
  const { t } = pointSegment(p, a, b);
  return lerp(a, b, t);
}

/** Frame at time t (ms), clamped. For renderers and scrubbing. */
export function frameAt(result: SimResult, tMs: number): Frame | undefined {
  if (result.frames.length === 0) return undefined;
  const i = Math.max(0, Math.min(result.frames.length - 1, Math.round(tMs / TICK_MS)));
  return result.frames[i];
}

