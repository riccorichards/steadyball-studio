import { describe, expect, it } from "vitest";
import type { PlayDef } from "@pss/schema";
import { NET_SECONDS, PAGE, PLAYS, actionClock, compilePlay, ease, move, warp } from "@pss/cinema";

const near = (a: readonly number[], b: readonly number[], eps = 1e-6) => a.every((v, i) => Math.abs(v - b[i]!) < eps);

describe("eases: GSAP's formulas", () => {
  it.each([
    ["power1.out", 0.5, 0.75],
    ["power2.out", 0.5, 0.875],
    ["power1.inOut", 0.25, 0.125],
    ["power2.inOut", 0.75, 0.9375],
    ["power3.inOut", 0.25, 0.03125],
    ["power2.in", 0.5, 0.125],
    ["back.out(2.2)", 0.5, 1.15],
    ["linear", 0.3, 0.3],
  ] as const)("%s(%s) = %s", (name, p, v) => expect(ease(name)(p)).toBeCloseTo(v, 9));
  it("ends at 0 and 1", () => {
    for (const n of ["power1.out", "power2.inOut", "back.out(2.2)", "expo.out", "sine.inOut"]) {
      expect(ease(n)(0)).toBeCloseTo(0, 9);
      expect(ease(n)(1)).toBeCloseTo(1, 9);
    }
  });
  it("rejects a name it doesn't know", () => expect(() => ease("bounce.out")).toThrow(/Unknown ease/));
});

describe("the ball's path from the events", () => {
  const pass: PlayDef = {
    players: [
      { id: "8", kit: "home", at: [20, 50] },
      { id: "9", kit: "home", at: [40, 60], runs: [{ to: [40, 70], at: 0, d: 2 }] },
    ],
    ball: [{ type: "pass", from: "8", to: [30, 50], at: 0.5, d: 1 }],
  };
  it("a pass starts at the passer's foot, 0.7 m towards where it goes", () => {
    const p = compilePlay(pass);
    expect(near(p.ball!.pos(0), [20.7, 50])).toBe(true);
    expect(near(p.ball!.pos(0.5), [20.7, 50])).toBe(true);
  });
  it("a pass ends at its spot, eased (power1.out), and the ball rests there", () => {
    const p = compilePlay(pass);
    expect(near(p.ball!.pos(1.5), [30, 50])).toBe(true);
    expect(near(p.ball!.pos(9), [30, 50])).toBe(true);
    const half = p.ball!.pos(1.0)[0];
    expect(half).toBeCloseTo(20.7 + (30 - 20.7) * 0.75, 9);
  });
  it("a pass to a player ends 0.7 m in front of him, where he is when it arrives", () => {
    const p = compilePlay({ ...pass, ball: [{ type: "pass", from: "8", to: "9", at: 0, d: 1 }] });
    const nine = p.pos["9"]!(1);
    const end = p.ball!.pos(1);
    expect(Math.hypot(end[0] - nine[0], end[1] - nine[1])).toBeCloseTo(0.7, 6);
    expect(end[0]).toBeLessThan(nine[0]); // on the passer's side
  });
  it("every later event starts where the last one left the ball", () => {
    const p = compilePlay({
      ...pass,
      ball: [
        { type: "pass", from: "8", to: [30, 50], at: 0, d: 1 },
        { type: "touch", by: "9", to: [32, 55], at: 1.2, d: 0.5 },
      ],
    });
    expect(near(p.ball!.pos(1.2), [30, 50])).toBe(true);
    expect(near(p.ball!.pos(1.7), [32, 55])).toBe(true);
    expect(p.kicks).toEqual([0]); // a touch is not a strike
    expect(p.lines).toHaveLength(1);
  });
  it("a dribble keeps the ball at the runner's foot, ahead of him", () => {
    const p = compilePlay({
      players: [{ id: "4", kit: "home", at: [24, 20], runs: [{ to: [27.5, 22.5], at: 0, d: 1, ease: "linear" }] }],
      ball: [{ type: "dribble", by: "4", at: 0, d: 1 }],
    });
    const me = p.pos["4"]!(0.5), b = p.ball!.pos(0.5);
    expect(Math.hypot(b[0] - me[0], b[1] - me[1])).toBeCloseTo(0.6, 6);
    expect(b[0] - me[0]).toBeGreaterThan(0); // in the direction he runs
  });
  it("a shot is lifted, highest halfway, and rolls on into the net", () => {
    const p = compilePlay({
      players: [{ id: "9", kit: "home", at: [36, 90] }],
      ball: [{ type: "shot", from: "9", to: [31.3, 105], at: 0, d: 0.4, lift: 0.3, net: 1.4 }],
    });
    expect(p.ball!.h(0.2)).toBeCloseTo(0.3, 9);
    expect(p.ball!.h(0.5)).toBe(0);
    expect(near(p.ball!.pos(0.4 + NET_SECONDS), [31.2, 106.4])).toBe(true);
    expect(p.length).toBeCloseTo(0.4 + NET_SECONDS, 9);
    expect(p.lines[0]!.kind).toBe("zone");
  });
  it("names an unknown player", () => {
    expect(() => compilePlay({ players: [{ id: "8", kit: "home", at: [0, 0] }], ball: [{ type: "pass", from: "6", to: [1, 1], at: 0, d: 1 }] })).toThrow(/no player "6"/);
  });
});

