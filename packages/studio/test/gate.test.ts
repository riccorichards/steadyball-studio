/**
 * M4 gate: a coach can rebuild each reference lesson in the Studio alone.
 * Every step below is a Studio action (the same functions the buttons call),
 * starting from "New → Blank lesson". The fixture is only the coach's plan.
 */
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { checkLesson, formatReport } from "@pss/checker";
import { validateLesson, type Lesson, type Script } from "@pss/schema";
import { initialState } from "@pss/sim";
import type { P } from "@pss/geometry";
import {
  addHint,
  addPlayer,
  addRule,
  blankLesson,
  createStudioStore,
  Recorder,
  removePlayer,
  removeRule,
  setBall,
  setCamera,
  setDribble,
  setInteractionType,
  setMeta,
  setScript,
  setSolution,
  setSolutionMove,
  setText,
  setTolerance,
  strokesToBlocks,
  toBlocks,
  toggleTouchable,
  toScript,
  updateHint,
  updatePlayer,
  updateRule,
  type TextField,
} from "@pss/studio";

const plan = (name: string): Lesson => {
  const r = validateLesson(JSON.parse(readFileSync(`${process.cwd()}/fixtures/${name}.lesson.json`, "utf8")));
  if (!r.ok) throw new Error(name);
  return r.value;
};

/** Drag a player from a to b over `ms`, as the recorder samples it. */
function recordDrags(drags: Array<{ id: string; from: P; to: P; ms: number; at: number }>) {
  let t = 0;
  const rec = new Recorder(() => t);
  rec.start();
  for (const d of drags) {
    t = d.at;
    rec.down(d.id, d.from);
    const n = Math.max(2, Math.round(d.ms / 16));
    for (let i = 1; i <= n; i++) {
      t = d.at + (d.ms * i) / n;
      rec.move({ x: d.from.x + ((d.to.x - d.from.x) * i) / n, y: d.from.y + ((d.to.y - d.from.y) * i) / n });
    }
    rec.up(d.to);
  }
  return strokesToBlocks(rec.samples);
}

