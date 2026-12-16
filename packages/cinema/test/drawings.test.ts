import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsePlayFile, type PlayDrawing, type PlayFile, type PlayTake } from "@pss/schema";
import {
  DRAW_COLOURS,
  addDrawing,
  autoOffside,
  checkPlay,
  compilePlay,
  copyDrawing,
  deleteDrawing,
  drawLimit,
  drawingBars,
  drawingShape,
  moveTakeDrawing,
  newDrawingId,
  passPoints,
  pinBox,
  pinPoints,
  recordedRun,
  runArrowFromRecording,
  setDrawingTimes,
  shiftDrawingTimes,
  takeToPlayDef,
  thinPath,
  unpinPoints,
  updateDrawing,
  type Pt,
} from "@pss/cinema";
import { offsideLine, playForSave, takeRuns } from "../../studio/src/playEdit";

// Reel director phase 2 (docs/pm/specs/reel-director.md): drawings on a recorded take.
const SWEET = new URL("../../../playbook/plays/half-space/sweet-spot.json", import.meta.url);
const sweet = (): PlayFile => {
  const p = parsePlayFile(JSON.parse(readFileSync(SWEET, "utf8")));
  if (!p.ok) throw new Error("sweet-spot doesn't parse");
  return p.value;
};
const startAt = (f: PlayFile): Record<string, Pt> => Object.fromEntries(f.start.players.map((p) => [p.id, [p.at[0], p.at[1]] as Pt]));

/** one of each of the seven kinds, on the "half" take */
const seven = (): PlayDrawing[] => [
  { type: "box", id: "box1", in: 0, out: 2, points: [[30, 70], [40, 70], [40, 76], [30, 76]], colour: "half" },
  { type: "box", id: "box2", in: 1, out: 4, pin: ["t5", "t4"], points: [[0, 0], [1, 0], [1, -6], [0, -6]] },
  { type: "offside", id: "offside1", in: 0, out: 5 },
  { type: "run", id: "run1", in: 0.3, out: 2.3, player: "10", run: 1, colour: "green" },
  { type: "run", id: "run2", in: 2, out: 4, points: [[20, 60], [25, 70], [24, 80]], colour: "red" },
  { type: "pass", id: "pass1", in: 2, out: 3, from: "8", to: [44, 80], curve: 3 },
  { type: "spotlight", id: "spot1", in: 0, out: 1, player: "10", tag: true },
  { type: "question", id: "q1", in: 0, out: 1, player: "t8" },
  { type: "label", id: "label1", in: 0, out: 2, at: [40, 90], text: "the sweet spot" },
];
const withSeven = (): PlayFile => {
  const f = sweet();
  return { ...f, takes: { ...f.takes, half: { ...f.takes.half!, drawings: seven() } } };
};

describe("drawings: schema", () => {
  it("old play files load unchanged (no drawings field is added)", () => {
    const raw = JSON.parse(readFileSync(SWEET, "utf8"));
    const p = parsePlayFile(raw);
    expect(p.ok && p.value).toEqual(raw);
  });
  it("takes all seven kinds and round-trips them through JSON unchanged", () => {
    const f = withSeven();
    const back = parsePlayFile(JSON.parse(JSON.stringify(f)));
    expect(back.ok).toBe(true);
    expect(back.ok && back.value).toEqual(f);
  });
  it("the Studio's save keeps them: saved, reloaded, the same", () => {
    const f = withSeven();
    const saved = JSON.parse(JSON.stringify(playForSave(f, null, "2026-12-16")));
    const back = parsePlayFile(saved);
    expect(back.ok && back.value.takes).toEqual(f.takes);
  });
  it("refuses out before in, two drawings with one id, a run with both or neither, a long label", () => {
    const bad = (d: unknown[]) => {
      const f = sweet();
      return parsePlayFile({ ...f, takes: { ...f.takes, half: { ...f.takes.half, drawings: d } } }).ok;
    };
    expect(bad([{ type: "question", id: "q1", in: 2, out: 1, player: "9" }])).toBe(false);
    expect(bad([{ type: "question", id: "q1", in: 0, out: 1, player: "9" }, { type: "question", id: "q1", in: 0, out: 1, player: "8" }])).toBe(false);
    expect(bad([{ type: "run", id: "r", in: 0, out: 1 }])).toBe(false);
    expect(bad([{ type: "run", id: "r", in: 0, out: 1, player: "9", run: 1, points: [[1, 1], [2, 2]] }])).toBe(false);
    expect(bad([{ type: "label", id: "l", in: 0, out: 1, at: [1, 1], text: "one two three four" }])).toBe(false);
    expect(bad([{ type: "label", id: "l", in: 0, out: 1, at: [1, 1], text: "one two three" }])).toBe(true);
  });
});

