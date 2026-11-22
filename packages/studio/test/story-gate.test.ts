/**
 * M4.5 gate: the story lesson (two stages, director effects, hints, finale) is built in the
 * Studio with Studio actions only, stage by stage.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { checkLesson, formatReport } from "@pss/checker";
import { validateLesson, type Lesson, type Script } from "@pss/schema";
import { freezeState, initialState, simulate, stageLesson } from "@pss/sim";
import type { P } from "@pss/geometry";
import {
  addHint,
  addPlayer,
  addRule,
  addStage,
  blankLesson,
  createStudioStore,
  removePlayer,
  removeRule,
  renameStage,
  setBall,
  setCamera,
  setHintRect,
  setInteractionType,
  setMeta,
  setScript,
  setSolution,
  setSolutionMove,
  setText,
  setTolerance,
  toBlocks,
  toggleTouchable,
  toScript,
  updateHint,
  updatePlayer,
  updateRule,
  viewReport,
  type StudioStore,
  type TextField,
} from "@pss/studio";

const plan = (): Lesson => {
  const r = validateLesson(JSON.parse(readFileSync(`${process.cwd()}/fixtures/story-run-behind.lesson.json`, "utf8")));
  if (!r.ok) throw new Error("story");
  return r.value;
};

/** Everything after the scene, for the stage being edited: task, rules, solution, endings, texts, hints. */
function buildStage(s: StudioStore, target: Lesson) {
  const act = (fn: (l: Lesson) => Lesson) => s.getState().apply(fn);
  const L = () => s.getState().lesson;
  act((l) => setCamera(l, target.scene.camera.focus));
  act((l) => setScript(l, "intro", toScript(toBlocks(target.intro))));
  act((l) => setInteractionType(l, target.interaction.type));
  for (const id of L().interaction.who) if (!target.interaction.who.includes(id)) act((l) => toggleTouchable(l, id));
  for (const id of target.interaction.who) if (!L().interaction.who.includes(id)) act((l) => toggleTouchable(l, id));
  if (target.interaction.bounds) act((l) => ({ ...l, interaction: { ...l.interaction, bounds: target.interaction.bounds! } }));
  const before = L().rules.length;
  for (const r of target.rules) act((l) => addRule(l, r.type));
  for (let i = 0; i < before; i++) act((l) => removeRule(l, 0));
  target.rules.forEach((r, i) => {
    act((l) => updateRule(l, i, { params: r.params as Record<string, unknown> }));
    act((l) => updateRule(l, i, { failKey: r.failKey }));
  });
  const sol = target.solution;
  for (const [id, m] of Object.entries(sol.moves ?? {})) act((l) => setSolutionMove(l, id, { ...(m.at ? { at: m.at } : {}) }));
  if (sol.sequence) act((l) => setSolution(l, { sequence: sol.sequence! }));
  act((l) => setTolerance(l, sol.tolerance.radiusM, sol.tolerance.facingDeg));
  act((l) => setScript(l, "success", toScript(toBlocks(target.outcomes.success))));
  for (const [k, sc] of Object.entries(target.outcomes.fail as Record<string, Script>)) act((l) => setScript(l, k === "default" ? "fail" : `fail:${k}`, toScript(toBlocks(sc))));
  const t = target.text;
  const fields: Array<[TextField, Record<string, string> | undefined]> = [
    ["banner", t.banner],
    ["success", t.success],
    ...Object.entries(t.fail).map(([k, v]) => [`fail:${k}`, v] as [TextField, Record<string, string>]),
  ];
  for (const [field, value] of fields) for (const [lang, text] of Object.entries(value ?? {})) act((l) => setText(l, field, lang, text));
  // Hint ladder: add levels, fill each in; spotlight areas are drawn on the pitch.
  (target.hints ?? []).forEach((h, i) => {
    act(addHint);
    const { spotlight, ...rest } = h;
    act((l) => updateHint(l, i, rest));
    if (spotlight && "zone" in spotlight && typeof spotlight.zone !== "string") act((l) => setHintRect(l, i, "spotlight", spotlight.zone as never));
  });
}

