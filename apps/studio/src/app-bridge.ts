import type { AppAdapter, AppIssue, Lesson } from "@pss/schema";
import { blankLesson } from "@pss/studio";
import { ChallengeSchema, PITCH_INTERACTION_TYPES, migrateV1, suggestMistakeTag, type Concept } from "@steadyball/content";
import { validateChallengeWithEngine } from "@steadyball/evaluator";

/**
 * The app's puzzle files in the Studio (docs/decisions.md D24). `open` makes a lesson the editor
 * understands and keeps the file inside it; `toApp` writes back only what the coach changed. So
 * everything the Studio doesn't show (taxonomy, live hints, drawings, mistake tags…) stays as it was.
 */
type Json = Record<string, unknown>;

const EMPTY_SCRIPT = { mode: "sequential", steps: [] };

const DEPTH_LEVEL: Record<number, Lesson["meta"]["level"]> = { 1: "recognize", 2: "recognize", 3: "decide", 4: "execute" };

const isObj = (v: unknown): v is Json => typeof v === "object" && v !== null && !Array.isArray(v);
const obj = (v: unknown): Json => (isObj(v) ? v : {});
const list = (v: unknown): Json[] => (Array.isArray(v) ? (v as Json[]) : []);
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);

const isPitch = (file: Json): boolean => {
  const type = obj(file["interaction"])["type"];
  return type === "pass" || (PITCH_INTERACTION_TYPES as readonly unknown[]).includes(type);
};

/** The app's rule without what only the app knows, as a Studio rule. */
const viewRule = ({ mistakeTag: _m, severity, weight: _w, ...r }: Json): Json => ({ ...r, ...(severity === "soft" ? { weight: "soft" } : {}) });

/** Only areas named by a landmark exist in the Studio; the app's other drawings stay in the file. */
const isLandmarkZone = (o: Json): boolean => o["kind"] === "zone" && typeof o["landmark"] === "string";
const viewOverlay = (o: Json): Json => ({ landmark: o["landmark"], style: o["tone"] === "good" ? "hint" : "zone", ...(o["label"] ? { label: o["label"] } : {}) });
const appOverlay = (o: Json): Json => ({ kind: "zone", landmark: o["landmark"], tone: o["style"] === "hint" ? "good" : "neutral", ...(o["label"] ? { label: o["label"] } : {}) });

/** The app's file as a lesson (without `app`). */
function view(file: Json): Lesson {
  const blank = blankLesson(String(file["id"]));
  const meta = obj(file["meta"]);
  const scene = obj(file["scene"]);
  const text = obj(file["text"]);
  const status = meta["status"];
  const overlays = list(scene["overlays"]).filter(isLandmarkZone).map(viewOverlay);
  const lesson: Json = {
    ...blank,
    meta: {
      title: meta["title"],
      topic: meta["concept"],
      level: DEPTH_LEVEL[Number(meta["depth"])] ?? "execute",
      difficulty: Math.max(1, Math.round(Number(meta["difficulty"]) / 2)),
      ageBand: "11-13",
      status: status === "published" ? "approved" : status,
      source: meta["source"],
    },
    scene: {
      camera: scene["camera"],
      players: scene["players"],
      ball: scene["ball"],
      ...(overlays.length ? { overlays } : {}),
      ...(scene["vision"] ? { vision: scene["vision"] } : {}),
    },
    intro: file["intro"] ?? EMPTY_SCRIPT,
    outcomes: file["outcomes"] ?? { success: EMPTY_SCRIPT, fail: EMPTY_SCRIPT },
    text: {
      banner: text["banner"],
      ...(text["hint"] ? { hint: text["hint"] } : {}),
      fail: text["fail"] ?? {},
      ...(text["almost"] ? { almost: text["almost"] } : {}),
      success: text["success"],
      lessonLine: text["debrief"],
    },
    ...(file["timeLimitMs"] ? { timing: { timeLimitMs: file["timeLimitMs"] } } : {}),
  };
  if (isPitch(file)) {
    const it = obj(file["interaction"]);
    const type = it["type"] === "draw_run" ? "path" : it["type"] === "pass" ? "pass_space" : it["type"];
    lesson["interaction"] = { ...it, type };
    lesson["rules"] = list(file["rules"]).map(viewRule);
    lesson["solution"] = file["solution"] ?? list(file["solutions"])[0];
  } else {
    // A question format: a stand-in task, never shown and never written back.
    const who = list(scene["players"])[0]?.["id"];
    lesson["interaction"] = { type: "tap_target", who: [who] };
    lesson["rules"] = [{ type: "picks", failKey: "default", params: { correct: who } }];
    lesson["solution"] = { pick: who, tolerance: { radiusM: 1 } };
  }
  return lesson as unknown as Lesson;
}

