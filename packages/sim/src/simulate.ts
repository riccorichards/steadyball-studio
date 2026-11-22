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
import type { Answer, Behaviour, DirectorStep, Lesson, Script, Step } from "@pss/schema";
import { cloneState, resolvePoint, snapshot, type SimState } from "./state";

/** Fixed time step: 1/60 s. */
import { DEFAULT_PASS_MS, ENGAGE_M, JOCKEY_M, RETREAT_MPS, ENGAGE_SPEED_MPS, GUARD_SPEED_MPS, MAX_SPEED_MPS, RUSH_STOP_M, TACKLE_M, TICK_MS } from "./constants";
import { passRace } from "./race";
export { DEFAULT_PASS_MS, MAX_SPEED_MPS, RUSH_STOP_M, TICK_MS };

export type SimEvent =
  | { t: number; kind: "pass"; from: string; to: string | null; intercepted: boolean }
  | { t: number; kind: "received"; by: string }
  | { t: number; kind: "shot"; by: string; result: "goal" | "save" | "wide" }
  | { t: number; kind: "flag"; reason: "offside" }
  | { t: number; kind: "tackle"; by: string; who: string };

export interface Frame {
  t: number;
  players: Record<string, { x: number; y: number; facing: number }>;
  ball: { x: number; y: number; holder: string | null };
}

/** A director instruction placed in time (camera, spotlight, pulse, reveal, slow motion, caption). */
export interface Cue {
  t: number;
  end: number;
  step: DirectorStep;
}

export interface SimResult {
  frames: Frame[];
  events: SimEvent[];
  final: SimState;
  durationMs: number;
  /** Director cues in start order. Players are never moved by them. */
  cues: Cue[];
  /** The carry, when one was run (D21). */
  carry?: CarryOutcome;
}

export interface CarryOutcome {
  /** Closest any opponent came to the carrier while he had the ball, in metres. */
  minGapM: number;
  tackledBy: string | null;
  /** Seconds into the carry when the tackle happened. */
  tackleS: number | null;
}

