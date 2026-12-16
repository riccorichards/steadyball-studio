import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parsePlayFile, type PlayFile, type PlayTake } from "@pss/schema";
import {
  SHAPES,
  applyShape,
  ballTicks,
  copyStart,
  deleteBallEvent,
  deleteRun,
  emptyHistory,
  mirrorPlay,
  movePathPoint,
  offsideLine,
  playForSave,
  pushHistory,
  redoHistory,
  removePlayPlayer,
  renamePlayPlayer,
  runGroups,
  samePlay,
  setRunSpeed,
  shiftRun,
  takeLength,
  takeRuns,
  undoHistory,
} from "../src/playEdit";

// Reel director phase 1 (docs/pm/specs/reel-director.md): editing a recorded take without recording it again.
const SWEET = new URL("../../../playbook/plays/half-space/sweet-spot.json", import.meta.url);
const sweetRaw = () => JSON.parse(readFileSync(SWEET, "utf8")) as unknown;
const valid = (f: PlayFile) => {
  const p = parsePlayFile(f);
  expect(p.ok ? [] : p.issues).toEqual([]);
};

// player 9: a two-leg run (0.3 -> 2.3), a pause, then a one-leg run (3 -> 4)
const take = (): PlayTake => ({
  runs: {
    "9": [
      { to: [36, 80], at: 0.3, d: 1, ease: "linear" },
      { to: [38, 89], at: 1.3, d: 1, ease: "linear" },
      { to: [30, 95], at: 3, d: 1, ease: "linear" },
    ],
    "7": [{ to: [60, 70], at: 0.5, d: 2 }],
  },
  ball: [
    { type: "pass", from: "8", to: "9", at: 1, d: 1 },
    { type: "shot", from: "9", to: [34, 105], at: 4, d: 0.8 },
  ],
});
const file = (t: PlayTake = take()): PlayFile => ({
  kind: "play",
  start: {
    players: [
      { id: "8", team: "home", number: 8, at: [36, 56] },
      { id: "9", team: "home", number: 9, at: [36, 73] },
      { id: "7", team: "home", number: 7, at: [64, 64] },
      { id: "t4", team: "away", number: 4, at: [40, 81] },
      { id: "t1", team: "away", number: 1, kit: "keeper", at: [34, 102] },
    ],
    ball: [36.5, 56.6],
  },
  takes: { right: t, wrong: {} },
});

describe("runs: legs with no pause are one run", () => {
  it("groups a player's legs and gives each run its path from where he stood", () => {
    expect(runGroups(take().runs!["9"]!)).toEqual([{ first: 0, last: 1 }, { first: 2, last: 2 }]);
    const runs = takeRuns(file(), take()).filter((r) => r.player === "9");
    expect(runs.map((r) => [r.at, r.end])).toEqual([[0.3, 2.3], [3, 4]]);
    expect(runs[0]!.path).toEqual([[36, 73], [36, 80], [38, 89]]);
    expect(runs[1]!.path).toEqual([[38, 89], [30, 95]]);
  });
});

