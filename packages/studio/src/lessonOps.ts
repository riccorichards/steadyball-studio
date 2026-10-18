/**
 * Pure editing operations. Each takes a lesson and returns a new one; the store wraps them
 * with undo. Keeping them pure makes every Studio action testable without a screen.
 */
import { clampToPitch, X_TO_M, Y_TO_M, type P, type Rect } from "@pss/geometry";
import {
  InteractionSchema,
  LessonMetaSchema,
  LessonSchema,
  LessonTextSchema,
  OutcomesSchema,
  PlayerSchema,
  RuleSchema,
  SceneSchema,
  ScriptSchema,
  SolutionSchema,
  migrate,
  type InteractionType,
  type Lesson,
  type Localized,
  type Player,
  type Rule,
  type Script,
  type Template,
} from "@pss/schema";
import { defaultRule } from "./ruleForms";

const clone = <T>(v: T): T => structuredClone(v);

/** A slug id that sorts by creation time. */
export function newLessonId(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `lesson-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}-${p(now.getHours())}${p(now.getMinutes())}${p(now.getSeconds())}`;
}

const EMPTY_SCRIPT: Script = { mode: "sequential", steps: [] };

/**
 * A new lesson: a passer, the child's player and one opponent, with one zone to reach.
 * Every text is empty, so the checker lists exactly what the coach still has to write.
 */
export function blankLesson(id = newLessonId()): Lesson {
  return {
    schemaVersion: 1,
    id,
    meta: {
      title: { ka: "", en: "" },
      topic: "new-topic",
      level: "decide",
      difficulty: 10,
      ageBand: "11-13",
      status: "draft",
      source: "coach",
    },
    scene: {
      camera: { focus: { x0: 25, x1: 80, y0: 30, y1: 80 } },
      players: [
        { id: "h6", team: "home", number: 6, at: { x: 50, y: 40 }, facing: 0 },
        { id: "h8", team: "home", number: 8, at: { x: 60, y: 58 }, facing: 180, highlight: true },
        { id: "a8", team: "away", number: 8, at: { x: 52, y: 55 }, facing: 180 },
      ],
      ball: { holder: "h6" },
    },
    intro: clone(EMPTY_SCRIPT),
    interaction: { type: "drag", who: ["h8"], allowRotate: false },
    rules: [{ type: "in_zone", failKey: "zone", params: { who: "h8", zone: { x0: 64, x1: 76, y0: 50, y1: 62 } } }],
    solution: { moves: { h8: { at: { x: 70, y: 56 } } }, tolerance: { radiusM: 1.5 } },
    outcomes: {
      success: { mode: "sequential", steps: [{ kind: "pass", from: "h6", to: "h8", ms: 800 }] },
      fail: { default: { mode: "sequential", steps: [{ kind: "rush", who: "a8", at: "h8", ms: 600 }] } },
    },
    text: { banner: { ka: "", en: "" }, fail: { zone: { ka: "", en: "" } }, success: { ka: "", en: "" }, lessonLine: { ka: "", en: "" } },
    rewards: { xp: 20 },
  };
}

// ── Players ──────────────────────────────────────────────────

export function nextPlayer(lesson: Lesson, team: "home" | "away", isGK = false, wanted?: number): { id: string; number: number } {
  const used = new Set(lesson.scene.players.filter((p) => p.team === team).map((p) => p.number));
  const ids = new Set(lesson.scene.players.map((p) => p.id));
  const prefer = [...(wanted ? [wanted] : []), ...(isGK ? [1] : [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 14, 15, 16, 17, 18, 19, 20])];
  let number = prefer.find((n) => !used.has(n)) ?? 1;
  while (used.has(number)) number++;
  let id = `${team === "home" ? "h" : "a"}${number}`;
  for (let k = 2; ids.has(id); k++) id = `${team === "home" ? "h" : "a"}${number}_${k}`;
  return { id, number };
}

export function addPlayer(lesson: Lesson, opts: { team: "home" | "away"; at: P; isGK?: boolean; facing?: number; number?: number }): { lesson: Lesson; id: string } {
  const { id, number } = nextPlayer(lesson, opts.team, opts.isGK, opts.number);
  const l = clone(lesson);
  const p: Player = {
    id,
    team: opts.team,
    number,
    at: clampToPitch(opts.at),
    facing: opts.facing ?? (opts.team === "home" ? 0 : 180),
    ...(opts.isGK ? { isGK: true, role: "GK" } : {}),
  };
  l.scene.players.push(p);
  return { lesson: l, id };
}

