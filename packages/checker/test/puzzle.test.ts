import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { checkLesson, formatReport } from "@pss/checker";
import { judge, prepare } from "@pss/rules";
import { formatPath, validateLesson, type Lesson } from "@pss/schema";
import { freezeState, passRace, playOutcome, raceMarginM } from "@pss/sim";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const raw = (n: string) => JSON.parse(readFileSync(`${root}fixtures/${n}.lesson.json`, "utf8"));
const lesson = (l: unknown): Lesson => {
  const r = validateLesson(l);
  if (!r.ok) throw new Error(r.issues.map((i) => `${formatPath(i.path)}: ${i.message}`).join("\n"));
  return r.value;
};
const pass = (l: Lesson, x: number, y: number) => judge(l, { type: "pass_space", to: { x, y } }, freezeState(l));

describe("pass into space: the race to the ball", () => {
  const l = lesson(raw("through-ball"));
  const f = freezeState(l);
  it("a lead pass into the gap: #9 gets there first, nobody cuts it out", () => {
    const r = passRace(l, f, { x: 47, y: 86 })!;
    expect(r.cutOut).toBeNull();
    expect(r.winner).toBe("h9");
    expect(raceMarginM(r, f, "h9")).toBeGreaterThan(3);
    expect(pass(l, 47, 86).result).toBe("correct");
  });
  it("a pass to his feet is not in behind: wrong", () => {
    const h9 = f.players.h9!.at;
    const v = pass(l, h9.x, h9.y);
    expect(v.result).toBe("wrong");
    expect(["cut", "line"]).toContain(v.failKey);
  });
  it("a pass near a centre-back is cut out", () => {
    expect(pass(l, 36, 86).failKey).toBe("cut");
  });
  it("too long: the keeper comes out and wins it", () => {
    const r = passRace(l, f, { x: 49, y: 94 })!;
    expect(r.winner === "a1" || r.cutOut !== null).toBe(true);
    expect(pass(l, 49, 94).result).toBe("wrong");
  });
  it("too short: in front of the defenders (does not break the line)", () => {
    expect(pass(l, 48, 74).failKey).toBe("line");
  });
  it("the ending plays the race: the ball goes to the spot and #9 collects it", () => {
    const sim = playOutcome(l, { type: "pass_space", to: { x: 47, y: 86 } }, true);
    const got = sim.events.find((e) => e.kind === "received");
    expect(got).toMatchObject({ by: "h9" });
    expect(sim.events.some((e) => e.kind === "shot")).toBe(true);
  });
  it("a cut-out pass ends with the defender on the ball", () => {
    const sim = playOutcome(l, { type: "pass_space", to: { x: 36, y: 86 } }, false, "cut");
    expect(sim.events.find((e) => e.kind === "pass")).toMatchObject({ intercepted: true });
    expect(sim.final.ball.holder).toBe("a4");
  });
});

describe("puzzle: opponents react before judging", () => {
  const l = lesson(raw("pull-the-cb"));
  const f = freezeState(l);
  const drag = (moves: Record<string, { x: number; y: number }>) => ({ type: "drag" as const, moves: Object.fromEntries(Object.entries(moves).map(([k, at]) => [k, { at }])) });
  it("#9 drops to the side, the centre-back follows, #10 is free", () => {
    const a = drag({ h9: { x: 40, y: 68 }, h10: { x: 50, y: 80 } });
    expect(judge(l, a, f).result).toBe("correct");
    const cb = prepare(l, a, f).ctx.state.players.a4!.at;
    expect(cb.y).toBeLessThan(74); // dragged out of the back line
  });
  it("the mirror image works too: rules, not one stored answer", () => {
    expect(judge(l, drag({ h9: { x: 62, y: 68 }, h10: { x: 50, y: 80 } }), f).result).toBe("correct");
  });
  it("only #10 moves: still marked", () => {
    expect(judge(l, drag({ h10: { x: 50, y: 80 } }), f).failKey).toBe("marked");
  });
  it("#9 drops straight back: the centre-back ends in the passing lane", () => {
    expect(judge(l, drag({ h9: { x: 50, y: 66 }, h10: { x: 50, y: 80 } }), f).failKey).toBe("lane");
  });
  it("only the first maxMoves moves count", () => {
    expect(judge(l, drag({ h9: { x: 40, y: 68 }, h10: { x: 50, y: 80 }, h7: { x: 70, y: 80 } }), f).result).toBe("wrong");
  });
  it("the ending starts with the reaction: the judged picture is what the child sees", () => {
    const a = drag({ h9: { x: 40, y: 68 }, h10: { x: 50, y: 80 } });
    const sim = playOutcome(l, a, true);
    const judged = prepare(l, a, f).ctx.state;
    const at = sim.frames[Math.round(2000 / (1000 / 60))]!.players.a4!;
    expect(at.x).toBeCloseTo(judged.players.a4!.at.x, 1);
    expect(at.y).toBeCloseTo(judged.players.a4!.at.y, 1);
  });
});

describe("new rules", () => {
  const base = raw("pull-the-cb");
  it("count_in_zone, gap_width, breaks_line", () => {
    const l = structuredClone(base);
    l.rules.push(
      { type: "count_in_zone", failKey: "numbers", params: { zone: { x0: 30, x1: 70, y0: 74, y1: 86 }, team: "away", max: 2 } },
      { type: "gap_width", failKey: "gap", params: { a: "a3", b: "a4", m: 15 } },
      { type: "breaks_line", failKey: "line", params: { line: ["a8", "a6"], to: "h10" } },
    );
    l.text.fail.numbers = { ka: "…", en: "…" };
    l.text.fail.gap = { ka: "…", en: "…" };
    l.text.fail.line = { ka: "…", en: "…" };
    const v = lesson(l);
    const f = freezeState(v);
    const r = judge(v, { type: "drag", moves: { h9: { at: { x: 40, y: 68 } }, h10: { at: { x: 50, y: 80 } } } }, f);
    expect(r.rules.map((x) => [x.type, x.pass])).toEqual([
      ["in_zone", true], ["min_distance", true], ["lane_open", true], ["count_in_zone", true], ["gap_width", false], ["breaks_line", true],
    ]);
  });
  it("validation: pass_space rules need a pass_space task; maxMoves fits the solution", () => {
    const l = structuredClone(base);
    l.rules.push({ type: "reaches_first", failKey: "race", params: { who: "h10" } });
    l.interaction.maxMoves = 1;
    const r = validateLesson(l);
    const paths = r.ok ? [] : r.issues.map((i) => formatPath(i.path));
    expect(paths).toContain("rules[3].type");
    expect(paths).toContain("solution.moves");
  });
  it("both new lessons pass every check", () => {
    for (const n of ["through-ball", "pull-the-cb"]) {
      const r = checkLesson(raw(n));
      if (!r.ok || r.warnings.length) throw new Error(formatReport(r));
    }
  });
});
