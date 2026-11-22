/**
 * The timeline view of a script: one lane per player, blocks at times.
 *
 * Scripts can nest sequential and parallel groups; the timeline flattens them to absolute
 * times per lane and writes them back in one normal form:
 *   parallel( lane A: sequential(wait, step, wait, step…), lane B: … )
 * A `play_answer` step (the child's own answer replaying) is a barrier: blocks after it
 * belong to the next phase and start when the answer finishes, however long it takes.
 */
import type { Script, Step } from "@pss/schema";

export type Primitive = Exclude<Step, { kind: "group" } | { kind: "wait" }>;

export interface Block {
  id: string;
  /** Player id, or "_answer" for play_answer, "_ref" for the referee's flag. */
  lane: string;
  /** 0 before the first play_answer, 1 after it, and so on. */
  phase: number;
  /** Start within its phase (ms). */
  start: number;
  step: Primitive;
}

export const ANSWER_LANE = "_answer";
export const REF_LANE = "_ref";
/** Director lanes: effects can overlap each other, so each kind has its own lane. */
export const CAMERA_LANE = "_cam";
export const SPOT_LANE = "_spot";
export const FX_LANE = "_fx";
export const SLOW_LANE = "_slow";
export const CAPTION_LANE = "_cap";
export const DIRECTOR_LANES = [CAMERA_LANE, SPOT_LANE, FX_LANE, SLOW_LANE, CAPTION_LANE] as const;

export const stepMs = (s: Step): number => ("ms" in s && typeof s.ms === "number" ? s.ms : 0);

/** Spotlight, pulse, reveal and slow motion run alongside the next step instead of before it (as in the simulation). */
export const advancesTime = (s: Step): boolean => !(s.kind === "spotlight" || s.kind === "pulse" || s.kind === "reveal" || s.kind === "slowmo");

export function laneOf(s: Primitive): string {
  switch (s.kind) {
    case "move":
    case "run_path":
    case "rush":
      return s.who;
    case "pass":
    case "shoot":
      return s.from;
    case "flag":
      return REF_LANE;
    case "play_answer":
      return ANSWER_LANE;
    case "camera":
      return CAMERA_LANE;
    case "spotlight":
      return SPOT_LANE;
    case "slowmo":
      return SLOW_LANE;
    case "pulse":
    case "reveal":
      return FX_LANE;
    case "caption":
      return CAPTION_LANE;
  }
}

/** Flatten a script into blocks. */
export function toBlocks(script: Script): Block[] {
  const blocks: Block[] = [];
  let phase = 0;
  let counter = 0;
  const add = (step: Primitive, start: number) => blocks.push({ id: `b${counter++}`, lane: laneOf(step), phase, start, step });

  // Returns the end time; `phase` advances (and time resets) when a play_answer is passed.
  const walk = (s: Script, t0: number): number => {
    let cursor = t0;
    let end = t0;
    for (const st of s.steps) {
      const start = s.mode === "sequential" ? cursor : t0;
      let e: number;
      if (st.kind === "group") e = walk(st.script, start);
      else if (st.kind === "wait") e = start + st.ms;
      else if (st.kind === "play_answer") {
        add(st, 0);
        phase++;
        // After the barrier, time restarts at 0 for this phase.
        cursor = 0;
        end = 0;
        continue;
      } else {
        add(st, start);
        e = start + (advancesTime(st) ? stepMs(st) : 0);
      }
      if (s.mode === "sequential") cursor = e;
      end = Math.max(end, e);
    }
    return s.mode === "sequential" ? cursor : end;
  };
  walk(script, 0);
  return blocks;
}

/** Push blocks later where they overlap within a lane, keeping order. */
export function normalize(blocks: Block[]): Block[] {
  const out: Block[] = [];
  const byKey = new Map<string, Block[]>();
  for (const b of blocks) {
    const k = `${b.phase}|${b.lane}`;
    byKey.set(k, [...(byKey.get(k) ?? []), b]);
  }
  for (const list of byKey.values()) {
    list.sort((a, b) => a.start - b.start || a.id.localeCompare(b.id));
    let end = 0;
    for (const b of list) {
      const start = Math.max(Math.round(b.start), b.lane === ANSWER_LANE ? 0 : end);
      out.push({ ...b, start });
      // Effects that run alongside may overlap each other.
      end = start + (advancesTime(b.step) ? stepMs(b.step) : 0);
    }
  }
  return out.sort((a, b) => a.phase - b.phase || a.start - b.start || a.lane.localeCompare(b.lane));
}

/** Write blocks back as a script, in the normal form described above. */
export function toScript(blocks: Block[]): Script {
  const nb = normalize(blocks);
  const phases = Math.max(0, ...nb.map((b) => b.phase));
  const answers = nb.filter((b) => b.lane === ANSWER_LANE).sort((a, b) => a.phase - b.phase);
  const segment = (phase: number): Step[] => {
    const lanes = new Map<string, Block[]>();
    for (const b of nb.filter((x) => x.phase === phase && x.lane !== ANSWER_LANE)) lanes.set(b.lane, [...(lanes.get(b.lane) ?? []), b]);
    const groups: Script[] = [];
    for (const [, list] of [...lanes.entries()].sort(([a], [b]) => a.localeCompare(b))) {
      const steps: Step[] = [];
      let t = 0;
      for (const b of list) {
        if (b.start > t) steps.push({ kind: "wait", ms: b.start - t });
        steps.push(b.step);
        t = b.start + (advancesTime(b.step) ? stepMs(b.step) : 0);
      }
      groups.push({ mode: "sequential", steps });
    }
    if (groups.length === 0) return [];
    if (groups.length === 1) return groups[0]!.steps;
    return [{ kind: "group", script: { mode: "parallel", steps: groups.map((g) => ({ kind: "group" as const, script: g })) } }];
  };
  if (answers.length === 0 && phases === 0) {
    const steps = segment(0);
    // A single parallel group unwraps to a parallel script.
    const only = steps[0];
    if (steps.length === 1 && only?.kind === "group") return only.script;
    return { mode: "sequential", steps };
  }
  const steps: Step[] = [];
  for (let p = 0; p <= phases; p++) {
    steps.push(...segment(p));
    const a = answers.find((x) => x.phase === p);
    if (a) steps.push(a.step);
  }
  return { mode: "sequential", steps };
}

/** Length of each phase in ms, given how long the answer replay takes. */
export function phaseLengths(blocks: Block[]): number[] {
  const phases = Math.max(0, ...blocks.map((b) => b.phase)) + 1;
  return Array.from({ length: phases }, (_, p) =>
    Math.max(0, ...blocks.filter((b) => b.phase === p && b.lane !== ANSWER_LANE).map((b) => b.start + (advancesTime(b.step) ? stepMs(b.step) : 0))),
  );
}

/** Absolute time of a block, given the answer's replay time. */
export function absoluteStart(b: Block, lengths: number[], answerMs: number): number {
  let t = 0;
  for (let p = 0; p < b.phase; p++) t += (lengths[p] ?? 0) + answerMs;
  if (b.lane === ANSWER_LANE) return t - answerMs;
  return t + b.start;
}

export function totalMs(blocks: Block[], answerMs: number): number {
  const lengths = phaseLengths(blocks);
  const answers = blocks.filter((b) => b.lane === ANSWER_LANE).length;
  const base = lengths.reduce((a, b) => a + b, 0) + answers * answerMs;
  // Effects may run on past the last step.
  return Math.max(base, ...blocks.filter((b) => b.lane !== ANSWER_LANE).map((b) => absoluteStart(b, lengths, answerMs) + stepMs(b.step)));
}
