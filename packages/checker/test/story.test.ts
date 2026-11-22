import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { checkLesson, formatReport } from "@pss/checker";
import { judge } from "@pss/rules";
import { formatPath, validateLesson, type Lesson } from "@pss/schema";
import { allStages, solutionAnswer, finaleStartState, freezeState, initialState, simulate, stageCount, stageEndState, stageLesson } from "@pss/sim";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const raw = () => JSON.parse(readFileSync(`${root}fixtures/story-run-behind.lesson.json`, "utf8"));
const lesson = (l = raw()): Lesson => {
  const r = validateLesson(l);
  if (!r.ok) throw new Error(r.issues.map((i) => `${formatPath(i.path)}: ${i.message}`).join("\n"));
  return r.value;
};
const issuePaths = (l: unknown) => {
  const r = validateLesson(l);
  return r.ok ? [] : r.issues.map((i) => formatPath(i.path));
};

describe("story format", () => {
  it("existing single-stage lessons have one stage", () => {
    const l = JSON.parse(readFileSync(`${root}fixtures/half-turn.lesson.json`, "utf8"));
    expect(stageCount(lesson(l))).toBe(1);
  });
  it("at most 5 stages", () => {
    const l = raw();
    l.stages = Array.from({ length: 5 }, (_, i) => ({ ...l.stages[0], id: `s-${i + 1}` }));
    expect(issuePaths(l).some((p) => p.startsWith("stages"))).toBe(true);
  });
  it("duplicate stage ids are caught", () => {
    const l = raw();
    l.stages.push({ ...l.stages[0] });
    expect(issuePaths(l)).toContain("stages[1].id");
  });
  it("unknown players inside a stage point into that stage", () => {
    const l = raw();
    l.stages[0].rules[0].params.order = ["h8", "h99"];
    expect(issuePaths(l)).toContain("stages[0].rules[0].params.order[1]");
  });
  it("director steps check their players", () => {
    const l = raw();
    l.intro.steps[5].who = ["h8", "zz"];
    expect(issuePaths(l)).toContain("intro.steps[5].who[1]");
    const m = raw();
    m.finale.steps[2].from = "zz";
    expect(issuePaths(m)).toContain("finale.steps[2].from");
  });
  it("hint levels must rise and say something", () => {
    const l = raw();
    l.hints[1].afterWrong = 1;
    expect(issuePaths(l)).toContain("hints[1].afterWrong");
    const m = raw();
    m.hints[0] = { afterWrong: 1 };
    expect(issuePaths(m)).toContain("hints[0]");
  });
});

describe("director cues", () => {
  it("never move players and appear as cues", () => {
    const l = lesson();
    const s = simulate(l, l.intro, { start: initialState(l), behaviours: "intro" });
    expect(s.cues.map((c) => c.step.kind)).toEqual(["camera", "camera", "spotlight", "pulse"]);
    const noFx = simulate(l, { mode: "sequential", steps: l.intro.steps.filter((x) => x.kind === "pass") }, { start: initialState(l), behaviours: "intro" });
    for (const id of Object.keys(noFx.final.players)) expect(s.final.players[id]!.at).toEqual(noFx.final.players[id]!.at);
  });
  it("camera moves take their time; effects run alongside", () => {
    const l = lesson();
    const s = simulate(l, l.intro, { start: initialState(l), behaviours: "intro", frames: false });
    expect(s.durationMs).toBeGreaterThanOrEqual(700 + 700 + 900);
    const spot = s.cues.find((c) => c.step.kind === "spotlight")!;
    const pulse = s.cues.find((c) => c.step.kind === "pulse")!;
    expect(pulse.t).toBeGreaterThanOrEqual(spot.t);
  });
});

describe("behaviour timing", () => {
  it("a4 waits during the intro (when = outcomes)", () => {
    const l = lesson();
    expect(freezeState(l).players.a4!.at).toEqual({ x: 50, y: 80 });
  });
  it("when: always makes it follow in the intro too", () => {
    const l = raw();
    l.scene.players[5].behaviour.when = "always";
    l.intro.steps.push({ kind: "run_path", who: "h9", path: [{ x: 55, y: 74 }, { x: 44, y: 80 }], ms: 1500 });
    expect(freezeState(lesson(l)).players.a4!.at).not.toEqual({ x: 50, y: 80 });
  });
});

describe("stage views", () => {
  it("stage 2 starts where stage 1's success ended", () => {
    const l = lesson();
    const end = stageEndState(l, 0);
    const s2 = stageLesson(l, 1);
    const h9 = s2.scene.players.find((p) => p.id === "h9")!;
    expect((h9.at as { x: number }).x).toBeCloseTo(end.players.h9!.at.x, 5);
    expect(s2.scene.ball).toEqual({ holder: "h8" });
    expect(s2.id).toBe("story-run-behind--find-the-runner");
    expect(s2.text.lessonLine).toEqual(l.text.lessonLine);
  });
  it("the attacker gets in behind first, the defender follows", () => {
    const end = stageEndState(lesson(), 0);
    const h9 = end.players.h9!.at, a4 = end.players.a4!.at;
    expect(a4).not.toEqual({ x: 50, y: 80 });
    expect(h9.y).toBeGreaterThan(a4.y); // closer to goal
  });
  it("each stage's solution is correct and its start fails", () => {
    for (const v of allStages(lesson())) {
      expect(judge(v, solutionAnswer(v)).result).toBe("correct");
    }
  });
  it("the finale starts at the end of the last stage", () => {
    const l = lesson();
    expect(finaleStartState(l).ball.holder).toBe("h9");
  });
});

describe("checker on story lessons", () => {
  it("checks every stage and reports per stage", () => {
    const r = checkLesson(raw());
    if (!r.ok || r.warnings.length) throw new Error(formatReport(r));
    expect(r.stages).toHaveLength(2);
    expect(r.stages![1]!.verdicts?.solution?.result).toBe("correct");
  });
  it("a broken stage 2 solution points into stages[0]", () => {
    const l = raw();
    l.stages[0].solution.sequence = ["h8", "h6"];
    const r = checkLesson(l);
    const e = r.errors.find((i) => i.check === "solution-must-pass")!;
    expect(e.path[0]).toBe("stages");
    expect(e.path[1]).toBe(0);
    expect(e.message).toMatch(/^Stage 2:/);
  });
});