function rebuild(target: Lesson): Lesson {
  const s = createStudioStore(blankLesson(target.id));
  const act = (fn: (l: Lesson) => Lesson) => s.getState().apply(fn);
  // ── Stage 1: scene, then the rest. ──
  for (const id of ["h6", "h8", "a8"]) act((l) => removePlayer(l, id));
  for (const p of target.scene.players) {
    act((l) => {
      const r = addPlayer(l, { team: p.team, at: p.at as P, number: p.number, ...(p.isGK ? { isGK: true } : {}), facing: p.facing });
      return updatePlayer(r.lesson, r.id, { ...(p.role ? { role: p.role } : {}), ...(p.highlight ? { highlight: true } : {}), ...(p.behaviour ? { behaviour: p.behaviour } : {}) });
    });
  }
  act((l) => setBall(l, { holder: (target.scene.ball as { holder: string }).holder }));
  buildStage(s, stageLesson(target, 0));
  act((l) => setText(l, "lessonLine", "ka", target.text.lessonLine.ka!));
  act((l) => setText(l, "lessonLine", "en", target.text.lessonLine.en!));
  for (const [lang, text] of Object.entries(target.meta.title)) act((l) => setText(l, "title", lang, text));
  act((l) => setMeta(l, { topic: target.meta.topic, level: target.meta.level, difficulty: target.meta.difficulty, ageBand: target.meta.ageBand, status: "review" }));
  act((l) => ({ ...l, rewards: target.rewards }));

  // ── Stage 2: "+", rename, then build it. ──
  s.getState().applyDoc(addStage);
  s.getState().applyDoc((l) => renameStage(l, 1, target.stages![0]!.id));
  s.getState().setStage(1);
  buildStage(s, stageLesson(target, 1));

  // ── Finale: on the last stage's endings. ──
  s.getState().setMode("endings");
  s.getState().setScriptKey("finale");
  act((l) => setScript(l, "finale", toScript(toBlocks(target.finale!))));
  return s.getState().doc;
}

describe("M4.5 gate: build the story lesson in the Studio", () => {
  it("rebuilds story-run-behind", () => {
    const target = plan();
    const built = rebuild(target);
    const r = checkLesson(built);
    if (!r.ok) throw new Error(formatReport(r));
    expect(r.stages).toHaveLength(2);
    expect(built.stages).toHaveLength(1);
    expect(built.hints).toHaveLength(3);
    expect(built.stages![0]!.hints).toHaveLength(1);
    // Same story: stage 2 freezes in the same place, and the finale scores.
    const a = freezeState(stageLesson(built, 1));
    const b = freezeState(stageLesson(target, 1));
    for (const id of Object.keys(b.players)) {
      expect(a.players[id]!.at.x).toBeCloseTo(b.players[id]!.at.x, 3);
      expect(a.players[id]!.at.y).toBeCloseTo(b.players[id]!.at.y, 3);
    }
    expect(JSON.stringify(built.finale)).toContain('"result":"goal"');
  });

  it("the timeline keeps director timing exactly", () => {
    const t = plan();
    for (const sc of [t.intro, t.outcomes.success, t.finale!, t.stages![0]!.intro]) {
      const view = sc === t.stages![0]!.intro ? stageLesson(t, 1) : t;
      const start = initialState(view);
      const x = simulate(view, sc, { start, behaviours: true, frames: false });
      const y = simulate(view, toScript(toBlocks(sc)), { start, behaviours: true, frames: false });
      expect(y.durationMs).toBeCloseTo(x.durationMs, 6);
      const timing = (r: typeof x) => r.cues.map((c) => `${c.step.kind}@${c.t.toFixed(3)}-${c.end.toFixed(3)}`).sort();
      expect(timing(y)).toEqual(timing(x));
      expect(y.final.players).toEqual(x.final.players);
    }
  });

  it("stage edits land in the right place, and undo works across stages", () => {
    const s = createStudioStore(plan());
    s.getState().setStage(1);
    expect(s.getState().lesson.interaction.type).toBe("pass_sequence");
    s.getState().apply((l) => setText(l, "banner", "en", "Find #9!"));
    expect(s.getState().doc.stages![0]!.text.banner.en).toBe("Find #9!");
    expect(s.getState().doc.text.banner.en).toBe("Get open so #4 can pass to you");
    // Positions in stage 2 come from stage 1: moving a player there changes nothing.
    const before = s.getState().doc.scene.players.find((p) => p.id === "h9")!.at;
    s.getState().apply((l) => updatePlayer(l, "h9", { at: { x: 10, y: 10 } }));
    expect(s.getState().doc.scene.players.find((p) => p.id === "h9")!.at).toEqual(before);
    // …but a shirt number is shared by all stages.
    s.getState().apply((l) => updatePlayer(l, "h9", { number: 19 }));
    expect(s.getState().doc.scene.players.find((p) => p.id === "h9")!.number).toBe(19);
    s.getState().undo();
    s.getState().undo();
    s.getState().undo();
    expect(s.getState().doc).toEqual(plan());
  });

  it("issues point into their stage", () => {
    const l = plan();
    l.stages![0]!.solution.sequence = ["h8", "h6"];
    const full = checkLesson(l);
    const v = viewReport(full, 1, 2);
    const e = v.errors.find((i) => i.check === "solution-must-pass") as (typeof v.errors)[number] & { stage: number };
    expect(e.stage).toBe(1);
    expect(e.path[0]).not.toBe("stages");
    expect(viewReport(full, 0, 2).verdicts?.solution?.result).toBe("correct");
    expect(v.verdicts?.solution?.result).toBe("wrong");
  });
});
