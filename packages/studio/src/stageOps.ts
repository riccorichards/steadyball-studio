/**
 * Story lessons in the Studio (D18). The store keeps the whole lesson ("doc") and shows one
 * stage at a time as an ordinary single-stage lesson ("view"), so every editor works unchanged.
 * Edits to a view are written back into the doc here.
 */
import type { Lesson, Stage } from "@pss/schema";
import { MAX_STAGES } from "@pss/schema";
import { stageCount, stageLesson } from "@pss/sim";

const clone = <T>(v: T): T => structuredClone(v);
const defined = <T extends object>(o: T): T => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;

export { stageCount };

/** Stage k (0 = first) as a lesson; the last stage also carries the finale. */
export function stageView(doc: Lesson, k: number): Lesson {
  const n = stageCount(doc);
  const kk = Math.max(0, Math.min(n - 1, k));
  let v: Lesson;
  try {
    v = stageLesson(doc, kk);
  } catch {
    // The previous stage can't be played yet (e.g. a broken reference): start from the scene.
    const st = doc.stages![kk - 1]!;
    const { stages: _s, finale: _f, ...base } = doc;
    v = {
      ...base,
      id: `${doc.id}--${st.id}`.slice(0, 64),
      scene: { ...doc.scene, camera: st.camera, ...(st.overlays ? { overlays: st.overlays } : {}) },
      intro: st.intro,
      interaction: st.interaction,
      rules: st.rules,
      solution: st.solution,
      outcomes: st.outcomes,
      text: { ...st.text, lessonLine: doc.text.lessonLine },
      hints: st.hints,
      timing: st.timing,
      assist: st.assist,
      reaction: st.reaction,
    };
  }
  v = defined(v);
  if (kk === n - 1 && doc.finale) v = { ...v, finale: doc.finale };
  return v;
}

/** Write an edited view of stage k back into the doc. */
export function writeStage(doc: Lesson, k: number, view: Lesson): Lesson {
  const n = stageCount(doc);
  const last = k === n - 1;
  const finale = last ? view.finale : doc.finale;
  const withFinale = (l: Lesson): Lesson => {
    const { finale: _f, ...rest } = l;
    return finale ? { ...rest, finale } : rest;
  };
  if (k === 0) {
    const { stages: _s, ...rest } = view;
    return withFinale(doc.stages ? { ...rest, stages: doc.stages } : rest);
  }
  const old = doc.stages?.[k - 1];
  if (!old) return doc;
  // Positions in a later stage come from the stage before; other player details are shared.
  const mainById = new Map(doc.scene.players.map((p) => [p.id, p]));
  const players = view.scene.players.map((p) => {
    const m = mainById.get(p.id);
    return m ? { ...p, at: m.at, facing: m.facing } : p;
  });
  const stage: Stage = defined({
    id: old.id,
    camera: view.scene.camera,
    overlays: view.scene.overlays,
    intro: view.intro,
    interaction: view.interaction,
    rules: view.rules,
    solution: view.solution,
    outcomes: view.outcomes,
    text: (({ lessonLine: _l, ...t }) => t)(view.text),
    hints: view.hints,
    timing: view.timing,
    assist: view.assist,
    reaction: view.reaction,
  });
  const stages = doc.stages!.map((s, i) => (i === k - 1 ? stage : s));
  return withFinale({
    ...doc,
    meta: view.meta,
    rewards: view.rewards,
    text: { ...doc.text, lessonLine: view.text.lessonLine },
    scene: { ...doc.scene, players },
    stages,
  });
}

/** Apply an edit to stage k of the doc. */
export const editStage = (doc: Lesson, k: number, fn: (view: Lesson) => Lesson): Lesson => {
  const v = stageView(doc, k);
  const next = fn(v);
  return next === v ? doc : writeStage(doc, k, next);
};

const uniqueStageId = (doc: Lesson) => {
  const used = new Set((doc.stages ?? []).map((s) => s.id));
  for (let i = 2; ; i++) if (!used.has(`stage-${i}`)) return `stage-${i}`;
};

/** Add a stage after the last one. It starts with the last stage's camera and an empty task. */
export function addStage(doc: Lesson): Lesson {
  const n = stageCount(doc);
  if (n >= MAX_STAGES) return doc;
  const prev = stageView(doc, n - 1);
  const stage: Stage = {
    id: uniqueStageId(doc),
    camera: clone(prev.scene.camera),
    intro: { mode: "sequential", steps: [] },
    interaction: { type: "pass_sequence", who: doc.scene.players.filter((p) => p.team === "home").map((p) => p.id).slice(0, 3) },
    rules: [],
    solution: { tolerance: { radiusM: 1.5 } },
    outcomes: { success: { mode: "sequential", steps: [{ kind: "play_answer" }] }, fail: { default: { mode: "sequential", steps: [{ kind: "play_answer" }] } } },
    text: { banner: { ka: "", en: "" }, success: { ka: "", en: "" }, fail: {} },
  };
  return { ...doc, stages: [...(doc.stages ?? []), stage] };
}

/** Remove stage k (k ≥ 1; the first stage is the lesson itself). */
export function removeStage(doc: Lesson, k: number): Lesson {
  if (k < 1 || !doc.stages?.[k - 1]) return doc;
  const stages = doc.stages.filter((_, i) => i !== k - 1);
  const { stages: _s, ...rest } = doc;
  return stages.length ? { ...rest, stages } : rest;
}

/** Rename stage k (k ≥ 1). */
export function renameStage(doc: Lesson, k: number, id: string): Lesson {
  if (k < 1 || !doc.stages?.[k - 1]) return doc;
  return { ...doc, stages: doc.stages.map((s, i) => (i === k - 1 ? { ...s, id } : s)) };
}
