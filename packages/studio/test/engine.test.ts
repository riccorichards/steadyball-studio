import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { validateLesson, type Lesson, type Script } from "@pss/schema";
import { simulate, initialState, freezeState } from "@pss/sim";
import { checkLesson } from "@pss/checker";
import {
  addPlayer,
  addRule,
  blankLesson,
  importLesson,
  lessonFromTemplate,
  patchAt,
  removePlayer,
  removeRule,
  setInteractionType,
  strokesToBlocks,
  toBlocks,
  toScript,
  totalMs,
  updateRule,
  snapPoint,
  RULE_SPECS,
  Recorder,
} from "@pss/studio";

const root = `${process.cwd()}/`;
const fixture = (name: string): Lesson => {
  const r = validateLesson(JSON.parse(readFileSync(`${root}fixtures/${name}.lesson.json`, "utf8")));
  if (!r.ok) throw new Error(name);
  return r.value;
};

describe("lesson operations", () => {
  it("a blank lesson is valid and the checker lists only missing texts", () => {
    const l = blankLesson("blank-test");
    expect(validateLesson(l).ok).toBe(true);
    const r = checkLesson(l);
    expect(new Set(r.errors.map((e) => e.check))).toEqual(new Set(["text-present"]));
  });

  it("adds players with free numbers and ids", () => {
    let l = blankLesson("tt");
    const a = addPlayer(l, { team: "away", at: { x: 40, y: 60 } });
    expect(a.id).toBe("a2");
    l = a.lesson;
    const gk = addPlayer(l, { team: "away", at: { x: 50, y: 98 }, isGK: true });
    expect(gk.id).toBe("a1");
    expect(gk.lesson.scene.players.at(-1)).toMatchObject({ isGK: true, number: 1 });
  });

  it("removing a player cleans the task, solution and ball", () => {
    const l = removePlayer(blankLesson("tt"), "h6");
    expect("holder" in l.scene.ball && l.scene.ball.holder).toBe("h8");
    const l2 = removePlayer(blankLesson("tt"), "h8");
    expect(l2.interaction.who).toEqual([]);
    expect(l2.solution.moves?.h8).toBeUndefined();
  });

  it("every rule type can be added with valid defaults", () => {
    for (const spec of RULE_SPECS) {
      let l = blankLesson("tt");
      l = setInteractionType(l, spec.works[0]!);
      l = addRule(l, spec.type);
      const v = validateLesson(l);
      if (!v.ok) throw new Error(`${spec.type}: ${JSON.stringify(v.issues)}`);
      expect(l.text.fail[l.rules.at(-1)!.failKey]).toBeDefined();
    }
  });

  it("renaming a failKey moves its text; removing a rule removes its text", () => {
    let l = addRule(blankLesson("tt"), "lane_open");
    l.text.fail.lane = { ka: "ხაზი დაკეტილია" };
    l = updateRule(l, 1, { failKey: "blocked" });
    expect(l.text.fail.blocked?.ka).toBe("ხაზი დაკეტილია");
    expect(l.text.fail.lane).toBeUndefined();
    l = removeRule(l, 1);
    expect(l.text.fail.blocked).toBeUndefined();
  });

  it("switching interaction reshapes the solution", () => {
    const l = setInteractionType(blankLesson("tt"), "pass_sequence");
    expect(l.solution.sequence).toEqual(["h6", "h8"]);
    const c = setInteractionType(l, "choose");
    expect(c.interaction.options).toHaveLength(2);
    expect(c.solution.pick).toBe("a");
  });

  it("patchAt applies a checker fix immutably", () => {
    const l = blankLesson("tt");
    const p = patchAt(l, ["scene", "players", 1, "at"], { x: 1, y: 2 });
    expect(p.scene.players[1]!.at).toEqual({ x: 1, y: 2 });
    expect(l.scene.players[1]!.at).toEqual({ x: 60, y: 58 });
  });

  it("templates start a lesson with their setup and empty texts", () => {
    const t = JSON.parse(readFileSync(`${root}templates/receive-in-half-space.template.json`, "utf8"));
    const l = lessonFromTemplate(t, "from-template");
    expect(validateLesson(l).ok).toBe(true);
    expect(l.rules).toHaveLength(5);
    expect(l.meta.template).toBe("receive-in-half-space");
    expect(l.outcomes.success.steps[0]).toMatchObject({ kind: "pass", from: "h4", to: "h8" });
  });
});