/** Sets a value that was changed, or takes it away. */
function put(to: Json, key: string, value: unknown): void {
  if (value === undefined) delete to[key];
  else to[key] = value;
}

/** An emptied translation is left out: the app falls back to Georgian. */
const localized = (v: unknown): unknown => {
  if (!isObj(v)) return v;
  const kept = Object.fromEntries(Object.entries(v).filter(([lang, s]) => lang === "ka" || s !== ""));
  return Object.keys(kept).length === 1 && kept["ka"] === "" ? undefined : kept;
};

function writeBack(lesson: Lesson, file: Json): Json {
  const was = view(file);
  const out = structuredClone(file);
  if (lesson.id !== was.id) out["id"] = lesson.id;

  const meta = obj(out["meta"]);
  if (!same(lesson.meta.title, was.meta.title)) meta["title"] = localized(lesson.meta.title) ?? lesson.meta.title;
  if (lesson.meta.topic !== was.meta.topic) meta["concept"] = lesson.meta.topic;
  if (lesson.meta.difficulty !== was.meta.difficulty) meta["difficulty"] = lesson.meta.difficulty * 2;
  if (lesson.meta.status !== was.meta.status) meta["status"] = lesson.meta.status === "approved" ? "published" : lesson.meta.status;

  const scene = obj(out["scene"]);
  for (const k of ["camera", "players", "ball", "vision"] as const) if (!same(lesson.scene[k], was.scene[k])) put(scene, k, lesson.scene[k]);
  if (!same(lesson.scene.overlays, was.scene.overlays)) {
    const kept = list(scene["overlays"]).filter((o) => !isLandmarkZone(o));
    const all = [...kept, ...(lesson.scene.overlays ?? []).map((o) => appOverlay(o as Json))];
    put(scene, "overlays", all.length ? all : undefined);
  }

  if (!same(lesson.intro, was.intro)) put(out, "intro", lesson.intro.steps.length ? lesson.intro : undefined);
  if (!same(lesson.outcomes, was.outcomes)) out["outcomes"] = lesson.outcomes;
  if (!same(lesson.timing?.timeLimitMs, was.timing?.timeLimitMs)) put(out, "timeLimitMs", lesson.timing?.timeLimitMs);

  const text = obj(out["text"]);
  for (const [k, now, before] of [
    ["banner", lesson.text.banner, was.text.banner],
    ["hint", lesson.text.hint, was.text.hint],
    ["almost", lesson.text.almost, was.text.almost],
    ["success", lesson.text.success, was.text.success],
    ["debrief", lesson.text.lessonLine, was.text.lessonLine],
  ] as const) {
    if (!same(now, before)) put(text, k, localized(now));
  }
  if (!same(lesson.text.fail, was.text.fail)) {
    text["fail"] = Object.fromEntries(Object.entries(lesson.text.fail).flatMap(([k, v]) => (localized(v) ? [[k, localized(v)]] : [])));
  }

  if (isPitch(file)) {
    if (!same(lesson.interaction, was.interaction)) out["interaction"] = { ...lesson.interaction, type: lesson.interaction.type === "path" ? "draw_run" : lesson.interaction.type };
    if (!same(lesson.rules, was.rules)) out["rules"] = writeRules(lesson, was, list(file["rules"]));
    if (!same(lesson.solution, was.solution)) {
      if (file["solution"] || !file["solutions"]) out["solution"] = lesson.solution;
      else out["solutions"] = [lesson.solution, ...list(file["solutions"]).slice(1)];
    }
  }
  return out;
}