describe("edit after recording", () => {
  it("drags one point of a path, and nothing else", () => {
    const t = movePathPoint(take(), "9", 1, [40.123, 88.456]);
    expect(t.runs!["9"]![1]!.to).toEqual([40.12, 88.46]);
    expect(t.runs!["9"]![0]).toEqual(take().runs!["9"]![0]);
    expect(t.runs!["7"]).toEqual(take().runs!["7"]);
    expect(t.ball).toEqual(take().ball);
    valid(file(t));
  });

  it("shifts one run later or earlier; never before 0 nor into the player's other runs", () => {
    const later = shiftRun(take(), "9", 1, 0.5);
    expect(later.runs!["9"]![2]!.at).toBe(3.5);
    expect(later.runs!["9"]!.slice(0, 2)).toEqual(take().runs!["9"]!.slice(0, 2));
    expect(shiftRun(take(), "9", 0, -5).runs!["9"]![0]!.at).toBe(0);
    expect(shiftRun(take(), "9", 0, -5).runs!["9"]![1]!.at).toBe(1);
    // run 2 can't start before run 1 ends (2.3 + 0.1)
    expect(shiftRun(take(), "9", 1, -5).runs!["9"]![2]!.at).toBe(2.4);
    // run 1 can't end after run 2 starts
    expect(shiftRun(take(), "9", 0, 5).runs!["9"]![1]!.at).toBe(1.9);
    expect(runGroups(shiftRun(take(), "9", 0, 5).runs!["9"]!).length).toBe(2);
    valid(file(later));
  });

  it("makes one run faster or slower from the same start; a slow-down stops at the next run", () => {
    const fast = setRunSpeed(take(), "9", 0, 2);
    expect(fast.runs!["9"]!.slice(0, 2).map((l) => [l.at, l.d])).toEqual([[0.3, 0.5], [0.8, 0.5]]);
    expect(fast.runs!["9"]![2]).toEqual(take().runs!["9"]![2]);
    expect(fast.runs!["7"]).toEqual(take().runs!["7"]);
    const slow = setRunSpeed(take(), "9", 1, 0.5);
    expect(slow.runs!["9"]![2]!.d).toBe(2);
    const capped = setRunSpeed(take(), "9", 0, 0.1);
    const end = capped.runs!["9"]![1]!.at + capped.runs!["9"]![1]!.d;
    expect(end).toBeLessThanOrEqual(2.9 + 1e-9);
    expect(runGroups(capped.runs!["9"]!).length).toBe(2);
    valid(file(fast));
  });

  it("deletes one run, or a ball event; an empty player or list is left out", () => {
    expect(deleteRun(take(), "9", 0).runs!["9"]).toEqual([take().runs!["9"]![2]]);
    const no7 = deleteRun(take(), "7", 0);
    expect(no7.runs!["7"]).toBeUndefined();
    expect(deleteRun({ runs: { "7": [{ to: [1, 1], at: 0, d: 1 }] } }, "7", 0)).toEqual({});
    expect(deleteBallEvent(take(), 0).ball).toEqual([take().ball![1]]);
    expect(deleteBallEvent(deleteBallEvent(take(), 0), 0).ball).toBeUndefined();
    expect(() => deleteRun(take(), "9", 5)).toThrow();
    valid(file(no7));
  });

  it("ball ticks and the length are in play seconds (after the take's speed)", () => {
    const t = { ...take(), speed: 2 };
    expect(ballTicks(t).map((b) => [b.type, b.at])).toEqual([["pass", 0.5], ["shot", 2]]);
    expect(takeLength(t)).toBe(2.4);
  });

  it("undo and redo step through the edits; a new edit drops the redo list", () => {
    let h = emptyHistory<number>();
    h = pushHistory(h, 1);
    h = pushHistory(h, 2); // present: 3
    const u = undoHistory(h, 3)!;
    expect(u.value).toBe(2);
    const u2 = undoHistory(u.history, 2)!;
    expect(u2.value).toBe(1);
    expect(undoHistory(u2.history, 1)).toBeNull();
    const r = redoHistory(u2.history, 1)!;
    expect(r.value).toBe(2);
    expect(pushHistory(r.history, 2).future).toEqual([]);
  });
});

