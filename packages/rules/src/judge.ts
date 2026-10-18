import type { Answer, Lesson } from "@pss/schema";
import { freezeState, type SimState } from "@pss/sim";
import { runRules, type RuleResult } from "./evaluate";
import { prepare, type Prepared } from "./prepare";

export type Result = "correct" | "almost" | "wrong";

export interface Verdict {
  result: Result;
  /** For wrong: the first must rule (array order) that failed beyond grace. Picks the fail text and ending. */
  failKey?: string;
  /** For almost: the first rule that only passed thanks to grace (or failed softly). */
  almostKey?: string;
  /** "almost" counts as solved. */
  solved: boolean;
  rules: RuleResult[];
  nudged: Prepared["nudged"];
  snappedBack: string[];
}

/**
 * Judge one answer.
 * correct: every rule passes on its own.
 * almost:  every must rule passes with grace; anything else failed only within grace or softly.
 * wrong:   a must rule fails beyond grace.
 */
export function judge(lesson: Lesson, answer: Answer, freeze: SimState = freezeState(lesson)): Verdict {
  const prep = prepare(lesson, answer, freeze);
  const rules = runRules(prep.ctx);
  const base = { rules, nudged: prep.nudged, snappedBack: prep.snappedBack };

  const hardFail = rules.find((r) => r.weight === "must" && !r.passWithGrace);
  if (hardFail) return { ...base, result: "wrong", failKey: hardFail.failKey, solved: false };

  const soft = rules.find((r) => !r.pass);
  if (soft) return { ...base, result: "almost", almostKey: soft.failKey, solved: true };

  return { ...base, result: "correct", solved: true };
}

/** The stored solution as an answer. */
export function solutionAnswer(lesson: Lesson): Answer {
  const s = lesson.solution;
  switch (lesson.interaction.type) {
    case "drag":
      return {
        type: "drag",
        moves: Object.fromEntries(
          Object.entries(s.moves ?? {}).map(([id, m]) => [id, m.facing === undefined ? { at: m.at! } : { at: m.at!, facing: m.facing }]),
        ),
      };
    case "path": {
      const [who, m] = Object.entries(s.moves ?? {})[0]!;
      return { type: "path", who, path: m.path!.slice(1) };
    }
    case "pass_sequence":
      return { type: "pass_sequence", sequence: s.sequence ?? [] };
    case "choose":
      return { type: "choose", pick: String(s.pick) };
    case "tap_target":
      return { type: "tap_target", pick: s.pick! };
  }
}

/** "Doing nothing": everyone stays where the freeze left them. Null when there is no such answer. */
export function startAnswer(lesson: Lesson, freeze: SimState = freezeState(lesson)): Answer | null {
  const it = lesson.interaction;
  switch (it.type) {
    case "drag":
      return {
        type: "drag",
        moves: Object.fromEntries(
          it.who.filter((id) => freeze.players[id]).map((id) => [id, { at: freeze.players[id]!.at, facing: freeze.players[id]!.facing }]),
        ),
      };
    case "path": {
      const who = it.who[0]!;
      const p = freeze.players[who];
      return p ? { type: "path", who, path: [p.at] } : null;
    }
    case "pass_sequence":
      return { type: "pass_sequence", sequence: [] };
    default:
      return null;
  }
}