describe("the library's plays keep the approved maths", () => {
  it("pitch-map/half-space: the ball and the 9 as the trailer's hand-written stage moved them", () => {
    const H = PAGE.movements.half;
    // the trailer's own lines (test/fixtures/pitch-map-01-trailer.stage.html)
    const hBall = move([H.passer8[0] + 0.6, H.passer8[1] + 0.4], H.ballTo, 0, H.passSeconds, "power1.out");
    const h9 = move(H.runner9From, [H.ballTo[0] + 0.3, H.ballTo[1] + 0.5], 0, H.passSeconds, "power1.inOut");
    const p = compilePlay(PLAYS["pitch-map/half-space"]!);
    for (const m of [0, 0.3, 0.8, 1.2, 1.6, 2]) {
      expect(near(p.ball!.pos(m), hBall(m))).toBe(true);
      expect(near(p.pos["9"]!(m), h9(m))).toBe(true);
    }
  });
});

describe("slow motion: the play's clock", () => {
  it("runs at speed 1, slows inside the window, then finishes the play and holds", () => {
    const c = actionClock(13.8, 1.6, 12.7, [{ at: 1.45, for: 1.85, speed: 0.35135 }]);
    const original = warp([[13.8, 0], [14.15, 0.35], [16.0, 1.0], [16.6, 1.6]]);
    for (const t of [13, 13.8, 14, 14.15, 15, 16, 16.3, 16.6, 18]) expect(c.at(t)).toBeCloseTo(original(t), 4);
    expect(c.reelAt(0.35)).toBeCloseTo(14.15, 6);
    expect(c.reelAt(1.6)).toBeCloseTo(16.6, 3);
  });
  it("without slow motion, action time is reel time from the start", () => {
    const c = actionClock(2, 1.5, 0);
    expect(c.at(2.7)).toBeCloseTo(0.7, 9);
    expect(c.at(9)).toBeCloseTo(1.5, 9);
  });
});