function rebuild(target: Lesson): Lesson {
  const s = createStudioStore(blankLesson(target.id));
  const act = (fn: (l: Lesson) => Lesson) => s.getState().apply(fn);
  const L = () => s.getState().lesson;

  // ── Scene: clear the starter players, then place everyone. ──
  for (const id of ["h6", "h8", "a8"]) act((l) => removePlayer(l, id));
  for (const p of target.scene.players) {
    act((l) => {
      const r = addPlayer(l, { team: p.team, at: p.at as P, number: p.number, ...(p.isGK ? { isGK: true } : {}), facing: p.facing });
      expect(r.id).toBe(p.id);
      return updatePlayer(r.lesson, r.id, { ...(p.role ? { role: p.role } : {}), ...(p.highlight ? { highlight: true } : {}), ...(p.behaviour ? { behaviour: p.behaviour } : {}) });
    });
  }
  if ("holder" in target.scene.ball) act((l) => setBall(l, { holder: (target.scene.ball as { holder: string }).holder }));
  act((l) => setCamera(l, target.scene.camera.focus));
  if (target.scene.overlays) act((l) => ({ ...l, scene: { ...l.scene, overlays: target.scene.overlays! } }));

  // ── Intro: record the movements by dragging. ──
  const start = initialState(L());
  const drags = toBlocks(target.intro).flatMap((b) => {
    const st = b.step;
    if (st.kind !== "move" || "landmark" in st.to) return [];
    return [{ id: st.who, from: start.players[st.who]!.at, to: st.to, ms: st.ms, at: b.start }];
  });
  // Moves are recorded by dragging; anything else (passes, runs) is built on the timeline.
  const onlyMoves = toBlocks(target.intro).every((b) => b.step.kind === "move");
  act((l) => setScript(l, "intro", onlyMoves ? toScript(recordDrags(drags)) : toScript(toBlocks(target.intro))));

  // ── Task: what the child does. ──
  act((l) => setInteractionType(l, target.interaction.type));
  for (const id of L().interaction.who) if (!target.interaction.who.includes(id)) act((l) => toggleTouchable(l, id));
  for (const id of target.interaction.who) if (!L().interaction.who.includes(id)) act((l) => toggleTouchable(l, id));
  act((l) => ({
    ...l,
    interaction: {
      ...l.interaction,
      ...(target.interaction.allowRotate ? { allowRotate: true } : {}),
      ...(target.interaction.bounds ? { bounds: target.interaction.bounds } : {}),
      ...(target.interaction.path ? { path: target.interaction.path } : {}),
      ...(target.interaction.options ? { options: target.interaction.options } : {}),
      ...(target.interaction.pass ? { pass: target.interaction.pass } : {}),
      ...(target.interaction.maxMoves ? { maxMoves: target.interaction.maxMoves } : {}),
    },
  }));
  // Dribble settings (Task → At the end of the carry, teammates, longest carry).
  if (target.interaction.dribble) act((l) => setDribble(l, target.interaction.dribble!));
  // Help level and reaction (Task → Help level).
  if (target.assist) act((l) => ({ ...l, assist: target.assist! }));
  if (target.reaction) act((l) => ({ ...l, reaction: target.reaction! }));

  // ── Rules: add from the toolbox, then fill in each form. ──
  for (const r of target.rules) act((l) => addRule(l, r.type));
  act((l) => removeRule(l, 0)); // the blank lesson's starter rule
  target.rules.forEach((r, i) => {
    act((l) => updateRule(l, i, { params: r.params as Record<string, unknown>, ...(r.weight ? { weight: r.weight } : {}) }));
    act((l) => updateRule(l, i, { failKey: r.failKey }));
  });

  // ── Demonstrate the solution. ──
  const sol = target.solution;
  for (const [id, m] of Object.entries(sol.moves ?? {})) act((l) => setSolutionMove(l, id, { ...(m.at ? { at: m.at } : {}), ...(m.facing !== undefined ? { facing: m.facing } : {}), ...(m.path ? { path: m.path } : {}) }));
  if (sol.sequence) act((l) => setSolution(l, { sequence: sol.sequence! }));
  if (sol.pick !== undefined) act((l) => setSolution(l, { pick: sol.pick! }));
  if (sol.passTo) act((l) => setSolution(l, { passTo: sol.passTo! }));
  if (sol.release !== undefined) act((l) => setSolution(l, { release: sol.release! }));
  act((l) => setTolerance(l, sol.tolerance.radiusM, sol.tolerance.facingDeg));

  // ── Endings: built on the timeline, block by block. ──
  act((l) => setScript(l, "success", toScript(toBlocks(target.outcomes.success))));
  const f = target.outcomes.fail;
  if ("steps" in f && Array.isArray((f as Script).steps)) act((l) => setScript(l, "fail", toScript(toBlocks(f as Script))));
  else for (const [k, sc] of Object.entries(f as Record<string, Script>)) act((l) => setScript(l, k === "default" ? "fail" : `fail:${k}`, toScript(toBlocks(sc))));

  // ── Texts and details. ──
  const t = target.text;
  const fields: Array<[TextField, Record<string, string> | undefined]> = [
    ["banner", t.banner],
    ["hint", t.hint],
    ["almost", t.almost],
    ["success", t.success],
    ["lessonLine", t.lessonLine],
    ["title", target.meta.title],
    ...Object.entries(t.fail).map(([k, v]) => [`fail:${k}`, v] as [TextField, Record<string, string>]),
  ];
  for (const [field, value] of fields) for (const [lang, text] of Object.entries(value ?? {})) act((l) => setText(l, field, lang, text));
  act((l) => setMeta(l, { topic: target.meta.topic, level: target.meta.level, difficulty: target.meta.difficulty, ageBand: target.meta.ageBand, status: "review" }));
  act((l) => ({ ...l, rewards: target.rewards }));
  (target.hints ?? []).forEach((h, i) => {
    act(addHint);
    act((l) => updateHint(l, i, h));
  });
  return L();
}

describe("M4 gate: rebuild each reference lesson in the Studio", () => {
  for (const name of ["half-turn", "passing-triangle", "cut-back", "curved-run", "third-man", "through-ball", "pull-the-cb", "two-v-one", "escape-the-press"]) {
    it(name, () => {
      const target = plan(name);
      const built = rebuild(target);
      const r = checkLesson(built);
      if (!r.ok) throw new Error(formatReport(r));
      expect(r.verdicts?.solution?.result).toBe("correct");
      expect(built.scene.players.map((p) => p.id).sort()).toEqual(target.scene.players.map((p) => p.id).sort());
    });
  }
});