describe("drawings: geometry", () => {
  it("a pinned box goes back where it was drawn, moves with its players and stretches with their gap", () => {
    const a: Pt = [30, 78], b: Pt = [39, 78];
    const box: Pt[] = [[31, 78], [38, 78], [38, 72], [31, 72]];
    const local = pinPoints(box, a, b);
    unpinPoints(local, a, b).forEach((p, i) => {
      expect(p[0]).toBeCloseTo(box[i]![0], 1);
      expect(p[1]).toBeCloseTo(box[i]![1], 1);
    });
    // both step 5 m up: the box steps 5 m up
    const up = unpinPoints(local, [30, 83], [39, 83]);
    expect(up[2]![1]).toBeCloseTo(77, 1);
    // the gap opens to 18 m: the box is twice as wide, as deep as before
    const wide = unpinPoints(local, [30, 78], [48, 78]);
    expect(wide[1]![0] - wide[0]![0]).toBeCloseTo(14, 1);
    expect(wide[0]![1] - wide[3]![1]).toBeCloseTo(6, 1);
  });
  it("the automatic offside line is phase 1's guide", () => {
    const f = sweet(), at = startAt(f);
    expect(autoOffside(f.start.players, at)).toBe(offsideLine(f.start.players, at));
    expect(autoOffside(f.start.players, at)).toBe(78);
    expect(autoOffside([{ id: "9", team: "home" }], { 9: [1, 1] })).toBeNull();
  });
  it("a recorded run is the Studio's run (same grouping, same path)", () => {
    const f = sweet();
    for (const take of Object.values(f.takes))
      for (const r of takeRuns(f, take)) {
        const got = recordedRun(f, take, r.player, r.run + 1)!;
        expect(got.path).toEqual(r.path);
        expect([got.at, got.end]).toEqual([r.at, r.end]);
      }
    expect(recordedRun(f, f.takes.half!, "10", 3)).toBeNull();
  });
  it("draws every kind at a moment, following the players", () => {
    const f = withSeven(), take = f.takes.half!, at = startAt(f);
    const shapes = Object.fromEntries(take.drawings!.map((d) => [d.id, drawingShape(d, { file: f, take, at })]));
    expect(shapes.offside1).toEqual({ type: "offside", my: 78 });
    expect(shapes.spot1).toEqual({ type: "spotlight", at: [48, 68], tag: "10" });
    expect(shapes.q1).toEqual({ type: "question", at: [37, 66.5] });
    expect(shapes.run1).toEqual({ type: "run", points: recordedRun(f, take, "10", 1)!.path });
    const pass = shapes.pass1 as { points: Pt[] };
    expect(pass.points[0]).toEqual([36, 56]);
    expect(pass.points[pass.points.length - 1]).toEqual([44, 80]);
    // the bend: the middle is 3 m to the left of the straight line
    const mid = pass.points[8]!, straight: Pt = [40, 68];
    expect(Math.hypot(mid[0] - straight[0], mid[1] - straight[1])).toBeCloseTo(3, 5);
    expect(passPoints([0, 0], [10, 0])).toEqual([[0, 0], [10, 0]]);
    // the pinned box moves when t4 moves
    const moved = drawingShape(take.drawings![1]!, { file: f, take, at: { ...at, t4: [39, 83], t5: [30, 83] } }) as { points: Pt[] };
    expect(moved.points[0]![1]).toBeCloseTo(83, 5);
    expect(drawingShape(take.drawings![1]!, { file: f, take, at: {} })).toBeNull();
  });
});