export function updatePlayer(lesson: Lesson, id: string, patch: Partial<Omit<Player, "id">>): Lesson {
  const l = clone(lesson);
  const i = l.scene.players.findIndex((p) => p.id === id);
  if (i < 0) return lesson;
  const next = { ...l.scene.players[i]!, ...patch } as Player;
  for (const k of Object.keys(next) as (keyof Player)[]) if (next[k] === undefined) delete next[k];
  if (next.highlight) l.scene.players.forEach((p) => p.id !== id && delete p.highlight);
  l.scene.players[i] = next;
  return l;
}

export const movePlayer = (lesson: Lesson, id: string, at: P) => updatePlayer(lesson, id, { at: clampToPitch(at) });

/**
 * Remove a player and every place that can only point at them (touchable list,
 * solution, ball). Rules that mention them stay, so the checker can show the coach.
 */
export function removePlayer(lesson: Lesson, id: string): Lesson {
  const l = clone(lesson);
  l.scene.players = l.scene.players.filter((p) => p.id !== id);
  l.interaction.who = l.interaction.who.filter((w) => w !== id);
  if (l.solution.moves) delete l.solution.moves[id];
  if (l.solution.sequence) l.solution.sequence = l.solution.sequence.filter((s) => s !== id);
  if ("holder" in l.scene.ball && l.scene.ball.holder === id) {
    const other = l.scene.players.find((p) => p.team === "home") ?? l.scene.players[0];
    l.scene.ball = other ? { holder: other.id } : { at: { x: 50, y: 50 } };
  }
  return l;
}

export function setBall(lesson: Lesson, ball: { holder: string } | { at: P }): Lesson {
  const l = clone(lesson);
  l.scene.ball = ball;
  return l;
}

export function setCamera(lesson: Lesson, focus: Rect): Lesson {
  const l = clone(lesson);
  const r = { x0: Math.min(focus.x0, focus.x1), x1: Math.max(focus.x0, focus.x1), y0: Math.min(focus.y0, focus.y1), y1: Math.max(focus.y0, focus.y1) };
  l.scene.camera.focus = { x0: Math.max(0, r.x0), x1: Math.min(100, r.x1), y0: Math.max(0, r.y0), y1: Math.min(100, r.y1) };
  return l;
}

/** Fit the camera around points with a margin in metres. */
export function cameraAround(points: readonly P[], marginM = 6): Rect {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const mx = marginM / X_TO_M;
  const my = marginM / Y_TO_M;
  return {
    x0: Math.max(0, Math.min(...xs) - mx),
    x1: Math.min(100, Math.max(...xs) + mx),
    y0: Math.max(0, Math.min(...ys) - my),
    y1: Math.min(100, Math.max(...ys) + my),
  };
}

// ── Interaction and solution ─────────────────────────────────

/** Switch what the child does; the solution is reshaped to fit (the coach demonstrates it again). */
export function setInteractionType(lesson: Lesson, type: InteractionType): Lesson {
  const l = clone(lesson);
  const holder = "holder" in l.scene.ball ? l.scene.ball.holder : undefined;
  const child = l.scene.players.find((p) => p.highlight)?.id ?? l.interaction.who[0] ?? l.scene.players.find((p) => p.team === "home")?.id;
  const it = l.interaction;
  it.type = type;
  delete it.options;
  delete it.path;
  delete it.tapRadiusM;
  const tol = l.solution.tolerance;
  switch (type) {
    case "drag":
      it.who = child ? [child] : [];
      l.solution = { moves: child ? { [child]: { at: l.scene.players.find((p) => p.id === child)!.at as P } } : {}, tolerance: tol };
      break;
    case "path": {
      it.who = child ? [child] : [];
      it.path = { maxLengthM: 35, runSpeedMps: 7, passAfterM: 12 };
      const at = l.scene.players.find((p) => p.id === child)?.at as P | undefined;
      l.solution = { moves: child && at ? { [child]: { path: [at, { x: at.x, y: Math.min(100, at.y + 10) }] } } : {}, tolerance: tol };
      break;
    }
    case "pass_sequence":
      it.who = l.scene.players.filter((p) => p.team === "home").map((p) => p.id);
      l.solution = { sequence: holder && child && holder !== child ? [holder, child] : it.who.slice(0, 2), tolerance: tol };
      break;
    case "choose":
      it.who = [];
      it.options = [
        { id: "a", at: { x: 40, y: 60 } },
        { id: "b", at: { x: 60, y: 60 } },
      ];
      l.solution = { pick: "a", tolerance: tol };
      break;
    case "tap_target":
      it.who = [];
      l.solution = { pick: child ?? l.scene.players[0]!.id, tolerance: tol };
      break;
  }
  return l;
}