describe("lenient import of AI JSON", () => {
  it("valid lessons import unchanged", () => {
    const f = fixture("cut-back");
    const r = importLesson(f);
    expect(r.notes).toEqual([]);
    expect(r.lesson).toEqual(f);
  });
  it("bad parts are dropped or reset, with notes", () => {
    const raw = structuredClone(fixture("half-turn")) as unknown as Record<string, unknown>;
    (raw.rules as unknown[]).push({ type: "teleport", failKey: "x", params: {} });
    (raw.scene as { players: unknown[] }).players.push({ id: "BAD ID", team: "home" });
    raw.timing = undefined;
    const r = importLesson(raw);
    expect(r.lesson.rules).toHaveLength(5);
    expect(r.lesson.scene.players).toHaveLength(5);
    expect(r.notes.some((n) => n.includes("teleport"))).toBe(true);
    expect(r.notes.some((n) => n.includes("Player 6"))).toBe(true);
  });
  it("almost empty JSON still opens", () => {
    const r = importLesson({ schemaVersion: 1, meta: { topic: "pressing", level: "defend" } });
    expect(r.lesson.meta.topic).toBe("pressing");
    expect(r.lesson.meta.level).toBe("defend");
    expect(r.notes.length).toBeGreaterThan(2);
  });
});

describe("timeline", () => {
  const roundTrip = (s: Script) => toScript(toBlocks(s));
  const finalOf = (l: Lesson, s: Script) => JSON.stringify(simulate(l, s, { start: initialState(l), frames: false }).final);

  it("every fixture script survives a round trip with the same end positions", () => {
    for (const f of readdirSync(`${root}fixtures`)) {
      const l = fixture(f.replace(".lesson.json", ""));
      expect(finalOf(l, roundTrip(l.intro))).toBe(finalOf(l, l.intro));
      const sol = l.outcomes.success;
      const start = freezeState(l);
      const a = simulate(l, sol, { start, frames: false }).final;
      const b = simulate(l, roundTrip(sol), { start, frames: false }).final;
      expect(JSON.stringify(b)).toBe(JSON.stringify(a));
    }
  });

  it("play_answer is a barrier: later steps start in the next phase", () => {
    const s: Script = { mode: "sequential", steps: [{ kind: "play_answer" }, { kind: "shoot", from: "h11", target: "goal", ms: 700, result: "goal" }] };
    const blocks = toBlocks(s);
    expect(blocks.map((b) => [b.lane, b.phase, b.start])).toEqual([
      ["_answer", 0, 0],
      ["h11", 1, 0],
    ]);
    expect(toScript(blocks)).toEqual(s);
    expect(totalMs(blocks, 2000)).toBe(2700);
  });

  it("overlapping blocks in one lane are pushed later", () => {
    const s = toScript([
      { id: "1", lane: "h8", phase: 0, start: 0, step: { kind: "move", who: "h8", to: { x: 50, y: 60 }, ms: 1000 } },
      { id: "2", lane: "h8", phase: 0, start: 500, step: { kind: "move", who: "h8", to: { x: 55, y: 60 }, ms: 500 } },
    ]);
    expect(toBlocks(s).map((b) => b.start)).toEqual([0, 1000]);
  });
});

describe("recorder", () => {
  it("a straight drag becomes a move; a curved drag becomes a run", () => {
    let t = 0;
    const rec = new Recorder(() => t);
    rec.start();
    rec.down("h8", { x: 50, y: 50 });
    for (let i = 1; i <= 30; i++) {
      t = i * 20;
      rec.move({ x: 50 + i * 0.3, y: 50 });
    }
    rec.up({ x: 59, y: 50 });
    t = 1000;
    rec.down("h9", { x: 40, y: 60 });
    for (let i = 1; i <= 40; i++) {
      t = 1000 + i * 20;
      const a = (i / 40) * Math.PI;
      rec.move({ x: 40 + 10 * Math.sin(a), y: 60 + 6 * (1 - Math.cos(a)) });
    }
    rec.up({ x: 40, y: 72 });
    const blocks = strokesToBlocks(rec.samples);
    expect(blocks.map((b) => b.step.kind)).toEqual(["move", "run_path"]);
    expect(blocks[0]!.start).toBe(0);
    expect(blocks[1]!.start).toBe(1000);
    const run = blocks[1]!.step;
    expect(run.kind === "run_path" && run.path[0]).toEqual({ x: 40, y: 60 });
  });
  it("ignores tiny accidental drags", () => {
    const rec = new Recorder(() => 0);
    rec.start();
    rec.down("h8", { x: 50, y: 50 });
    rec.up({ x: 50.2, y: 50 });
    expect(strokesToBlocks(rec.samples)).toEqual([]);
  });
});