describe("quick start", () => {
  it("shape presets add their players, and move ones with the same id", () => {
    const f = applyShape(file(), "their-back-four-and-two");
    expect(f.start.players.filter((p) => p.team === "away" && p.kit !== "keeper").map((p) => p.id).sort()).toEqual(["t2", "t3", "t4", "t5", "t6", "t8"]);
    expect(f.start.players.find((p) => p.id === "t4")!.at).toEqual(SHAPES["their-back-four"].players.find((p) => p.id === "t4")!.at);
    const front = applyShape(file(), "our-front-three");
    expect(front.start.players.filter((p) => ["7", "9", "11"].includes(p.id)).length).toBe(3);
    valid(f);
    valid(front);
  });

  it("mirror swaps left and right for the start, the runs, the ball and rule spots; twice is the same play", () => {
    const f = { ...file(), rules: [{ type: "lane_open" as const, from: "8", to: [50, 80] as [number, number], at: 1 }] };
    const m = mirrorPlay(f);
    expect(m.start.players[0]!.at).toEqual([32, 56]);
    expect(m.start.ball).toEqual([31.5, 56.6]);
    expect(m.takes.right!.runs!["7"]![0]!.to).toEqual([8, 70]);
    expect(m.takes.right!.ball![1]).toMatchObject({ to: [34, 105] });
    expect((m.rules![0] as { to: unknown }).to).toEqual([18, 80]);
    expect(samePlay(mirrorPlay(m), f)).toBe(true);
    valid(m);
  });

  it("copies the start from another play; players the takes used who are gone leave the takes", () => {
    const other: PlayFile = { kind: "play", start: { players: [{ id: "9", team: "home", at: [10, 10] }, { id: "t4", team: "away", at: [20, 90] }] }, takes: {} };
    const f = copyStart(file(), other);
    expect(f.start).toEqual(other.start);
    expect(f.start).not.toBe(other.start);
    expect(Object.keys(f.takes.right!.runs!)).toEqual(["9"]);
    expect(f.takes.right!.ball!.map((e) => e.type)).toEqual(["shot"]); // the pass from 8 is gone
    valid(f);
  });

  it("rename and remove reach every take, its ball events and its focus", () => {
    const f = { ...file(), takes: { right: { ...take(), focus: { players: ["9"] } } } };
    const r = renamePlayPlayer(f, "9", "10");
    expect(r.takes.right!.runs!["10"]).toBeDefined();
    expect(r.takes.right!.ball![0]).toMatchObject({ to: "10" });
    expect(r.takes.right!.focus!.players).toEqual(["10"]);
    const x = removePlayPlayer(f, "9");
    expect(x.takes.right!.runs!["9"]).toBeUndefined();
    expect(x.takes.right!.ball).toBeUndefined();
    expect(x.takes.right!.focus!.players).toEqual([]);
  });
});

describe("guides", () => {
  it("the offside line is their last outfield player (not the keeper), never below halfway", () => {
    const f = file();
    const at = Object.fromEntries(f.start.players.map((p) => [p.id, p.at as [number, number]]));
    expect(offsideLine(f.start.players, at)).toBe(81);
    expect(offsideLine(f.start.players, { ...at, t4: [40, 30] })).toBe(52.5);
    expect(offsideLine(f.start.players.filter((p) => p.team === "home"), at)).toBeNull();
  });
});

describe("old play files load and save unchanged", () => {
  it("sweet-spot opened and saved with no edit is the file as it was (no new date, no reordering)", () => {
    const raw = sweetRaw();
    const p = parsePlayFile(raw);
    if (!p.ok) throw new Error("sweet-spot no longer parses");
    const out = playForSave(p.value, p.value, "2099-01-01");
    expect(out).toBe(p.value);
    expect(samePlay(out, raw)).toBe(true);
  });

  it("an edit gets today's date and drops empty run lists", () => {
    const p = parsePlayFile(sweetRaw());
    if (!p.ok) throw new Error("sweet-spot no longer parses");
    const name = Object.keys(p.value.takes)[0]!;
    const t = p.value.takes[name]!;
    const edited = { ...p.value, takes: { ...p.value.takes, [name]: { ...t, runs: { ...t.runs, "8": [] } , note: "x" } } };
    const out = playForSave(edited, p.value, "2099-01-01");
    expect(out.meta!.date).toBe("2099-01-01");
    expect(out.takes[name]!.runs!["8"]).toBeUndefined();
    valid(out);
  });
});