describe("stage 2 blocks: dribbles, multi-part clocks, rewind, freeze", () => {
  it("a dribble with `to` runs the ball from the dribbler's foot to the spot", () => {
    const p = compilePlay({
      players: [{ id: "4", kit: "home", at: [24, 20], runs: [{ to: [27.5, 22.5], at: 0, d: 1.15, ease: "power1.in" }] }],
      ball: [{ type: "dribble", by: "4", to: [27.9, 22.9], at: 0, d: 1.15, ease: "power1.in", foot: [0.5, 0.45] }],
    });
    expect(near(p.ball!.pos(0), [24.5, 20.45])).toBe(true);
    expect(near(p.ball!.pos(1.15), [27.9, 22.9])).toBe(true);
    expect(p.kicks).toEqual([]);
  });
  it("a dribble with `foot` and `lead` sits at that offset from where he will be", () => {
    const p = compilePlay({
      players: [{ id: "9", kit: "home", at: [36, 79], runs: [{ to: [40, 88], at: 0, d: 2, ease: "linear" }] }],
      ball: [{ type: "dribble", by: "9", at: 0, d: 2, foot: [0.15, 0.55], lead: 0.12 }],
    });
    const ahead = p.pos["9"]!(1.12);
    expect(near(p.ball!.pos(1), [ahead[0] + 0.15, ahead[1] + 0.55])).toBe(true);
    const end = p.pos["9"]!(2);
    expect(near(p.ball!.pos(1.95), [end[0] + 0.15, end[1] + 0.55])).toBe(true); // never past the dribble's end
  });
  it("a shot's own roll into the net", () => {
    const p = compilePlay({ players: [{ id: "9", kit: "home", at: [40, 90] }], ball: [{ type: "shot", from: "9", to: [31.3, 105], at: 0, d: 0.75, net: 1.3, netFor: 0.25 }] });
    expect(p.length).toBeCloseTo(1.0, 9);
    expect(near(p.ball!.pos(1.0), [31.2, 106.3])).toBe(true);
  });
  it("the library's wrong way keeps the approved maths (ball and their 9)", () => {
    const B = PAGE.movements.thirds.buildup;
    const ahead = (p: readonly number[], d: number[]) => [p[0]! + d[0]!, p[1]! + d[1]!] as [number, number];
    const aBall = (m: number) => (m < 1.15 ? move(ahead(B.our4, [0.5, 0.45]), ahead(B.dribbleTo, [0.4, 0.4]), 0, 1.15, "power1.in")(m)
      : move(ahead(B.dribbleTo, [0.4, 0.4]), ahead(B.winTo, [-0.1, -0.7]), 1.2, 1.8, "power1.inOut")(m));
    const a9 = (m: number) => (m < 1.15 ? move(B.their9, B.pressTo, 0, 1.15, "power1.out")(m) : move(B.pressTo, B.winTo, 1.25, 1.8, "power1.inOut")(m));
    const p = compilePlay(PLAYS["pitch-map/buildup-wrong"]!);
    for (const m of [0, 0.5, 1.15, 1.18, 1.3, 1.6, 1.8, 3]) {
      expect(near(p.ball!.pos(m), aBall(m))).toBe(true);
      expect(near(p.pos["their9"]!(m), a9(m))).toBe(true);
    }
  });
  it("slow motion, catch-up, hold at the end, then the rewind back to 0 (reel 2's build-up)", () => {
    const c = actionClock(9.9, 1.8, 9.2, [{ at: 1.4, for: 1.5, speed: 0.55 / 1.5 }, { at: 2.9, for: 0.4, speed: 1.375 }], [], { at: 3.8, for: 1.0 });
    const original = warp([[9.9, 0], [10.6, 0.7], [12.1, 1.25], [12.5, 1.8], [13.0, 1.8], [14.0, 0]]);
    for (const t of [9, 9.9, 10.3, 10.6, 11.4, 12.1, 12.3, 12.5, 12.8, 13.0, 13.5, 14.0, 15, 18]) expect(c.at(t)).toBeCloseTo(original(t), 6);
  });
  it("a freeze stands the play still, then it plays on", () => {
    const c = actionClock(0, 2, 0, [], [{ at: 0.5, for: 1 }]);
    expect(c.at(1.2)).toBeCloseTo(0.5, 9);
    expect(c.at(2)).toBeCloseTo(1, 9);
    expect(c.at(9)).toBeCloseTo(2, 9);
  });
});