describe("snapping", () => {
  it("snaps to the penalty spot within 1.5 m, and to lines", () => {
    expect(snapPoint({ x: 50.8, y: 89 }).label).toBe("Opponent penalty spot");
    const s = snapPoint({ x: 64.8, y: 40 });
    expect(s.at.x).toBe(64);
    expect(s.label).toContain("half-space");
    expect(snapPoint({ x: 64.8, y: 40 }, false).at).toEqual({ x: 64.8, y: 40 });
  });
});

describe("store and undo", () => {
  it("each edit is undoable; a drag is one undo step", async () => {
    const { createStudioStore } = await import("@pss/studio");
    const { movePlayer } = await import("@pss/studio");
    const s = createStudioStore(blankLesson("undo-test"));
    s.getState().apply((l) => movePlayer(l, "h8", { x: 61, y: 58 }));
    // A drag: one gesture, many live updates.
    s.getState().beginGesture();
    for (let i = 0; i < 20; i++) s.getState().apply((l) => movePlayer(l, "h8", { x: 62 + i * 0.2, y: 58 }), { live: true });
    expect(s.getState().past).toHaveLength(2);
    s.getState().undo();
    expect(s.getState().lesson.scene.players[1]!.at).toEqual({ x: 61, y: 58 });
    s.getState().undo();
    expect(s.getState().lesson.scene.players[1]!.at).toEqual({ x: 60, y: 58 });
    s.getState().redo();
    s.getState().redo();
    expect((s.getState().lesson.scene.players[1]!.at as { x: number }).x).toBeCloseTo(65.8, 6);
  });
  it("keeps at least 100 steps", async () => {
    const { createStudioStore, movePlayer, HISTORY_LIMIT } = await import("@pss/studio");
    expect(HISTORY_LIMIT).toBeGreaterThanOrEqual(100);
    const s = createStudioStore(blankLesson("undo-test"));
    for (let i = 0; i < 150; i++) s.getState().apply((l) => movePlayer(l, "h8", { x: 30 + i * 0.1, y: 50 }));
    expect(s.getState().past).toHaveLength(150);
  });
});

describe("touchable players", () => {
  it("unticking a player also removes their demonstrated move", async () => {
    const { toggleTouchable } = await import("@pss/studio");
    const l = toggleTouchable(blankLesson("tt"), "h8");
    expect(l.interaction.who).toEqual([]);
    expect(l.solution.moves?.h8).toBeUndefined();
  });
});

describe("run points are plain {x, y} (recorder bug fixed in M4.9)", () => {
  it("a recorded curved run does not carry the player's facing", async () => {
    const { Recorder, strokesToBlocks } = await import("@pss/studio");
    let t = 0;
    const rec = new Recorder(() => t);
    rec.start();
    rec.down("h8", { x: 50, y: 50, facing: 30 } as unknown as { x: number; y: number });
    for (let i = 1; i <= 30; i++) {
      t = i * 20;
      rec.move({ x: 50 + i * 0.4, y: 50 + Math.sin(i / 5) * 6 });
    }
    rec.up({ x: 62, y: 52 });
    const blocks = strokesToBlocks(rec.samples);
    const step = blocks[0]!.step as { kind: string; path?: Record<string, unknown>[] };
    expect(step.kind).toBe("run_path");
    for (const p of step.path!) expect(Object.keys(p).sort()).toEqual(["x", "y"]);
  });
  it("opening a lesson saved with the bug repairs it", async () => {
    const { blankLesson, cleanPoints } = await import("@pss/studio");
    const l = blankLesson("bug-test") as unknown as Record<string, unknown>;
    (l as { intro: unknown }).intro = { mode: "parallel", steps: [{ kind: "run_path", who: "h8", path: [{ x: 60, y: 58, facing: 180 }, { x: 62, y: 64 }], ms: 1000 }] };
    const { doc, fixed } = cleanPoints(l);
    expect(fixed).toBe(1);
    const run = (doc as { intro: { steps: { path: Record<string, unknown>[] }[] } }).intro.steps[0]!;
    expect(Object.keys(run.path[0]!).sort()).toEqual(["x", "y"]);
    expect((doc as { scene: { players: { facing: number }[] } }).scene.players[0]!.facing).toBeTypeOf("number");
  });
});
