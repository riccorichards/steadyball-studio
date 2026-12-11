import { describe, expect, it } from "vitest";
import { parsePlayFile } from "@pss/schema";
import { dropTarget, onGoal, recordingToTake, type MetreSample } from "../src/playbook";

// Playbook mode (docs/pm/specs/playbook-recorder.md, stage 2): drags -> a take in the cinema play format.
const drag = (id: string, stroke: number, t0: number, t1: number, from: [number, number], to: [number, number], n = 10, bend = 0): MetreSample[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const k = i / n;
    return { id, stroke, t: t0 + (t1 - t0) * k, at: [from[0] + (to[0] - from[0]) * k + bend * Math.sin(Math.PI * k), from[1] + (to[1] - from[1]) * k] };
  });

describe("recordingToTake", () => {
  it("a straight drag is one run; the wait before the first drag is cut to 0.3 s", () => {
    const take = recordingToTake(drag("9", 0, 2000, 4000, [36, 73], [38, 89]), []);
    expect(take.runs!["9"]).toEqual([{ to: [38, 89], at: 0.3, d: 2, ease: "power1.inOut" }]);
  });

  it("a curved drag is a smoothed run of straight legs from the start to the drop", () => {
    const take = recordingToTake(drag("10", 0, 0, 3000, [48, 68], [49, 90], 30, 5), []);
    const runs = take.runs!["10"]!;
    expect(runs.length).toBeGreaterThan(2);
    expect(runs[runs.length - 1]!.to).toEqual([49, 90]);
    const end = runs[runs.length - 1]!.at + runs[runs.length - 1]!.d;
    expect(end).toBeCloseTo(3, 1); // it started at once: no wait to cut
    expect(Math.max(...runs.map((r) => r.to[0]))).toBeGreaterThan(50); // it bends
  });

  it("ball gestures become a pass, a dribble and a shot; the take is a valid play-file take", () => {
    const take = recordingToTake(drag("10", 0, 1000, 2500, [48, 68], [48, 80]), [
      { kind: "pass", from: "8", to: "10", t0: 0, t1: 900 },
      { kind: "dribble", by: "10", t0: 1000, t1: 2500 },
      { kind: "shot", from: "10", to: [50, 106], t0: 2600, t1: 3300 },
    ]);
    expect(take.ball).toEqual([
      { type: "pass", from: "8", to: "10", at: 0, d: 0.9 },
      { type: "dribble", by: "10", at: 1, d: 1.5 },
      { type: "shot", from: "10", to: [37.36, 105], at: 2.6, d: 0.7, net: 1.2 },
    ]);
    const file = { kind: "play", start: { players: [{ id: "8", team: "home", at: [36, 56] }, { id: "10", team: "home", at: [48, 68] }] }, takes: { right: take } };
    expect(parsePlayFile(file).ok).toBe(true);
  });
});

describe("dropTarget", () => {
  const players = [{ id: "8", at: [36, 56] as [number, number] }, { id: "10", at: [48, 68] as [number, number] }];
  it("on a player is a pass to him; on their goal a shot; else a pass into space", () => {
    expect(dropTarget([47, 67], players, "8")).toEqual({ kind: "pass", to: "10" });
    expect(dropTarget([36.2, 56.1], players, "8")).toEqual({ kind: "pass", to: [36.2, 56.1] }); // not to himself
    expect(dropTarget([34, 104], players, "8")).toEqual({ kind: "shot", to: [34, 104] });
    expect(onGoal([20, 104])).toBe(false);
    expect(dropTarget([20, 80], players, "8")).toEqual({ kind: "pass", to: [20, 80] });
  });
});