export function toggleTouchable(lesson: Lesson, id: string): Lesson {
  const l = clone(lesson);
  const who = l.interaction.who;
  if (who.includes(id)) {
    l.interaction.who = who.filter((w) => w !== id);
    // A player the child can't move can't be part of the answer either.
    if (l.solution.moves?.[id]) delete l.solution.moves[id];
  } else l.interaction.who = [...who, id];
  return l;
}

export function setSolutionMove(lesson: Lesson, id: string, move: { at?: P; facing?: number; path?: P[] }): Lesson {
  const l = clone(lesson);
  l.solution.moves = { ...(l.solution.moves ?? {}), [id]: { ...(l.solution.moves?.[id] ?? {}), ...move } };
  return l;
}

export function setSolution(lesson: Lesson, patch: Partial<Lesson["solution"]>): Lesson {
  const l = clone(lesson);
  l.solution = { ...l.solution, ...patch };
  return l;
}

export function setTolerance(lesson: Lesson, radiusM: number, facingDeg?: number): Lesson {
  const l = clone(lesson);
  l.solution.tolerance = { radiusM: Math.min(3, Math.max(1, radiusM)), ...(facingDeg === undefined ? {} : { facingDeg }) };
  return l;
}

// ── Rules ────────────────────────────────────────────────────

const emptyText = (): Localized => ({ ka: "", en: "" });

export function addRule(lesson: Lesson, type: Rule["type"]): Lesson {
  const l = clone(lesson);
  const rule = defaultRule(type, l);
  l.rules.push(rule);
  if (!l.text.fail[rule.failKey]) l.text.fail[rule.failKey] = emptyText();
  return l;
}

export function updateRule(lesson: Lesson, index: number, patch: { params?: Record<string, unknown>; failKey?: string; weight?: "must" | "soft" }): Lesson {
  const l = clone(lesson);
  const r = l.rules[index];
  if (!r) return lesson;
  const next = { ...r, ...(patch.weight ? { weight: patch.weight } : {}), params: { ...r.params, ...(patch.params ?? {}) } } as Rule;
  for (const [k, v] of Object.entries(next.params)) if (v === undefined) delete (next.params as Record<string, unknown>)[k];
  if (patch.failKey && patch.failKey !== r.failKey) {
    const old = r.failKey;
    next.failKey = patch.failKey;
    const stillUsed = l.rules.some((x, i) => i !== index && x.failKey === old);
    if (!l.text.fail[patch.failKey]) l.text.fail[patch.failKey] = l.text.fail[old] ?? emptyText();
    if (!stillUsed) delete l.text.fail[old];
    const f = l.outcomes.fail as Record<string, Script>;
    if (!("steps" in f) && f[old] && !stillUsed) {
      f[patch.failKey] = f[old]!;
      delete f[old];
    }
  }
  l.rules[index] = next;
  return l;
}

export function removeRule(lesson: Lesson, index: number): Lesson {
  if (lesson.rules.length <= 1) return lesson; // a challenge needs at least one rule
  const l = clone(lesson);
  const [gone] = l.rules.splice(index, 1);
  if (gone && !l.rules.some((r) => r.failKey === gone.failKey)) {
    delete l.text.fail[gone.failKey];
    const f = l.outcomes.fail as Record<string, Script>;
    if (!("steps" in f)) delete f[gone.failKey];
  }
  return l;
}

export function moveRule(lesson: Lesson, index: number, dir: -1 | 1): Lesson {
  const j = index + dir;
  if (j < 0 || j >= lesson.rules.length) return lesson;
  const l = clone(lesson);
  [l.rules[index], l.rules[j]] = [l.rules[j]!, l.rules[index]!];
  return l;
}

// ── Scripts and text ─────────────────────────────────────────

/** "intro", "success", "fail" (one ending for every failure) or "fail:<key>". */
export type ScriptKey = "intro" | "success" | "fail" | `fail:${string}`;

export function getScript(lesson: Lesson, key: ScriptKey): Script {
  if (key === "intro") return lesson.intro;
  if (key === "success") return lesson.outcomes.success;
  const f = lesson.outcomes.fail;
  const single = "steps" in f && Array.isArray((f as Script).steps);
  if (key === "fail") return single ? (f as Script) : ((f as Record<string, Script>).default ?? EMPTY_SCRIPT);
  const k = key.slice(5);
  return single ? (f as Script) : ((f as Record<string, Script>)[k] ?? (f as Record<string, Script>).default ?? EMPTY_SCRIPT);
}

