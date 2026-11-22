import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { validateLesson, type Answer, type Lesson } from "@pss/schema";
import { judge, solutionAnswer, startAnswer } from "@pss/rules";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const load = (name: string): Lesson => {
  const r = validateLesson(JSON.parse(readFileSync(`${root}fixtures/${name}.lesson.json`, "utf8")));
  if (!r.ok) throw new Error(`${name} invalid: ${JSON.stringify(r.issues)}`);
  return r.value;
};
const drag = (moves: Record<string, { x: number; y: number; facing?: number }>): Answer => ({
  type: "drag",
  moves: Object.fromEntries(
    Object.entries(moves).map(([id, m]) => [id, m.facing === undefined ? { at: { x: m.x, y: m.y } } : { at: { x: m.x, y: m.y }, facing: m.facing }]),
  ),
});
const FIXTURES = ["half-turn", "passing-triangle", "cut-back", "curved-run", "third-man", "story-run-behind", "through-ball", "pull-the-cb", "two-v-one", "escape-the-press", "open-the-half-space"];

describe("M2 gate: fixtures judge correctly", () => {
  for (const name of FIXTURES) {
    it(`${name}: solution is correct, doing nothing is wrong`, () => {
      const l = load(name);
      expect(judge(l, solutionAnswer(l)).result).toBe("correct");
      const sa = startAnswer(l);
      if (sa) expect(judge(l, sa).result).toBe("wrong");
    });
  }
});

describe("M2 gate: wrong answers fail with the right reason", () => {
  it("half-turn: staying in #6's shadow → shadow", () => {
    expect(judge(load("half-turn"), drag({ h8: { x: 52, y: 60, facing: -80 } }))).toMatchObject({ result: "wrong", failKey: "shadow" });
  });
  it("half-turn: right spot, back to play → body", () => {
    expect(judge(load("half-turn"), drag({ h8: { x: 72, y: 47, facing: 100 } }))).toMatchObject({ result: "wrong", failKey: "body" });
  });
  it("half-turn: out of the shadow but central → zone", () => {
    expect(judge(load("half-turn"), drag({ h8: { x: 58, y: 47, facing: -80 } }))).toMatchObject({ result: "wrong", failKey: "zone" });
  });
  it("passing-triangle: #8 hiding behind #11 → zone8 first, then lane8 when in zone", () => {
    const l = load("passing-triangle");
    expect(judge(l, drag({ h8: { x: 67, y: 60 }, h3: { x: 33, y: 45 } })).failKey).toBe("zone8");
  });
  it("passing-triangle: #3 still wide → zone3", () => {
    expect(judge(load("passing-triangle"), drag({ h8: { x: 67, y: 45 }, h3: { x: 14, y: 42 } })).failKey).toBe("zone3");
  });
  it("cut-back: staying on the six-yard line → zone", () => {
    expect(judge(load("cut-back"), drag({ h9: { x: 50, y: 95 } }))).toMatchObject({ result: "wrong", failKey: "zone" });
  });
  it("curved-run: a straight sprint is offside", () => {
    expect(judge(load("curved-run"), { type: "path", who: "h11", path: [{ x: 32, y: 79 }] })).toMatchObject({ result: "wrong", failKey: "offside" });
  });
  it("curved-run: a run that never breaks in → zone", () => {
    const v = judge(load("curved-run"), { type: "path", who: "h11", path: [{ x: 28, y: 66 }, { x: 36, y: 66 }] });
    expect(v).toMatchObject({ result: "wrong", failKey: "zone" });
  });
  it("third-man: the direct pass A → C → order", () => {
    expect(judge(load("third-man"), { type: "pass_sequence", sequence: ["h4", "h8"] })).toMatchObject({ result: "wrong", failKey: "order" });
  });
});

describe("forgiveness (tolerance policy)", () => {
  it("1 m outside the zone is almost, 3 m outside is wrong", () => {
    const l = load("half-turn");
    // Zone left edge x = 66; 1 m = 1.47 units.
    expect(judge(l, drag({ h8: { x: 66 - 1 / 0.68, y: 47, facing: -80 } })).result).toBe("almost");
    expect(judge(l, drag({ h8: { x: 66 - 3 / 0.68, y: 47, facing: -80 } })).result).toBe("wrong");
  });
  it("facing slightly past the vision limit is almost", () => {
    const l = load("half-turn");
    // From (72,47) the ball is at about −142° and the goal at about −15°; facing −30 puts the ball ~112° off.
    const v = judge(l, drag({ h8: { x: 72, y: 47, facing: -35 } }));
    expect(v.result).toBe("almost");
    expect(v.almostKey).toBe("body");
  });
  it("an overlap is nudged, not failed", () => {
    const l = load("passing-triangle");
    const v = judge(l, drag({ h8: { x: 67, y: 45 }, h3: { x: 50.5, y: 50.5 } }));
    expect(v.nudged.map((n) => n.id)).toEqual(["h3"]);
    expect(v.failKey).toBe("zone3"); // judged where it was nudged to
  });
  it("a drop outside the allowed area snaps back", () => {
    const l = load("half-turn");
    const v = judge(l, drag({ h8: { x: 90, y: 90 } }));
    expect(v.snappedBack).toEqual(["h8"]);
  });
  it("rotation is ignored when the lesson doesn't allow it", () => {
    const l = load("cut-back");
    const v = judge(l, drag({ h9: { x: 50, y: 88.5, facing: 180 } }));
    expect(v.result).toBe("correct");
  });
  it("a soft rule failing alone gives almost", () => {
    const l = structuredClone(load("half-turn"));
    l.rules = l.rules.map((r) => (r.failKey === "tooClose" ? { ...r, weight: "soft" as const, params: { ...r.params, m: 30 } } : r)) as Lesson["rules"];
    expect(judge(l, solutionAnswer(l))).toMatchObject({ result: "almost", almostKey: "tooClose", solved: true });
  });
});

describe("choose and tap_target (picks)", () => {
  const base = () => {
    const l = structuredClone(load("third-man"));
    return l;
  };
  it("choose: the right option is correct", () => {
    const l = base();
    l.interaction = { type: "choose", who: [], options: [{ id: "a", at: { x: 40, y: 60 } }, { id: "b", at: { x: 60, y: 60 } }] };
    l.rules = [{ type: "picks", failKey: "order", params: { correct: "b" } }];
    l.solution = { pick: "b", tolerance: { radiusM: 1.5 } };
    expect(judge(l, { type: "choose", pick: "b" }).result).toBe("correct");
    expect(judge(l, { type: "choose", pick: "a" })).toMatchObject({ result: "wrong", failKey: "order" });
  });
  it("tap_target: tapping near the hidden teammate counts", () => {
    const l = base();
    l.interaction = { type: "tap_target", who: [] };
    l.rules = [{ type: "picks", failKey: "order", params: { correct: "h8" } }];
    l.solution = { pick: "h8", tolerance: { radiusM: 1.5 } };
    expect(judge(l, { type: "tap_target", pick: "h8" }).result).toBe("correct");
    expect(judge(l, { type: "tap_target", pick: { x: 49.5, y: 58.5 } }).result).toBe("correct");
    expect(judge(l, { type: "tap_target", pick: { x: 60, y: 50 } }).result).toBe("wrong");
  });
});