/** Internal timed action. `start`/`end` are tick indices. */
type Action =
  | { kind: "move"; start: number; end: number; who: string; to: P | (() => P); face?: number | "ball"; from?: P; fromFacing?: number }
  | { kind: "path"; start: number; end: number; who: string; path: P[]; len: number }
  | { kind: "pass"; start: number; end: number; from: string; to: string | P; receiver: string | null; intercept?: string; cut?: boolean; src?: P; dst?: P }
  | { kind: "shoot"; start: number; end: number; from: string; target: P; result: "goal" | "save" | "wide"; src?: P }
  | { kind: "rush"; start: number; end: number; who: string; at: string; from?: P; dst?: P }
  | { kind: "flag"; start: number; end: number }
  | { kind: "wait"; start: number; end: number }
  | { kind: "cue"; start: number; end: number; step: DirectorStep }
  /** A loose ball is collected. */
  | { kind: "take"; start: number; end: number; who: string }
  /** The child's dribble: the carrier runs the path with the ball; opponents can tackle. */
  | { kind: "carry"; start: number; end: number; who: string; path: P[]; len: number; stopped?: boolean }
  /** A release pass played only if `from` still has the ball when it starts. */
  | { kind: "release"; start: number; end: number; from: string; to: string; receiver: string; src?: P; dst?: P; skip?: boolean };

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
    case "camera":
    case "spotlight":
    case "pulse":
    case "reveal":
    case "slowmo":
    case "caption": {
      const end = t + ticks(st.ms);
      out.push({ kind: "cue", start: t, end, step: st });
      // Effects run alongside the action; the script lasts until the last effect has finished.
      return st.kind === "camera" || st.kind === "caption" ? end : t;
    }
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
  if (a.type === "pass_space") return schedulePassSpace(a.to, t, ctx, out);
  if (a.type === "dribble") {
    // The carry itself plays before the ending (playOutcome); here the release is played from where it ended.
    const carrier = ctx.lesson.interaction.who[0];
    if (!carrier || ctx.state0.ball.holder !== carrier || a.release === undefined) return t;
    if (typeof a.release !== "string") return schedulePassSpace(a.release, t, ctx, out);
    const recv = ctx.state0.players[a.release];
    if (!recv) return t;
    const race = passRace(ctx.lesson, ctx.state0, recv.at);
    if (race?.cutOut) return scheduleCut(race, t, ctx, out);
    const ms = Math.min(1200, Math.max(400, (dist(ctx.state0.players[carrier]!.at, recv.at) / 16) * 1000));
    const end = t + ticks(ms);
    out.push({ kind: "release", start: t, end, from: carrier, to: a.release, receiver: a.release });
    return end;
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

/**
 * A pass into space (D20): the ball goes to the spot (or is cut out on the way);
 * the players in the race run for it, the first one there collects it.
 */
function schedulePassSpace(to: P, t: number, ctx: Ctx, out: Action[]): number {
  const race = passRace(ctx.lesson, ctx.state0, to);
  if (!race) return t;
  if (race.cutOut) return scheduleCut(race, t, ctx, out);
  return scheduleRace(race, to, t, ctx, out);
}

/** The pass is cut out: the ball goes to where the opponent meets it, and he steps in. */
function scheduleCut(race: NonNullable<ReturnType<typeof passRace>>, t: number, ctx: Ctx, out: Action[]): number {
  const s0 = ctx.state0;
  const ms = (sec: number) => ticks(sec * 1000);
  {
    const c = race.cutOut!;
    const end = t + Math.max(1, ms(c.s));
    out.push({ kind: "pass", start: t, end, from: race.from, to: c.at, receiver: c.id, cut: true });
    const r = race.runners.find((x) => x.id === c.id);
    const o = s0.players[c.id]!;
    const d = dist(o.at, c.at);
    if (d > REACH_STOP) out.push({ kind: "move", start: t + ms(Math.min(r?.delay ?? 0.3, c.s * 0.5)), end, who: c.id, to: lerp(o.at, c.at, (d - REACH_STOP) / d) });
    return end;
  }
}

function scheduleRace(race: NonNullable<ReturnType<typeof passRace>>, to: P, t: number, ctx: Ctx, out: Action[]): number {
  const s0 = ctx.state0;
  const ms = (sec: number) => ticks(sec * 1000);
  const runTo = (id: string, target: P, delayS: number, untilS: number, speed: number) => {
    const p = s0.players[id]!;
    const d = dist(p.at, target);
    const runS = Math.max(0, untilS - delayS);
    const reach = Math.min(d, runS * speed);
    if (reach < 0.2) return;
    out.push({ kind: "move", start: t + ms(delayS), end: t + ms(delayS) + Math.max(1, ms(runS)), who: id, to: lerp(p.at, target, reach / d) });
  };
  const ballEnd = t + Math.max(1, ms(race.ballS));
  out.push({ kind: "pass", start: t, end: ballEnd, from: race.from, to, receiver: null });
  const win = race.runners[0];
  if (!win || !race.winner) return ballEnd;
  // Everyone near enough runs for it; they stop when it is collected.
  const takeS = Math.max(win.t, race.ballS);
  const winTeam = s0.players[win.id]!.team;
  for (const r of race.runners) {
    // The winner runs onto it; opponents close to winning it chase it. Teammates hold their shape.
    if (r.id !== win.id && (s0.players[r.id]!.team === winTeam || r.t > win.t + 0.4)) continue;
    const p = s0.players[r.id]!;
    const d = dist(p.at, to);
    if (r.id === win.id) {
      runTo(r.id, d > REACH_STOP ? lerp(p.at, to, (d - REACH_STOP) / d) : p.at, r.delay, win.t, r.speed);
    } else {
      // Losers run towards the spot until it is collected, never closer than 3 m.
      const stopAt = d > 3 ? lerp(p.at, to, (d - 3) / d) : p.at;
      runTo(r.id, stopAt, r.delay, Math.min(r.t, takeS), r.speed);
    }
  }
  const take = t + ms(takeS);
  out.push({ kind: "take", start: take, end: take, who: win.id });
  return Math.max(ballEnd, take) + ms(0.2);
}
const REACH_STOP = 0.6;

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

function behaviourTarget(b: Behaviour, me: string, s: SimState, engaged = false): { target: P; speed: number } | null {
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
      return { target, speed: b.kind === "press" ? b.speedMps : b.speedMps ?? MAX_SPEED_MPS };
    }
    case "engage": {
      const tgt = s.players[b.target];
      if (!tgt) return null;
      if (engaged) {
        // Close the carrier down to arm's length, then jockey: back off, but slower than he comes on.
        // A carrier who keeps driving at him gets close enough to be tackled.
        // He takes up his spot goal-side of the carrier (between him and the goal he defends).
        const d = dist(self.at, tgt.at);
        const goal: P = self.team === "away" ? { x: 50, y: 100 } : { x: 50, y: 0 };
        const dg = dist(tgt.at, goal);
        if (dg < 1e-6) return null;
        const A = toM(tgt.at);
        const G = toM(goal);
        const gap = JOCKEY_M;
        const target = fromM({ mx: A.mx + ((G.mx - A.mx) / dg) * gap, my: A.my + ((G.my - A.my) / dg) * gap });
        return { target, speed: d < gap + 0.05 ? RETREAT_MPS : b.speedMps ?? ENGAGE_SPEED_MPS };
      }
      const mark = b.mark ? s.players[b.mark] : undefined;
      if (!mark) return null;
      // Before engaging: shade across to cover the pass to his man (the nearest point of that lane).
      const { t } = pointSegment(self.at, tgt.at, mark.at);
      const u = Math.min(0.7, Math.max(0.3, t));
      return { target: lerp(tgt.at, mark.at, u), speed: GUARD_SPEED_MPS };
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
  /** Opponent behaviours: true in endings; "intro" runs only those marked when: "always". */
  behaviours?: boolean | "intro";
  /** Keep every frame (default true). Set false for checks that only need the end. */
  frames?: boolean;
  /** Run the child's dribble from tick 0 (D21): the carrier runs the path with the ball; opponents can tackle. */
  carry?: { who: string; path: P[]; speedMps: number };
}

/** Run a script deterministically at 60 Hz. */
export function simulate(lesson: Pick<Lesson, "scene" | "interaction">, script: Script, opts: SimulateOpts): SimResult {
  const s = cloneState(opts.start);
  const ctx: Ctx = { lesson, state0: s, ...(opts.answer ? { answer: opts.answer } : {}) };
  const actions: Action[] = [];
  let carryEnd = 0;
  if (opts.carry) {
    const len = pathLengthM(opts.carry.path);
    carryEnd = len > 0.05 ? Math.max(1, ticks((len / opts.carry.speedMps) * 1000)) : 0;
    actions.push({ kind: "carry", start: 0, end: carryEnd, who: opts.carry.who, path: opts.carry.path, len });
  }
  const endTick = actions.reduce((m, a) => (a.kind === "cue" ? Math.max(m, a.end) : m), Math.max(carryEnd, schedule(script, 0, ctx, actions)));
  const carryOut: CarryOutcome | undefined = opts.carry ? { minGapM: Infinity, tackledBy: null, tackleS: null } : undefined;
  const engaged = new Set<string>();
  const frames: Frame[] = [];
  const events: SimEvent[] = [];
  const keep = opts.frames !== false;
  const behaviours = new Map<string, Behaviour>();
  if (opts.behaviours) {
    for (const p of lesson.scene.players) {
      const b = p.behaviour;
      if (!b || b.kind === "static") continue;
      if (opts.behaviours === "intro" && b.when !== "always") continue;
      behaviours.set(p.id, b);
    }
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
            events.push({ t: tick * TICK_MS, kind: "pass", from: a.from, to: a.receiver, intercepted: !!a.intercept || !!a.cut });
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
        case "carry": {
          const p = s.players[a.who];
          if (!p || a.stopped || s.ball.holder !== a.who) {
            a.stopped = true;
            break;
          }
          busy.add(a.who);
          const next = pointAtDistanceM(a.path, a.len * u);
          if (dist(p.at, next) > 0.05) p.facing = angleTo(p.at, next);
          p.at = next;
          break;
        }
        case "release": {
          if (tick === a.start) {
            if (s.ball.holder !== a.from || !s.players[a.to]) a.skip = true;
            else {
              a.src = { ...s.players[a.from]!.at };
              a.dst = { ...s.players[a.to]!.at };
              s.ball.holder = null;
              events.push({ t: tick * TICK_MS, kind: "pass", from: a.from, to: a.to, intercepted: false });
            }
          }
          if (a.skip) break;
          s.ball.at = lerp(a.src!, a.dst!, u);
          if (tick === a.end) {
            s.ball.holder = a.receiver;
            events.push({ t: tick * TICK_MS, kind: "received", by: a.receiver });
          }
          break;
        }
        case "take":
          if (tick === a.start && s.players[a.who]) {
            s.ball.holder = a.who;
            events.push({ t: tick * TICK_MS, kind: "received", by: a.who });
          }
          break;
        case "wait":
        case "cue":
          break;
      }
    }
    for (const [id, b] of behaviours) {
      if (busy.has(id)) continue; // D7: a step wins while it runs
      const p = s.players[id]!;
      if (b.kind === "engage" && !engaged.has(id) && s.players[b.target] && dist(p.at, s.players[b.target]!.at) <= (b.engageM ?? ENGAGE_M)) engaged.add(id);
      const bt = behaviourTarget(b, id, s, engaged.has(id));
      if (!bt || bt.speed <= 0) continue;
      p.at = stepToward(p.at, bt.target, bt.speed * dtS);
      p.facing = angleTo(p.at, s.ball.at);
    }
    // D21: while the carrier dribbles, the closest opponent within reach wins the ball.
    if (carryOut) {
      const c = actions[0] as Extract<Action, { kind: "carry" }>;
      const carrier = s.players[c.who];
      if (carrier && !c.stopped && tick <= c.end && s.ball.holder === c.who) {
        let best: string | null = null;
        let bd = Infinity;
        for (const id of playerIds) {
          const o = s.players[id]!;
          if (o.team === carrier.team) continue;
          const d = dist(o.at, carrier.at);
          if (d < bd) {
            bd = d;
            best = id;
          }
        }
        if (bd < carryOut.minGapM) carryOut.minGapM = bd;
        if (best && bd <= TACKLE_M) {
          s.ball.holder = best;
          c.stopped = true;
          carryOut.tackledBy = best;
          carryOut.tackleS = (tick * TICK_MS) / 1000;
          events.push({ t: tick * TICK_MS, kind: "tackle", by: best, who: c.who });
        }
      }
    }
    if (s.ball.holder && s.players[s.ball.holder]) s.ball.at = { ...s.players[s.ball.holder]!.at };
    if (tick > 0) record(tick);
  }

  const cues: Cue[] = actions
    .filter((a): a is Extract<Action, { kind: "cue" }> => a.kind === "cue")
    .map((a) => ({ t: a.start * TICK_MS, end: a.end * TICK_MS, step: a.step }));
  if (carryOut && !Number.isFinite(carryOut.minGapM)) carryOut.minGapM = 99;
  return { frames, events, final: s, durationMs: endTick * TICK_MS, cues, ...(carryOut ? { carry: carryOut } : {}) };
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