describe("drawings: a dragged curve", () => {
  it("keeps a point every 1.5 m, the last one, and at most 64", () => {
    const drag: Pt[] = Array.from({ length: 101 }, (_, i) => [10, 10 + i * 0.1]);
    expect(thinPath(drag)).toEqual([[10, 10], [10, 11.5], [10, 13], [10, 14.5], [10, 16], [10, 17.5], [10, 19], [10, 20]]);
    const long: Pt[] = Array.from({ length: 2000 }, (_, i) => [5, i * 0.05]);
    const got = thinPath(long);
    expect(got.length).toBeLessThanOrEqual(64);
    expect(got[got.length - 1]).toEqual([5, 99.95]);
  });
});

describe("drawings: edits", () => {
  const t0 = (): PlayTake => withSeven().takes.half!;
  it("adds with a free id, deletes (the field goes when the last one goes), updates", () => {
    const t = t0();
    expect(newDrawingId(t, "box")).toBe("box3");
    expect(newDrawingId({}, "label")).toBe("label1");
    expect(() => addDrawing(t, seven()[0]!)).toThrow(/already/);
    let only: PlayTake = addDrawing({ speed: 1.2 }, seven()[7]!);
    expect(only.drawings).toHaveLength(1);
    only = deleteDrawing(only, "q1");
    expect(only).toEqual({ speed: 1.2 });
    const u = updateDrawing(t, "spot1", { tag: undefined, colour: "red" });
    expect(u.drawings![6]).toEqual({ type: "spotlight", id: "spot1", in: 0, out: 1, player: "10", colour: "red" });
  });
  it("sets and slides the times inside the take", () => {
    let t = setDrawingTimes(t0(), "q1", -1, 99, 6);
    expect(t.drawings![7]).toMatchObject({ in: 0, out: 6 });
    t = setDrawingTimes(t, "q1", 3, 3, 6);
    expect(t.drawings![7]).toMatchObject({ in: 3, out: 3.1 });
    t = shiftDrawingTimes(t0(), "label1", 10, 5);
    expect(t.drawings![8]).toMatchObject({ in: 3, out: 5 });
    t = shiftDrawingTimes(t0(), "label1", -10, 5);
    expect(t.drawings![8]).toMatchObject({ in: 0, out: 2 });
  });
  it("moves each kind: fixed shapes by the drag, a pinned box in its players' frame, player drawings stay", () => {
    const f = withSeven(), at = startAt(f);
    const t = (f.takes.half!.drawings!).reduce((tk, d) => moveTakeDrawing(tk, d.id, [2, -1], at), f.takes.half!);
    const by = Object.fromEntries(t.drawings!.map((d) => [d.id, d]));
    expect((by.box1 as { points: Pt[] }).points[0]).toEqual([32, 69]);
    expect((by.label1 as { at: Pt }).at).toEqual([42, 89]);
    expect((by.pass1 as { to: Pt }).to).toEqual([46, 79]);
    expect((by.run2 as { points: Pt[] }).points[0]).toEqual([22, 59]);
    expect(by.spot1).toEqual(seven()[6]);
    expect(by.run1).toEqual(seven()[3]);
    expect(by.offside1).toEqual(seven()[2]);
    const box = drawingShape(by.box2!, { file: f, take: t, at }) as { points: Pt[] };
    expect(box.points[0]![0]).toBeCloseTo(32, 1);
    expect(box.points[0]![1]).toBeCloseTo(77, 1);
  });
  it("pins and unpins a box where it is", () => {
    const f = sweet(), at = startAt(f);
    const box = seven()[0]!;
    const pinned = pinBox(box, ["t5", "t4"], at);
    expect(pinned).toMatchObject({ pin: ["t5", "t4"] });
    expect(pinBox(pinned, null, at)).toEqual(box);
    expect(() => pinBox(box, ["t5", "t5"], at)).toThrow(/1 m/);
    expect(() => pinBox(seven()[7]!, ["t5", "t4"], at)).toThrow(/space box/);
  });
  it("makes a run arrow from the recording, timed on the run", () => {
    const f = sweet();
    expect(runArrowFromRecording(f, f.takes.half!, "10", 2, "run1", "green")).toEqual({ type: "run", id: "run1", player: "10", run: 2, in: 2.42, out: 5.54, colour: "green" });
    expect(() => runArrowFromRecording(f, f.takes.half!, "9", 1, "run1")).toThrow(/no run/);
  });
  it("copies a drawing to another take, with a new id when taken and the times kept inside", () => {
    let f = withSeven();
    f = copyDrawing(f, "half", "label1", "centre", 1);
    expect(f.takes.centre!.drawings).toEqual([{ ...seven()[8]!, in: 0, out: 1 }]);
    f = copyDrawing(f, "half", "label1", "centre");
    expect(f.takes.centre!.drawings![1]).toMatchObject({ id: "label2", in: 0, out: 2 });
    expect(f.takes.half!.drawings).toEqual(seven());
  });
  it("bars on the timeline in play seconds", () => {
    const t = { ...t0(), speed: 2 };
    expect(drawingBars(t)[0]).toEqual({ id: "box1", type: "box", colour: "half", at: 0, end: 1 });
    expect(drawingBars(t)[3]!.colour).toBe("green");
  });
});

