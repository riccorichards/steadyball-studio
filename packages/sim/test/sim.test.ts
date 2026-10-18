import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dist } from "@pss/geometry";
import { validateLesson, type Lesson } from "@pss/schema";
import { frameAt, freezeState, initialState, playOutcome, simulate, TICK_MS } from "@pss/sim";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const load = (name: string): Lesson => {
  const r = validateLesson(JSON.parse(readFileSync(`${root}fixtures/${name}.lesson.json`, "utf8")));
  if (!r.ok) throw new Error(`${name} invalid`);
  return r.value;
};

describe("simulator", () => {
  it("the freeze state is the end of the intro", () => {
    const l = load("half-turn");
    const f = freezeState(l);
    expect(f.players.h4!.at.x).toBeCloseTo(43, 9);
    expect(f.players.h4!.at.y).toBeCloseTo(23, 9);
    expect(f.ball.holder).toBe("h4");
    expect(f.ball.at).toEqual(f.players.h4!.at);
  });

  it("runs at a fixed 60 Hz", () => {
    const l = load("half-turn");
    const r = simulate(l, l.intro, { start: initialState(l) });
    // 900 ms move + 400 ms wait = 78 ticks, plus the frame at t = 0.
    expect(r.frames).toHaveLength(79);
    expect(r.durationMs).toBeCloseTo(78 * TICK_MS, 6);
    expect(frameAt(r, 10_000)).toBe(r.frames[r.frames.length - 1]);
  });

  it("is deterministic", () => {
    const l = load("passing-triangle");
    const a = simulate(l, l.intro, { start: initialState(l) });
    const b = simulate(l, l.intro, { start: initialState(l) });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it("an intercepted pass ends with the interceptor", () => {
    const l = load("third-man");
    const r = playOutcome(l, { type: "pass_sequence", sequence: ["h4", "h8"] }, false, "order");
    expect(r.final.ball.holder).toBe("a6");
    expect(r.events.some((e) => e.kind === "pass" && e.intercepted)).toBe(true);
  });

  it("play_answer replays a pass sequence, then the run into zones.14", () => {
    const l = load("third-man");
    const r = playOutcome(l, { type: "pass_sequence", sequence: ["h4", "h9", "h8"] }, true);
    expect(r.events.filter((e) => e.kind === "received").map((e) => (e as { by: string }).by)).toEqual(["h9", "h8"]);
    expect(r.final.players.h8!.at.x).toBeCloseTo(50, 6);
    expect(r.final.players.h8!.at.y).toBeCloseTo(75, 6);
    expect(r.final.ball.holder).toBe("h8");
  });

  it("a drawn run gets a lead pass that meets the runner", () => {
    const l = load("curved-run");
    const path = l.solution.moves!.h11!.path!;
    const r = playOutcome(l, { type: "path", who: "h11", path }, true);
    const received = r.events.find((e) => e.kind === "received");
    expect(received && "by" in received && received.by).toBe("h11");
    expect(r.events.at(-1)).toMatchObject({ kind: "shot", by: "h11", result: "goal" });
  });

  it("an offside ending raises the flag", () => {
    const l = load("curved-run");
    const r = playOutcome(l, { type: "path", who: "h11", path: [{ x: 32, y: 79 }] }, false, "offside");
    expect(r.events.some((e) => e.kind === "flag")).toBe(true);
  });

  it("holdLine keeps the back line flat while the run plays", () => {
    const l = load("curved-run");
    const r = playOutcome(l, { type: "path", who: "h11", path: l.solution.moves!.h11!.path! }, true);
    const ys = ["a2", "a4", "a5", "a3"].map((id) => r.final.players[id]!.at.y);
    expect(Math.max(...ys) - Math.min(...ys)).toBeLessThan(1e-6);
  });

  it("a rush stops short of the target", () => {
    const l = load("cut-back");
    const r = playOutcome(l, { type: "drag", moves: { h9: { at: { x: 50, y: 88.5 } } } }, false, "marked");
    expect(dist(r.final.players.a5!.at, r.final.players.h9!.at)).toBeCloseTo(1.5, 1);
  });
});