export function setScript(lesson: Lesson, key: ScriptKey, script: Script): Lesson {
  const l = clone(lesson);
  if (key === "intro") l.intro = script;
  else if (key === "success") l.outcomes.success = script;
  else {
    const f = l.outcomes.fail;
    const rec: Record<string, Script> = "steps" in f && Array.isArray((f as Script).steps) ? { default: f as Script } : { ...(f as Record<string, Script>) };
    rec[key === "fail" ? "default" : key.slice(5)] = script;
    l.outcomes.fail = rec;
  }
  return l;
}

export type TextField = "banner" | "hint" | "almost" | "success" | "lessonLine" | `fail:${string}` | "title";

export function setText(lesson: Lesson, field: TextField, lang: string, value: string): Lesson {
  const l = clone(lesson);
  if (field === "title") l.meta.title = { ...l.meta.title, [lang]: value };
  else if (field.startsWith("fail:")) {
    const k = field.slice(5);
    l.text.fail[k] = { ...(l.text.fail[k] ?? {}), [lang]: value };
  } else {
    const f = field as "banner" | "hint" | "almost" | "success" | "lessonLine";
    l.text[f] = { ...(l.text[f] ?? {}), [lang]: value };
  }
  return l;
}

export function setMeta(lesson: Lesson, patch: Partial<Lesson["meta"]>): Lesson {
  const l = clone(lesson);
  l.meta = { ...l.meta, ...patch };
  return l;
}

// ── Generic patch (checker fixes) ────────────────────────────

/** Set a value at a JSON path, immutably. Used to apply the checker's suggested fixes. */
export function patchAt<T>(doc: T, path: readonly (string | number)[], value: unknown): T {
  if (path.length === 0) return value as T;
  const [head, ...rest] = path;
  const src = (doc ?? (typeof head === "number" ? [] : {})) as Record<string | number, unknown>;
  const copy = (Array.isArray(src) ? [...src] : { ...src }) as Record<string | number, unknown>;
  copy[head!] = patchAt(src[head!], rest, value);
  return copy as T;
}

// ── Templates ────────────────────────────────────────────────

/** Start a lesson from a template: its scene, task and rules, with empty texts where it has none. */
export function lessonFromTemplate(t: Template, id = newLessonId()): Lesson {
  const base = blankLesson(id);
  const l: Lesson = {
    ...base,
    meta: { ...base.meta, title: clone(t.name), topic: t.topic ?? base.meta.topic, level: t.level ?? base.meta.level, ageBand: t.ageBand ?? base.meta.ageBand, template: t.id },
    scene: clone(t.scene),
    interaction: clone(t.interaction),
    rules: clone(t.rules),
    solution: clone(t.solution ?? base.solution),
    outcomes: { success: { mode: "sequential", steps: [] }, fail: { default: { mode: "sequential", steps: [] } } },
    text: {
      banner: clone(t.text?.banner ?? emptyText()),
      fail: Object.fromEntries(t.rules.map((r) => [r.failKey, clone(t.text?.fail?.[r.failKey] ?? emptyText())])),
      success: clone(t.text?.success ?? emptyText()),
      lessonLine: clone(t.text?.lessonLine ?? emptyText()),
      ...(t.text?.hint ? { hint: clone(t.text.hint) } : {}),
      ...(t.text?.almost ? { almost: clone(t.text.almost) } : {}),
    },
  };
  const holder = "holder" in l.scene.ball ? l.scene.ball.holder : undefined;
  const receiver = l.interaction.who[0];
  if (holder && receiver && holder !== receiver) l.outcomes.success.steps.push({ kind: "pass", from: holder, to: receiver, ms: 800 });
  return l;
}

/** Save the current lesson's setup as a reusable template. */
export function templateFromLesson(l: Lesson, id: string, name: Localized): Template {
  const slots: Template["slots"] = {};
  const child = l.scene.players.find((p) => p.highlight)?.id ?? l.interaction.who[0];
  if (child) slots.child = { player: child };
  const holder = "holder" in l.scene.ball ? l.scene.ball.holder : undefined;
  if (holder && holder !== child) slots.passer = { player: holder };
  return {
    schemaVersion: 1,
    kind: "template",
    id,
    name,
    topic: l.meta.topic,
    level: l.meta.level,
    ageBand: l.meta.ageBand,
    slots,
    scene: clone(l.scene),
    interaction: clone(l.interaction),
    rules: clone(l.rules),
    solution: clone(l.solution),
    text: { banner: clone(l.text.banner), fail: clone(l.text.fail) },
  };
}

// ── Lenient import (AI or hand-written JSON) ─────────────────

