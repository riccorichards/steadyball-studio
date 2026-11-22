import { smoothPath, angleTo, dist, pathLengthM, pointAtDistanceM, type P } from "@pss/geometry";
import type { Answer, Lesson, Script } from "@pss/schema";
import { DRIBBLE_MAX_M, DRIBBLE_SPEED_MPS } from "./constants";
import { simulate, type CarryOutcome, type SimResult } from "./simulate";
import { cloneState, initialState, type SimState } from "./state";

/** The moment the action stops and the child acts: the end of the intro. */
export function freezeState(lesson: Lesson): SimState {
  // Behaviours marked when: "always" also run in intros.
  return simulate(lesson, lesson.intro, { start: initialState(lesson), behaviours: "intro", frames: false }).final;
}

/** Freeze state with the child's answer applied (where the outcome starts). */
export function applyAnswerToState(state: SimState, answer: Answer): SimState {
  const s = cloneState(state);
  if (answer.type === "drag") {
    for (const id of Object.keys(answer.moves).sort()) {
      const p = s.players[id];
      const mv = answer.moves[id]!;
      if (!p) continue;
      p.at = { ...mv.at };
      if (mv.facing !== undefined) p.facing = mv.facing;
    }
    if (s.ball.holder && s.players[s.ball.holder]) s.ball.at = { ...s.players[s.ball.holder]!.at };
  }
  return s;
}

/**
 * Opponents react before judging (D20): the players the child moved run to their new spots
 * over `reaction.ms` while every opponent behaviour runs. Null when the lesson has no reaction
 * or nobody moved.
 */
export function reactionScript(lesson: Pick<Lesson, "reaction">, freeze: SimState, moved: SimState): Script | null {
  const ms = lesson.reaction?.ms;
  if (!ms) return null;
  const steps = Object.keys(moved.players)
    .sort()
    .filter((id) => freeze.players[id] && dist(freeze.players[id]!.at, moved.players[id]!.at) > 0.05)
    .map((id) => ({ kind: "move" as const, who: id, to: { ...moved.players[id]!.at }, ms, face: Math.round(moved.players[id]!.facing * 10) / 10 }));
  if (!steps.length) return null;
  return { mode: "parallel", steps };
}

/** The picture the answer is judged on: after the opponents' reaction, when the lesson has one. */
export function reactedState(lesson: Pick<Lesson, "scene" | "interaction" | "reaction">, freeze: SimState, moved: SimState): SimState {
  const script = reactionScript(lesson, freeze, moved);
  if (!script) return moved;
  return simulate(lesson, script, { start: freeze, behaviours: true, frames: false }).final;
}

/** The carry the child drew (D21): smoothed, starting at the carrier, cut at the longest carry. */
export function dribblePath(lesson: Pick<Lesson, "interaction">, freeze: SimState, raw: readonly P[]): P[] {
  const who = lesson.interaction.who[0];
  const start = who ? freeze.players[who]?.at : undefined;
  if (!start) return [];
  const pts = raw.length && dist(raw[0]!, start) < 0.05 ? raw : [start, ...raw];
  if (pts.length < 2) return [start];
  const path = smoothPath(pts);
  const max = lesson.interaction.dribble?.maxLengthM ?? DRIBBLE_MAX_M;
  if (pathLengthM(path) <= max) return path;
  const out: P[] = [path[0]!];
  let acc = 0;
  for (let i = 1; i < path.length; i++) {
    const d = dist(path[i - 1]!, path[i]!);
    if (acc + d >= max) {
      out.push(pointAtDistanceM(path, max));
      break;
    }
    acc += d;
    out.push(path[i]!);
  }
  return out;
}

