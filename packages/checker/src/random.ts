import { fromM, toM, type P } from "@pss/geometry";
import type { Answer, Lesson } from "@pss/schema";
import { judge, solutionAnswer, type Verdict } from "@pss/rules";
import { freezeState } from "@pss/sim";

/** Small deterministic PRNG (mulberry32). */
export function prng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const nearby = (p: P, rnd: () => number, maxM: number): P => {
  const m = toM(p);
  const a = rnd() * 2 * Math.PI;
  const r = Math.sqrt(rnd()) * maxM;
  const q = fromM({ mx: m.mx + r * Math.sin(a), my: m.my + r * Math.cos(a) });
  return { x: Math.min(100, Math.max(0, q.x)), y: Math.min(100, Math.max(0, q.y)) };
};

/**
 * "Random child": answers scattered around the solution, with their verdicts.
 * Deterministic for a given seed, so the Studio list is stable.
 */
export function randomChild(lesson: Lesson, n = 20, seed = 1, spreadM = 6): Array<{ answer: Answer; verdict: Verdict }> {
  const rnd = prng(seed);
  const freeze = freezeState(lesson);
  const sol = solutionAnswer(lesson);
  const out: Array<{ answer: Answer; verdict: Verdict }> = [];
  for (let i = 0; i < n; i++) {
    let answer: Answer;
    switch (sol.type) {
      case "drag":
        answer = {
          type: "drag",
          moves: Object.fromEntries(
            Object.entries(sol.moves).map(([id, m]) => [
              id,
              m.facing === undefined ? { at: nearby(m.at, rnd, spreadM) } : { at: nearby(m.at, rnd, spreadM), facing: m.facing + (rnd() - 0.5) * 60 },
            ]),
          ),
        };
        break;
      case "path":
        answer = { ...sol, path: sol.path.map((p) => nearby(p, rnd, spreadM / 2)) };
        break;
      case "pass_sequence": {
        const who = [...lesson.interaction.who];
        const len = 2 + Math.floor(rnd() * Math.max(1, who.length - 1));
        const seq: string[] = [];
        for (let k = 0; k < len; k++) seq.push(who[Math.floor(rnd() * who.length)]!);
        answer = { type: "pass_sequence", sequence: seq };
        break;
      }
      case "choose": {
        const opts = lesson.interaction.options ?? [];
        answer = { type: "choose", pick: opts[Math.floor(rnd() * opts.length)]?.id ?? sol.pick };
        break;
      }
      case "tap_target": {
        const ids = Object.keys(freeze.players).sort();
        answer = { type: "tap_target", pick: ids[Math.floor(rnd() * ids.length)]! };
        break;
      }
      case "pass_space":
        answer = { type: "pass_space", to: nearby(sol.to, rnd, spreadM) };
        break;
      case "dribble":
        answer = { ...sol, path: sol.path.map((p) => nearby(p, rnd, spreadM / 2)) };
        break;
    }
    out.push({ answer, verdict: judge(lesson, answer, freeze) });
  }
  return out;
}
