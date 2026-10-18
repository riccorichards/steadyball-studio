import {
  cameraPxPerM,
  GRACE_FLOOR_PX,
  inShape,
  MIN_PLAYER_GAP_M,
  nearestFreeSpot,
  resolveLandmark,
  type P,
  type SceneSnapshot,
  type Shape,
} from "@pss/geometry";
import type { Answer, Lesson } from "@pss/schema";
import { cloneState, freezeState, pathEnd, resolvePoint, snapshot, type SimState } from "@pss/sim";

export const MIN_GRACE_M = 1.0;
export const DEFAULT_FACING_GRACE_DEG = 15;

/** Everything a rule needs to judge one answer. */
export interface JudgeContext {
  lesson: Lesson;
  /** State at the freeze, before the answer. */
  freeze: SimState;
  /** State with the answer applied (drags moved, path runner at the end of the run). */
  state: SimState;
  scene: SceneSnapshot;
  answer: Answer;
  /** Smoothed run, for path answers. */
  path?: P[];
  pxPerM: number;
  /** Positional grace in metres. */
  graceM: number;
  /** Facing grace in degrees. */
  facingGraceDeg: number;
}

export interface Prepared {
  ctx: JudgeContext;
  /** Players nudged off an overlap, with where they ended up. */
  nudged: Array<{ id: string; from: P; to: P }>;
  /** Players dropped outside the allowed area; they snap back (not a failed attempt). */
  snappedBack: string[];
}

export function lessonPxPerM(lesson: Lesson): number {
  return cameraPxPerM(lesson.scene.camera.focus);
}

/** Positional grace: max(1.0 m, 12 px, the lesson's tolerance slider). */
export function graceFor(lesson: Lesson, pxPerM = lessonPxPerM(lesson)): number {
  return Math.max(MIN_GRACE_M, GRACE_FLOOR_PX / pxPerM, lesson.solution.tolerance.radiusM);
}

function boundsShape(lesson: Lesson, scene: SceneSnapshot): Shape | null {
  const b = lesson.interaction.bounds;
  if (!b) return null;
  if ("landmark" in b) return resolveLandmark(b.landmark, scene);
  return { kind: "rect", ...b };
}

/**
 * Turn a raw answer into a judged position:
 * drags outside bounds snap back, overlaps are nudged (D: overlap is not a failure),
 * paths are smoothed and the runner stands at the end.
 */
export function prepare(lesson: Lesson, answer: Answer, freeze: SimState = freezeState(lesson)): Prepared {
  const state = cloneState(freeze);
  const nudged: Prepared["nudged"] = [];
  const snappedBack: string[] = [];
  const touchable = new Set(lesson.interaction.who);
  let path: P[] | undefined;

  if (answer.type === "drag") {
    const bounds = boundsShape(lesson, snapshot(freeze));
    const ids = Object.keys(answer.moves).filter((id) => touchable.has(id) && state.players[id]).sort();
    for (const id of ids) {
      const mv = answer.moves[id]!;
      const p = state.players[id]!;
      if (bounds && !inShape(mv.at, bounds)) {
        snappedBack.push(id);
        continue;
      }
      p.at = { ...mv.at };
      if (mv.facing !== undefined && lesson.interaction.allowRotate) p.facing = mv.facing;
    }
    for (const id of ids) {
      if (snappedBack.includes(id)) continue;
      const p = state.players[id]!;
      const others = Object.values(state.players)
        .filter((o) => o.id !== id)
        .map((o) => o.at);
      const free = nearestFreeSpot(p.at, others, MIN_PLAYER_GAP_M);
      if (free.x !== p.at.x || free.y !== p.at.y) {
        nudged.push({ id, from: p.at, to: free });
        p.at = free;
      }
    }
  } else if (answer.type === "path" && touchable.has(answer.who) && state.players[answer.who]) {
    const runner = state.players[answer.who]!;
    // The run always starts at the runner.
    const raw = [runner.at, ...answer.path];
    const end = pathEnd(raw);
    path = end.path;
    runner.at = end.end;
    runner.facing = end.facing;
  }

  if (state.ball.holder && state.players[state.ball.holder]) state.ball.at = { ...state.players[state.ball.holder]!.at };
  const pxPerM = lessonPxPerM(lesson);
  const ctx: JudgeContext = {
    lesson,
    freeze,
    state,
    scene: snapshot(state),
    answer,
    ...(path ? { path } : {}),
    pxPerM,
    graceM: graceFor(lesson, pxPerM),
    facingGraceDeg: lesson.solution.tolerance.facingDeg ?? DEFAULT_FACING_GRACE_DEG,
  };
  return { ctx, nudged, snappedBack };
}

/** Resolve a rule target: "ball", a player id, a landmark id (its centre), or a point. */
export function targetPoint(t: unknown, ctx: JudgeContext): P {
  if (typeof t === "object" && t !== null && "x" in t) return t as P;
  if (t === "ball") return ctx.state.ball.at;
  if (typeof t === "string") {
    const p = ctx.state.players[t];
    if (p) return p.at;
    return resolvePoint({ landmark: t }, ctx.scene);
  }
  throw new Error(`Bad target ${String(t)}`);
}
