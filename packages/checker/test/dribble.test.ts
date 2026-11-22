import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { checkLesson, formatReport } from "@pss/checker";
import { judge } from "@pss/rules";
import { formatPath, validateLesson, type Lesson } from "@pss/schema";
import { carryOut, freezeState, playOutcome, TACKLE_M } from "@pss/sim";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const raw = (n: string) => JSON.parse(readFileSync(`${root}fixtures/${n}.lesson.json`, "utf8"));
const lesson = (l: unknown): Lesson => {
  const r = validateLesson(l);
  if (!r.ok) throw new Error(r.issues.map((i) => `${formatPath(i.path)}: ${i.message}`).join("\n"));
  return r.value;
};
const carry = (l: Lesson, x: number, y: number, release?: string | { x: number; y: number }) =>
  judge(l, { type: "dribble", path: [{ x, y }], ...(release !== undefined ? { release } : {}) }, freezeState(l));

describe("2v1: drive at the defender, then pass", () => {
  const l = lesson(raw("two-v-one"));
  it("drive at him until he steps out, then pass: correct", () => {
    expect(carry(l, 56, 74, "h9").result).toBe("correct");
  });
  it("pass straight away: he hasn't committed → early", () => {
    expect(carry(l, 44, 70, "h9").failKey).toBe("early");
  });
  it("keep running at him: tackled", () => {
    const v = carry(l, 51, 77, "h9");
    expect(v.failKey).toBe("tackled");
  });
  it("the defender covers the pass first, then engages and jockeys goal-side", () => {
    const f = freezeState(l);
    const early = carryOut(l, f, [{ x: 44, y: 70 }]);
    expect(early.sim.final.players.a5!.at.y).toBeGreaterThan(75); // still back, in the lane
    const good = carryOut(l, f, [{ x: 56, y: 74 }]);
    expect(good.carry.tackledBy).toBeNull();
    expect(good.carry.minGapM).toBeGreaterThan(TACKLE_M);
    const a5 = good.sim.final.players.a5!.at;
    expect(a5.y).toBeGreaterThan(good.sim.final.players.h10!.at.y); // goal-side
  });
  it("the ending plays the carry, then the pass, then the goal", () => {
    const sim = playOutcome(l, { type: "dribble", path: [{ x: 56, y: 74 }], release: "h9" }, true);
    expect(sim.events.map((e) => e.kind)).toEqual(["pass", "received", "shot"]);
    expect(sim.final.ball.holder).toBeNull();
  });
  it("a tackle ends the carry: the defender has the ball and no pass is played", () => {
    const sim = playOutcome(l, { type: "dribble", path: [{ x: 51, y: 77 }], release: "h9" }, false, "tackled");
    expect(sim.events[0]).toMatchObject({ kind: "tackle", by: "a5", who: "h10" });
    expect(sim.events.some((e) => e.kind === "pass")).toBe(false);
    expect(sim.final.ball.holder).toBe("a5");
  });
  it("the carry is cut at the longest carry", () => {
    const c = carryOut(l, freezeState(l), [{ x: 42, y: 99 }]);
    const end = c.path[c.path.length - 1]!;
    expect(Math.hypot((end.x - 42) * 0.68, (end.y - 70) * 1.05)).toBeCloseTo(12, 0);
  });
});

describe("1v2: escape the press", () => {
  const l = lesson(raw("escape-the-press"));
  it("away from both, into the free side: correct", () => expect(carry(l, 30, 42).result).toBe("correct"));
  it("into them: tackled", () => expect(carry(l, 54, 46).failKey).toBe("tackled"));
  it("backwards: still under pressure (zone)", () => expect(carry(l, 50, 26).failKey).toBe("zone"));
  it("doing nothing fails", () => expect(judge(l, { type: "dribble", path: [freezeState(l).players.h6!.at] }).result).toBe("wrong"));
});

describe("dribble: validation and checker", () => {
  it("both fixtures pass the checker", () => {
    for (const n of ["two-v-one", "escape-the-press"]) {
      const r = checkLesson(lesson(raw(n)));
      expect(r.errors, formatReport(r)).toEqual([]);
    }
  });
  it("dribble needs one carrier; release player needs receivers and a release among them", () => {
    const b = raw("two-v-one");
    const two = { ...b, interaction: { ...b.interaction, who: ["h10", "h9"] } };
    expect(validateLesson(two).ok).toBe(false);
    const noTo = { ...b, interaction: { ...b.interaction, dribble: { release: "player" } } };
    expect(validateLesson(noTo).ok).toBe(false);
    const badRel = { ...b, solution: { ...b.solution, release: { x: 60, y: 80 } } };
    expect(validateLesson(badRel).ok).toBe(false);
    const keep = { ...b, rules: [{ type: "keeps_ball", failKey: "tackled", params: {} }], interaction: { type: "drag", who: ["h10"] }, solution: { moves: { h10: { at: { x: 50, y: 70 } } }, tolerance: { radiusM: 1.5 } } };
    expect(validateLesson(keep).ok).toBe(false);
  });
  it("the checker flags a carrier without the ball and a carry that doesn't start at him", () => {
    const b = raw("two-v-one");
    const noBall = lesson({ ...b, scene: { ...b.scene, ball: { holder: "h9" } } });
    expect(formatReport(checkLesson(noBall))).toMatch(/needs h10 to have the ball/);
    const off = lesson({ ...b, solution: { ...b.solution, moves: { h10: { path: [{ x: 30, y: 60 }, { x: 56, y: 74 }] } } } });
    expect(formatReport(checkLesson(off))).toMatch(/carry must start at h10/);
  });
  it("the engage behaviour and new rules are valid only with the right references", () => {
    const b = raw("two-v-one");
    const bad = structuredClone(b);
    bad.scene.players[2].behaviour.mark = "h77";
    expect(validateLesson(bad).ok).toBe(false);
  });
});
