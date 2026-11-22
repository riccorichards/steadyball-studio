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

// Moved to @pss/sim (stages need them there); re-exported for existing callers.
export { solutionAnswer, startAnswer } from "@pss/sim";
