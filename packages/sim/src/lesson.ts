import { smoothPath, angleTo, dist } from "@pss/geometry";
import type { Answer, Lesson, Script } from "@pss/schema";
import { simulate, type SimResult } from "./simulate";
import { cloneState, initialState, type SimState } from "./state";

/** The moment the action stops and the child acts: the end of the intro. */
export function freezeState(lesson: Lesson): SimState {
  return simulate(lesson, lesson.intro, { start: initialState(lesson), frames: false }).final;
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

/** Which ending script plays for a verdict. */
export function outcomeScript(lesson: Lesson, success: boolean, failKey?: string): Script {
  if (success) return lesson.outcomes.success;
  const f = lesson.outcomes.fail;
  if ("steps" in f && Array.isArray((f as Script).steps)) return f as Script;
  const rec = f as Record<string, Script>;
  return (failKey ? rec[failKey] : undefined) ?? rec.default ?? Object.values(rec)[0]!;
}

/** Play the ending for an answer, from the freeze state, with behaviours on. */
export function playOutcome(lesson: Lesson, answer: Answer, success: boolean, failKey?: string, opts: { frames?: boolean } = {}): SimResult {
  const start = applyAnswerToState(freezeState(lesson), answer);
  return simulate(lesson, outcomeScript(lesson, success, failKey), {
    start,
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