/** Each edited rule keeps the mistake tag and the points of the rule it came from. */
function writeRules(lesson: Lesson, was: Lesson, rules: Json[]): Json[] {
  const free = new Set(rules.keys());
  const take = (test: (i: number) => boolean): Json | undefined => {
    for (const i of free) {
      if (!test(i)) continue;
      free.delete(i);
      return rules[i];
    }
    return undefined;
  };
  // Untouched rules claim their own first, so an edited neighbour can't take their tag.
  const exact = lesson.rules.map((r) => take((i) => same(was.rules[i], r)));
  return lesson.rules.map((r, k) => {
    if (exact[k]) return exact[k];
    const from = take((i) => rules[i]!["failKey"] === r.failKey && rules[i]!["type"] === r.type) ?? take((i) => rules[i]!["type"] === r.type);
    const { weight, ...rule } = r;
    return {
      type: rule.type,
      failKey: rule.failKey,
      mistakeTag: from?.["mistakeTag"] ?? suggestMistakeTag(rule.type) ?? "wrong_zone",
      ...(weight === "soft" ? { severity: "soft" } : {}),
      ...(from?.["weight"] !== undefined ? { weight: from["weight"] } : {}),
      params: rule.params,
    };
  });
}

/** A lesson made in the Studio, as a puzzle for the test phone: the app's own upgrade plus stand-ins for what it lacks. */
function fromStudio(lesson: Lesson): Json {
  const { app: _a, ...v1 } = lesson;
  const { doc } = migrateV1(v1.meta.status === "archived" ? { ...v1, meta: { ...v1.meta, status: "draft" } } : v1, { concepts: [] });
  const meta = obj(doc["meta"]);
  doc["meta"] = {
    ...meta,
    depth: meta["depth"] ?? 3,
    positions: meta["positions"] ?? ["CM"],
    taxonomy: { moment: "in_possession", phase: "progression", principles: ["support"], zone: { third: "middle", lane: "centre" }, side: "centre" },
    description: "Made in the Studio.",
  };
  const filled = (v: unknown): unknown => {
    const t = localized(v);
    return isObj(t) && t["ka"] ? t : { ka: "…", ...(isObj(t) ? Object.fromEntries(Object.entries(t).filter(([, s]) => s !== "")) : {}) };
  };
  const text = obj(doc["text"]);
  doc["text"] = Object.fromEntries(Object.entries(text).map(([k, v]) => [k, k === "fail" ? Object.fromEntries(Object.entries(obj(v)).map(([f, t]) => [f, filled(t)])) : filled(v)]));
  obj(doc["meta"])["title"] = filled(meta["title"]);
  return doc;
}

const toLessonPath = (path: (string | number)[]): (string | number)[] => {
  if (path[0] === "text" && path[1] === "debrief") return ["text", "lessonLine", ...path.slice(2)];
  if (path[0] === "meta" && path[1] === "concept") return ["meta", "topic"];
  if (path[0] === "solutions") return ["solution"];
  return path;
};

export function appBridge(opts: { testUrl: string; concepts: readonly Pick<Concept, "slug" | "maxDepth">[] }): AppAdapter {
  const toApp = (lesson: Lesson): Json => {
    if (lesson.app) return writeBack(lesson, lesson.app);
    if (lesson.stages?.length || lesson.finale) throw new Error("the app plays one task at a time, and this lesson has more stages");
    const doc = fromStudio(lesson);
    const r = ChallengeSchema.safeParse(doc);
    if (!r.success) {
      const i = r.error.issues[0];
      throw new Error(i ? `${i.path.join(".")}: ${i.message}` : "it isn't complete");
    }
    return doc;
  };
  return {
    testUrl: opts.testUrl,
    matches: (raw) => isObj(raw) && raw["schemaVersion"] === 2 && isObj(raw["interaction"]) && isObj(raw["scene"]),
    open(raw) {
      const r = ChallengeSchema.safeParse(raw);
      if (!r.success) {
        const i = r.error.issues[0];
        throw new Error(i ? `${i.path.join(".") || "file"}: ${i.message}` : "not a puzzle file");
      }
      const file = raw as Json;
      return { ...view(file), app: file };
    },
    toApp,
    check(lesson): AppIssue[] {
      // The same checks as `pnpm validate --beta` in the app's repo: all languages, and the engine plays the solution.
      const r = validateChallengeWithEngine(toApp(lesson), { concepts: opts.concepts, requireAllLanguages: true });
      return r.issues.map((i) => ({ severity: i.severity, path: toLessonPath(i.path), message: i.message }));
    },
    hasPitchTask: (lesson) => !lesson.app || isPitch(lesson.app),
  };
}