/** Run the carry from the freeze: the carrier dribbles, behaviours run, opponents can tackle. */
export function carryOut(
  lesson: Pick<Lesson, "scene" | "interaction">,
  freeze: SimState,
  raw: readonly P[],
  opts: { frames?: boolean } = {},
): { path: P[]; sim: SimResult; carry: CarryOutcome } {
  const path = dribblePath(lesson, freeze, raw);
  const who = lesson.interaction.who[0] ?? "";
  const sim = simulate(lesson, { mode: "parallel", steps: [] }, {
    start: freeze,
    behaviours: true,
    frames: opts.frames ?? false,
    carry: { who, path, speedMps: lesson.interaction.dribble?.speedMps ?? DRIBBLE_SPEED_MPS },
  });
  return { path, sim, carry: sim.carry! };
}

/** Play two results back to back (the second starts where the first ended). */
function concat(a: SimResult, b: SimResult): SimResult {
  const off = a.durationMs;
  return {
    frames: [...a.frames, ...b.frames.slice(1).map((f) => ({ ...f, t: f.t + off }))],
    events: [...a.events, ...b.events.map((e) => ({ ...e, t: e.t + off }))],
    final: b.final,
    durationMs: off + b.durationMs,
    cues: [...a.cues, ...b.cues.map((c) => ({ ...c, t: c.t + off, end: c.end + off }))],
    ...(a.carry ? { carry: a.carry } : {}),
  };
}

/** Which ending script plays for a verdict. */
export function outcomeScript(lesson: Lesson, success: boolean, failKey?: string): Script {
  if (success) return lesson.outcomes.success;
  const f = lesson.outcomes.fail;
  if ("steps" in f && Array.isArray((f as Script).steps)) return f as Script;
  const rec = f as Record<string, Script>;
  return (failKey ? rec[failKey] : undefined) ?? rec.default ?? Object.values(rec)[0]!;
}

/**
 * Play the ending for an answer, from the freeze state, with behaviours on.
 * With a reaction (D20) the moved players first run to their spots while the opponents react,
 * then the ending plays: the same picture the judge saw.
 */
export function playOutcome(lesson: Lesson, answer: Answer, success: boolean, failKey?: string, opts: { frames?: boolean } = {}): SimResult {
  const freeze = freezeState(lesson);
  if (answer.type === "dribble") {
    // D21: the carry plays first (what the judge saw), then the ending from where it finished.
    const c = carryOut(lesson, freeze, answer.path, { frames: opts.frames ?? true });
    let script = outcomeScript(lesson, success, failKey);
    const by = c.carry.tackledBy;
    if (by) {
      // After a tackle the defender breaks away with the ball (towards the goal he attacks); the pressing stops.
      const p = c.sim.final.players[by]!;
      const dir = p.team === "away" ? -1 : 1;
      const to = { x: p.at.x, y: Math.min(98, Math.max(2, p.at.y + (dir * 5) / 1.05)) };
      script = { mode: "sequential", steps: [{ kind: "move", who: by, to, ms: 800, face: dir > 0 ? 0 : 180 }, { kind: "group", script }] };
    }
    const end = simulate(lesson, script, { start: c.sim.final, answer, behaviours: !by, ...(opts.frames === undefined ? {} : { frames: opts.frames }) });
    return concat(c.sim, end);
  }
  const moved = applyAnswerToState(freeze, answer);
  const reaction = answer.type === "drag" ? reactionScript(lesson, freeze, moved) : null;
  const ending = outcomeScript(lesson, success, failKey);
  return simulate(lesson, reaction ? { mode: "sequential", steps: [{ kind: "group", script: reaction }, { kind: "group", script: ending }] } : ending, {
    start: reaction ? freeze : moved,
    answer,
    behaviours: true,
    ...(opts.frames === undefined ? {} : { frames: opts.frames }),
  });
}

/** Smoothed path end and facing, for judging path answers. */
export function pathEnd(raw: readonly { x: number; y: number }[]) {
  const path = smoothPath(raw);
  const end = path[path.length - 1]!;
  const prev = path.length > 1 ? path[path.length - 2]! : end;
  return { path, end, facing: dist(prev, end) > 1e-6 ? angleTo(prev, end) : 0 };
}