export interface ImportResult {
  lesson: Lesson;
  /** Plain-language notes about what was fixed or dropped. */
  notes: string[];
}

/**
 * Load any lesson-shaped JSON. Valid parts are kept; invalid parts are replaced with
 * defaults or dropped, and each change is reported, so an imperfect AI lesson can still
 * be opened and fixed in the editor instead of being rejected.
 */
export function importLesson(raw: unknown): ImportResult {
  const notes: string[] = [];
  const m = migrate(raw);
  if (!m.ok) throw new Error(m.message);
  const doc = (typeof m.doc === "object" && m.doc !== null ? m.doc : {}) as Record<string, unknown>;
  const full = LessonSchema.safeParse(doc);
  if (full.success) return { lesson: full.data, notes };

  const base = blankLesson(typeof doc.id === "string" && /^[a-z0-9][a-z0-9-]{1,63}$/.test(doc.id) ? doc.id : newLessonId());
  if (doc.id !== undefined && doc.id !== base.id) notes.push(`The id was not a valid slug; using "${base.id}"`);

  const part = <T>(name: string, schema: { safeParse(v: unknown): { success: true; data: T } | { success: false } }, value: unknown, fallback: T): T => {
    if (value === undefined) {
      notes.push(`No ${name}; started from the default`);
      return fallback;
    }
    const r = schema.safeParse(value);
    if (r.success) return r.data;
    notes.push(`The ${name} had problems; replaced with the default`);
    return fallback;
  };

  const meta = (() => {
    const r = LessonMetaSchema.safeParse(doc.meta);
    if (r.success) return r.data;
    const m0 = (doc.meta ?? {}) as Record<string, unknown>;
    const merged = { ...base.meta } as Record<string, unknown>;
    for (const k of Object.keys(base.meta)) {
      const field = (LessonMetaSchema.shape as Record<string, { safeParse(v: unknown): { success: boolean } }>)[k];
      if (m0[k] !== undefined && field?.safeParse(m0[k]).success) merged[k] = m0[k];
    }
    notes.push("Some lesson details were invalid and were reset");
    return merged as Lesson["meta"];
  })();

  // Scene: keep every valid player; drop the rest.
  let scene = base.scene;
  const sc = SceneSchema.safeParse(doc.scene);
  if (sc.success) scene = sc.data;
  else if (doc.scene && typeof doc.scene === "object") {
    const s = doc.scene as Record<string, unknown>;
    const players = (Array.isArray(s.players) ? s.players : []).flatMap((p, i) => {
      const r = PlayerSchema.safeParse(p);
      if (!r.success) notes.push(`Player ${i + 1} was invalid and was dropped`);
      return r.success ? [r.data] : [];
    });
    const rebuilt = { camera: s.camera ?? base.scene.camera, players: players.length ? players : base.scene.players, ball: s.ball ?? { holder: (players[0] ?? base.scene.players[0]!).id } };
    const r2 = SceneSchema.safeParse(rebuilt);
    scene = r2.success ? r2.data : base.scene;
    if (!r2.success) notes.push("The scene could not be repaired; started from the default scene");
  } else notes.push("No scene; started from the default scene");

  const rules = (Array.isArray(doc.rules) ? doc.rules : []).flatMap((r, i) => {
    const p = RuleSchema.safeParse(r);
    if (!p.success) {
      const t = (r as { type?: unknown })?.type;
      notes.push(`Rule ${i + 1}${typeof t === "string" ? ` ("${t}")` : ""} was invalid and was dropped`);
    }
    return p.success ? [p.data] : [];
  });
  const interaction = part("task settings", InteractionSchema, doc.interaction, base.interaction);
  const outcomes = part("endings", OutcomesSchema, doc.outcomes, base.outcomes);
  const lesson: Lesson = {
    schemaVersion: 1,
    id: base.id,
    meta,
    scene,
    intro: part("intro", ScriptSchema, doc.intro, base.intro),
    interaction,
    rules: rules.length ? rules : base.rules,
    solution: part("solution", SolutionSchema, doc.solution, base.solution),
    outcomes,
    text: part("texts", LessonTextSchema, doc.text, base.text),
    rewards: (() => {
      const r = (doc.rewards ?? {}) as { xp?: unknown };
      return typeof r.xp === "number" && r.xp >= 0 ? { xp: Math.round(r.xp) } : base.rewards;
    })(),
  };
  if (!rules.length) notes.push("No valid rules; added a default zone rule");
  const final = LessonSchema.safeParse(lesson);
  if (!final.success) throw new Error("This file could not be turned into a lesson");
  return { lesson: final.data, notes };
}