describe("drawings: check-play", () => {
  it("all seven kinds on the half take pass", () => {
    const fs = checkPlay(withSeven()).filter((x) => x.rule === "drawings");
    expect(fs).toEqual([]);
  });
  it("finds off the pitch, after the take, missing players and runs, a pin on one player, an unknown colour", () => {
    const f = sweet();
    const cp = compilePlay(takeToPlayDef(f, "half"));
    const lim = drawLimit(f.takes.half!, cp.length);
    expect(lim).toBeCloseTo(Math.max(cp.length, 5.71) + 0.6, 2);
    const ds: PlayDrawing[] = [
      { type: "label", id: "l1", in: 0, out: 1, at: [70, 50], text: "out" },
      { type: "question", id: "q1", in: 0, out: lim + 1, player: "9" },
      { type: "spotlight", id: "s1", in: 0, out: 1, player: "t9" },
      { type: "run", id: "r1", in: 0, out: 1, player: "9", run: 1 },
      { type: "box", id: "b1", in: 0, out: 1, pin: ["t4", "t4"], points: [[0, 0], [1, 0], [1, 1]] },
      { type: "offside", id: "o1", in: 0, out: 1, colour: "purple" },
      // pinned to their line, reaching 30 m behind it: past their goal line
      { type: "box", id: "b2", in: 0, out: 5, pin: ["t5", "t4"], points: [[0, 0], [1, 0], [1, 30], [0, 30]] },
    ];
    const fs = checkPlay({ ...f, takes: { ...f.takes, half: { ...f.takes.half, drawings: ds } } }).filter((x) => x.rule === "drawings");
    const msg = (id: string) => fs.filter((x) => x.element.startsWith(`drawing ${id} `)).map((x) => x.message).join(" | ");
    expect(msg("l1")).toMatch(/off the pitch/);
    expect(msg("q1")).toMatch(/after the take/);
    expect(msg("s1")).toMatch(/t9 isn't in the start/);
    expect(msg("r1")).toMatch(/no run 1/);
    expect(msg("b1")).toMatch(/himself/);
    expect(msg("o1")).toMatch(/palette/);
    expect(msg("b2")).toMatch(/off the pitch at \[\d+\.\d, 10\d\.\d\]/);
    expect(DRAW_COLOURS).toContain("gap");
    expect(fs.every((x) => x.take === "half")).toBe(true);
  });
});
