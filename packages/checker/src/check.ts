import {
  cameraPxPerM,
  dist,
  fromM,
  GeometryError,
  inShape,
  MIN_PLAYER_GAP_M,
  MIN_PX_PER_M_DRAG,
  MIN_PX_PER_M_TAP,
  nearestFreeSpot,
  onPitch,
  PLAY_AREA_SMALL,
  resolveLandmark,
  shapeBounds,
  toM,
  TOUCH_TARGET_PX,
  VALID_REGION_FLOOR_PX,
  X_TO_M,
  Y_TO_M,
  type P,
  type Rect,
} from "@pss/geometry";
import { formatPath, validateLesson, type Answer, type Lesson, type Localized, type Rule, type Script, type Step } from "@pss/schema";
import { graceFor, judge, prepare, runRules, solutionAnswer, startAnswer, type Verdict } from "@pss/rules";
import { allStages, applyAnswerToState, DRIBBLE_MAX_M, dribblePath, finaleStartState, freezeState, initialState, MAX_PASS_M, passRace, playOutcome, simulate, snapshot, type SimState } from "@pss/sim";
import { pathLengthM } from "@pss/geometry";
import { dragHeatmap, safestCell, withPlayerAt } from "./heatmap";
import type { CheckId, CheckIssue, Fix, Heatmap, Report } from "./report";

export interface CheckOpts {
  /** Compute valid-region heatmaps (default true). */
  heatmaps?: boolean;
}

export const BANNER_MAX = 60;
export const FAIL_TEXT_MAX = 90;
export const HALF_VALID_MAX = 0.25;
export const JITTER_M = 1.0;
export const JITTER_DEG = 10;

const round1 = (n: number) => Math.round(n * 10) / 10;
const fmtP = (p: P) => `(${round1(p.x)}, ${round1(p.y)})`;
const chars = (s: string) => [...s].length;

/** Generic player-count bands per level (warnings only; topic ladders refine this later). */
const LEVEL_PLAYERS: Record<Lesson["meta"]["level"], [number, number]> = {
  recognize: [2, 6],
  decide: [3, 8],
  execute: [4, 10],
  defend: [4, 10],
  "game-speed": [6, 14],
};

class Collector {
  errors: CheckIssue[] = [];
  warnings: CheckIssue[] = [];
  error(check: CheckId, path: (string | number)[], message: string, fix?: Fix) {
    this.errors.push({ check, severity: "error", path, message, ...(fix ? { fix } : {}) });
  }
  warn(check: CheckId, path: (string | number)[], message: string, fix?: Fix) {
    this.warnings.push({ check, severity: "warning", path, message, ...(fix ? { fix } : {}) });
  }
}

const describeFail = (v: Verdict) =>
  v.rules
    .filter((r) => !r.pass)
    .map((r) => `${r.failKey} (${r.type}, ${r.margin.toFixed(2)} ${r.unit})`)
    .join(", ");

/** Players a rule mentions by id. */
function ruleIds(r: Rule): string[] {
  const p = r.params as Record<string, unknown>;
  const ids: string[] = [];
  for (const k of ["who", "from", "to", "defender", "presser", "target", "a", "b", "line"]) {
    const v = p[k];
    if (typeof v === "string") ids.push(v);
    else if (Array.isArray(v)) ids.push(...v.filter((x): x is string => typeof x === "string"));
  }
  if (r.type === "sequence") ids.push(...(r.params.order ?? []), ...(r.params.anyOf ?? []).flat());
  if (r.type === "sees") ids.push(...r.params.targets.filter((t): t is string => typeof t === "string"));
  return ids;
}

function walkSteps(s: Script, path: (string | number)[], fn: (st: Step, path: (string | number)[]) => void) {
  s.steps.forEach((st, i) => {
    const p = [...path, "steps", i];
    fn(st, p);
    if (st.kind === "group") walkSteps(st.script, [...p, "script"], fn);
  });
}

function allScripts(l: Lesson): Array<[Script, (string | number)[]]> {
  const out: Array<[Script, (string | number)[]]> = [
    [l.intro, ["intro"]],
    [l.outcomes.success, ["outcomes", "success"]],
  ];
  const f = l.outcomes.fail;
  if ("steps" in f && Array.isArray((f as Script).steps)) out.push([f as Script, ["outcomes", "fail"]]);
  else for (const [k, s] of Object.entries(f as Record<string, Script>)) out.push([s, ["outcomes", "fail", k]]);
  return out;
}

const insideRect = (p: P, r: Rect) => p.x >= r.x0 - 1e-9 && p.x <= r.x1 + 1e-9 && p.y >= r.y0 - 1e-9 && p.y <= r.y1 + 1e-9;
const rectsOverlap = (a: Rect, b: Rect) => a.x0 <= b.x1 && b.x0 <= a.x1 && a.y0 <= b.y1 && b.y0 <= a.y1;

interface StageResult {
  c: Collector;
  heatmaps?: Record<string, Heatmap>;
  verdicts?: Report["verdicts"];
  pxPerM?: number;
  graceM?: number;
}

/** Fields of a stage view that live under stages[k] in the lesson. */
const STAGE_FIELDS = new Set(["intro", "interaction", "rules", "solution", "outcomes", "text", "hints", "timing"]);

function stagePath(path: (string | number)[], k: number): (string | number)[] {
  const base = ["stages", k - 1];
  if (STAGE_FIELDS.has(String(path[0]))) return [...base, ...path];
  if (path[0] === "scene" && (path[1] === "camera" || path[1] === "overlays")) return [...base, ...path.slice(1)];
  // Positions in a later stage come from the earlier stages and this stage's intro.
  if (path[0] === "scene") return [...base, "intro"];
  return path;
}

/** Run every headless check. Export is blocked while `errors` is non-empty. */
export function checkLesson(raw: unknown, opts: CheckOpts = {}): Report {
  const v = validateLesson(raw);
  if (!v.ok) {
    return { ok: false, errors: v.issues.map((i) => ({ check: "schema" as const, severity: "error" as const, path: i.path, message: i.message })), warnings: [] };
  }
  const lesson = v.value;
  let views: Lesson[];
  try {
    views = allStages(lesson);
  } catch (e) {
    return { ok: false, errors: [{ check: "geometry", severity: "error", path: ["stages"], message: (e as Error).message }], warnings: [] };
  }
  const errors: CheckIssue[] = [];
  const warnings: CheckIssue[] = [];
  const stages: NonNullable<Report["stages"]> = [];
  views.forEach((view, k) => {
    const r = checkStage(view, opts, k === 0);
    const label = (i: CheckIssue): CheckIssue => (k === 0 ? i : { ...i, path: stagePath(i.path, k), message: `Stage ${k + 1}: ${i.message}`, ...(i.fix?.patch ? { fix: { ...i.fix, patch: { ...i.fix.patch, path: stagePath(i.fix.patch.path, k) } } } : {}) });
    errors.push(...r.c.errors.map(label));
    warnings.push(...r.c.warnings.map(label));
    stages.push({ ...(r.heatmaps ? { heatmaps: r.heatmaps } : {}), ...(r.verdicts ? { verdicts: r.verdicts } : {}), ...(r.pxPerM ? { pxPerM: r.pxPerM } : {}), ...(r.graceM ? { graceM: r.graceM } : {}) });
  });
  if (lesson.finale) {
    try {
      const run = () => JSON.stringify(simulate(lesson, lesson.finale!, { start: finaleStartState(lesson), behaviours: true, frames: false }).final);
      if (run() !== run()) errors.push({ check: "determinism", severity: "error", path: ["finale"], message: "Two runs of the finale ended in different positions" });
    } catch (e) {
      errors.push({ check: "geometry", severity: "error", path: ["finale"], message: (e as Error).message });
    }
  }
  const first = stages[0] ?? {};
  return { ok: errors.length === 0, errors, warnings, ...first, stages };
}

/** All checks for one stage (a single-stage lesson view). */
function checkStage(lesson: Lesson, opts: CheckOpts, isMain: boolean): StageResult {
  const c = new Collector();

  let start: SimState;
  let freeze: SimState;
  try {
    start = initialState(lesson);
    freeze = freezeState(lesson);
  } catch (e) {
    if (e instanceof GeometryError) {
      c.error("geometry", [], e.message);
      return { c };
    }
    throw e;
  }

  const it = lesson.interaction;
  const focus = lesson.scene.camera.focus;
  const pxPerM = cameraPxPerM(focus);
  const graceM = graceFor(lesson, pxPerM);
  const sol = lesson.solution;
  const playerIndex = new Map(lesson.scene.players.map((p, i) => [p.id, i]));
  const pPath = (id: string) => ["scene", "players", playerIndex.get(id) ?? 0, "at"];

  // ── Off-pitch ──────────────────────────────────────────────
  for (const [label, st] of [["start", start], ["freeze", freeze]] as const) {
    for (const p of Object.values(st.players)) {
      if (!onPitch(p.at)) c.error("off-pitch", pPath(p.id), `${p.id} is off the pitch at the ${label} ${fmtP(p.at)}`);
    }
    if (!onPitch(st.ball.at)) c.error("off-pitch", ["scene", "ball"], `The ball is off the pitch at the ${label}`);
  }
  for (const [id, m] of Object.entries(sol.moves ?? {})) {
    if (m.at && !onPitch(m.at)) c.error("off-pitch", ["solution", "moves", id, "at"], `Solution for ${id} is off the pitch`);
    m.path?.forEach((q, k) => {
      if (!onPitch(q)) c.error("off-pitch", ["solution", "moves", id, "path", k], `Solution path point ${k} is off the pitch`);
    });
  }
  for (const [s, base] of allScripts(lesson)) {
    walkSteps(s, base, (st, path) => {
      if (st.kind === "move" && !("landmark" in st.to) && !onPitch(st.to)) c.error("off-pitch", [...path, "to"], `Move target off the pitch`);
      if (st.kind === "run_path") st.path.forEach((q, k) => !onPitch(q) && c.error("off-pitch", [...path, "path", k], "Run point off the pitch"));
      if (st.kind === "pass" && typeof st.to === "object" && !onPitch(st.to)) c.error("off-pitch", [...path, "to"], "Pass target off the pitch");
    });
  }
  it.options?.forEach((o, k) => !onPitch(o.at) && c.error("off-pitch", ["interaction", "options", k, "at"], `Option ${o.id} is off the pitch`));
  if (sol.passTo && !onPitch(sol.passTo)) c.error("off-pitch", ["solution", "passTo"], "The pass goes off the pitch");

  // ── Player overlap (start = freeze, and the stored solution) ─
  const overlapCheck = (st: SimState, where: string, pathFor: (id: string) => (string | number)[]) => {
    const ps = Object.values(st.players).sort((a, b) => a.id.localeCompare(b.id));
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const d = dist(ps[i]!.at, ps[j]!.at);
        if (d < MIN_PLAYER_GAP_M - 1e-9) {
          const mover = ps[j]!;
          const free = nearestFreeSpot(mover.at, ps.filter((q) => q.id !== mover.id).map((q) => q.at));
          c.error("player-overlap", pathFor(mover.id), `${ps[i]!.id} and ${mover.id} are ${d.toFixed(1)} m apart ${where} (min ${MIN_PLAYER_GAP_M} m)`, {
            message: `Move ${mover.id} to ${fmtP(free)}`,
            patch: { path: pathFor(mover.id), value: { x: round1(free.x), y: round1(free.y) } },
          });
        }
      }
    }
  };
  overlapCheck(freeze, "when the action freezes", pPath);
  const solAnswer = solutionAnswer(lesson);
  if (solAnswer.type === "drag") {
    overlapCheck(applyAnswerToState(freeze, solAnswer), "in the solution", (id) =>
      sol.moves?.[id] ? ["solution", "moves", id, "at"] : pPath(id),
    );
  }

  // ── Camera scale (D3) and crop ──────────────────────────────
  const needPx = it.type === "drag" || it.type === "path" || it.type === "pass_space" || it.type === "dribble" ? MIN_PX_PER_M_DRAG : MIN_PX_PER_M_TAP;
  if (pxPerM < needPx - 1e-9) {
    const wM = (focus.x1 - focus.x0) * X_TO_M;
    const hM = (focus.y1 - focus.y0) * Y_TO_M;
    c.error("camera-scale", ["scene", "camera", "focus"], `Camera shows ${round1(wM)} × ${round1(hM)} m: ${pxPerM.toFixed(1)} px/m on a 360 px phone; ${it.type} needs ≥ ${needPx} px/m`, {
      message: `Zoom in: at most ${round1(PLAY_AREA_SMALL.w / needPx)} m wide and ${round1(PLAY_AREA_SMALL.h / needPx)} m tall`,
    });
  }
  const relevant = new Set<string>([...it.who, ...(it.dribble?.to ?? []), ...lesson.rules.flatMap(ruleIds)]);
  if (freeze.ball.holder) relevant.add(freeze.ball.holder);
  for (const id of [...relevant].sort()) {
    const p = freeze.players[id];
    if (p && !insideRect(p.at, focus)) c.error("camera-crop", pPath(id), `${id} matters to the task but is outside the camera at ${fmtP(p.at)}`);
  }
  for (const [id, m] of Object.entries(sol.moves ?? {})) {
    if (m.at && !insideRect(m.at, focus)) c.error("camera-crop", ["solution", "moves", id, "at"], `The solution for ${id} is outside the camera`);
    if (m.path?.some((q) => !insideRect(q, focus))) c.error("camera-crop", ["solution", "moves", id, "path"], `Part of the solution run is outside the camera`);
  }
  if (sol.passTo && !insideRect(sol.passTo, focus)) c.error("camera-crop", ["solution", "passTo"], "Where the pass goes is outside the camera");
  if (sol.release && typeof sol.release !== "string" && !insideRect(sol.release, focus)) c.error("camera-crop", ["solution", "release"], "Where the release pass goes is outside the camera");
  lesson.rules.forEach((r, i) => {
    if (r.type !== "in_zone") return;
    const zone = typeof r.params.zone === "string" ? resolveLandmark(r.params.zone, snapshot(freeze)) : ({ kind: "rect", ...r.params.zone } as const);
    const b = shapeBounds(zone);
    if (!rectsOverlap(b, focus)) c.error("camera-crop", ["rules", i, "params", "zone"], "The target zone is outside the camera");
    else if (typeof r.params.zone !== "string" && !(insideRect({ x: b.x0, y: b.y0 }, focus) && insideRect({ x: b.x1, y: b.y1 }, focus))) {
      c.warn("camera-crop", ["rules", i, "params", "zone"], "The target zone is partly outside the camera");
    }
  });

  // ── Touch targets (headless spacing at 360 px) ──────────────
  const touchPts: Array<{ id: string; at: P; path: (string | number)[] }> =
    it.type === "choose"
      ? (it.options ?? []).map((o, k) => ({ id: o.id, at: o.at, path: ["interaction", "options", k, "at"] }))
      : it.type === "pass_space"
        ? []
        : it.type === "dribble"
          ? [...it.who, ...(it.dribble?.release === "player" ? (it.dribble.to ?? []) : [])].filter((id) => freeze.players[id]).map((id) => ({ id, at: freeze.players[id]!.at, path: pPath(id) }))
          : it.who.filter((id) => freeze.players[id]).map((id) => ({ id, at: freeze.players[id]!.at, path: pPath(id) }));
  for (let i = 0; i < touchPts.length; i++) {
    for (let j = i + 1; j < touchPts.length; j++) {
      const px = dist(touchPts[i]!.at, touchPts[j]!.at) * pxPerM;
      if (px < TOUCH_TARGET_PX) {
        c.error("touch-targets", touchPts[j]!.path, `${touchPts[i]!.id} and ${touchPts[j]!.id} are ${Math.round(px)} px apart on a 360 px phone (need ${TOUCH_TARGET_PX})`);
      }
    }
  }

  // ── Judging: start fails, solution passes, jitter ───────────
  const verdicts: Report["verdicts"] = {};
  const sa = startAnswer(lesson, freeze);
  if (sa) {
    const sv = judge(lesson, sa, freeze);
    verdicts.start = sv;
    if (sv.result !== "wrong") {
      c.error("start-must-fail", ["rules"], `Doing nothing already ${sv.result === "correct" ? "passes" : "counts as almost"}: the challenge has no task`);
    }
  }
  const solV = judge(lesson, solAnswer, freeze);
  verdicts.solution = solV;
  if (solV.result !== "correct") {
    c.error("solution-must-pass", ["solution"], `The stored solution is ${solV.result}: ${describeFail(solV) || "check the rules"}`);
  }
  if (solV.nudged.length) {
    c.error("solution-must-pass", ["solution"], `The solution needed an overlap nudge (${solV.nudged.map((n) => n.id).join(", ")})`);
  }

  if (solV.result === "correct") jitter(lesson, solAnswer, freeze, c);

  // ── Zones that look right but mostly aren't; valid-region size ──
  const heatmaps: Record<string, Heatmap> = {};
  if (it.type === "drag" && solV.result === "correct") {
    halfValidZones(lesson, freeze, c);
    if (opts.heatmaps !== false) {
      const floor = Math.max(1.5, VALID_REGION_FLOOR_PX / pxPerM);
      for (const id of Object.keys(sol.moves ?? {}).sort()) {
        const h = dragHeatmap(lesson, id, freeze);
        heatmaps[id] = h;
        if (h.correctRadiusM < floor - 1e-9) {
          const safe = safestCell(h);
          c.warn(
            "valid-region-size",
            ["solution", "moves", id, "at"],
            `The correct area around ${id} is only ${h.correctRadiusM.toFixed(1)} m across (radius); a child needs ≥ ${floor.toFixed(1)} m`,
            safe && safe.radiusM > h.correctRadiusM
              ? { message: `Move ${id}'s solution to ${fmtP(safe.at)} (radius ${safe.radiusM.toFixed(1)} m), or widen the zone`, patch: { path: ["solution", "moves", id, "at"], value: { x: round1(safe.at.x), y: round1(safe.at.y) } } }
              : { message: "Widen the zone or loosen the rules" },
          );
        }
      }
    }
  }

  // ── Texts ──────────────────────────────────────────────────
  const needKa = (t: Localized | undefined, path: (string | number)[], what: string) => {
    if (!t?.ka?.trim()) c.error("text-present", [...path, "ka"], `Georgian (ka) ${what} is missing`);
  };
  needKa(lesson.text.banner, ["text", "banner"], "banner");
  needKa(lesson.text.success, ["text", "success"], "success text");
  if (isMain) {
    needKa(lesson.text.lessonLine, ["text", "lessonLine"], "lesson line");
    needKa(lesson.meta.title, ["meta", "title"], "title");
  }
  for (const key of new Set(lesson.rules.map((r) => r.failKey))) needKa(lesson.text.fail[key], ["text", "fail", key], `fail text for "${key}"`);
  for (const [lang, s] of Object.entries(lesson.text.banner)) {
    if (chars(s) > BANNER_MAX) c.warn("text-length", ["text", "banner", lang], `Banner (${lang}) is ${chars(s)} characters; keep it ≤ ${BANNER_MAX}`);
  }
  for (const [key, t] of Object.entries(lesson.text.fail)) {
    for (const [lang, s] of Object.entries(t)) {
      if (chars(s) > FAIL_TEXT_MAX) c.warn("text-length", ["text", "fail", key, lang], `Fail text "${key}" (${lang}) is ${chars(s)} characters; keep it ≤ ${FAIL_TEXT_MAX}`);
    }
  }

  // ── Determinism ────────────────────────────────────────────
  determinism(lesson, solAnswer, sa, c);

  // ── Puzzle settings (D20) ──────────────────────────────────
  if (lesson.reaction && it.type !== "drag") c.warn("level-fit", ["reaction"], "A reaction only applies to drag tasks");
  if (it.type === "pass_space") {
    const race = passRace(lesson, freeze, sol.passTo ?? { x: 50, y: 50 });
    if (!race) c.error("geometry", ["scene", "ball"], "A pass into space needs a player with the ball when the action freezes");
    else {
      const maxLen = it.pass?.maxLengthM ?? MAX_PASS_M;
      const holder = freeze.players[race.from]!;
      if (sol.passTo && dist(holder.at, sol.passTo) > maxLen) c.error("solution-must-pass", ["solution", "passTo"], `The pass is ${dist(holder.at, sol.passTo).toFixed(0)} m; the longest allowed is ${maxLen} m`);
    }
  }
  if (it.type === "dribble") {
    const carrier = it.who[0] ?? "";
    const cp = freeze.players[carrier];
    if (freeze.ball.holder !== carrier) c.error("geometry", ["interaction", "who"], `A dribble needs ${carrier} to have the ball when the action freezes (it is with ${freeze.ball.holder ?? "nobody"})`);
    const raw = sol.moves?.[carrier]?.path;
    if (cp && raw?.length) {
      if (dist(raw[0]!, cp.at) > 1) c.error("solution-must-pass", ["solution", "moves", carrier, "path", 0], `The carry must start at ${carrier} (${fmtP(cp.at)} at the freeze)`);
      const max = it.dribble?.maxLengthM ?? DRIBBLE_MAX_M;
      const len = pathLengthM(dribblePath(lesson, freeze, raw));
      if (pathLengthM(raw) > max + 0.5) c.error("solution-must-pass", ["solution", "moves", carrier, "path"], `The carry is ${len.toFixed(0)} m; the longest allowed is ${max} m`);
    }
    const engagers = lesson.scene.players.filter((p) => p.team === "away" && p.behaviour && p.behaviour.kind !== "static" && "target" in p.behaviour && p.behaviour.target === carrier);
    if (!engagers.length) c.warn("level-fit", ["scene", "players"], "No opponent reacts to the dribble (give one an engage or press behaviour on the carrier)");
  }
  if ((lesson.assist ?? "full") === "none" && lesson.hints?.some((h) => h.ghost && h.afterWrong < 3)) {
    c.warn("level-fit", ["hints"], "A puzzle (assist none) shows the answer as a ghost very early");
  }

  // ── Level fit and authoring warnings ───────────────────────
  const [lo, hi] = LEVEL_PLAYERS[lesson.meta.level];
  const n = lesson.scene.players.length;
  // Puzzles (assist none) read the whole picture: a few more players are fine.
  const hiFor = (lesson.assist ?? "full") === "none" ? hi + 4 : hi;
  if (isMain && (n < lo || n > hiFor)) c.warn("level-fit", ["scene", "players"], `${n} players is outside the usual ${lo}–${hiFor} for ${lesson.meta.level}`);
  if (lesson.meta.ageBand === "9-10" && (it.type === "drag" || it.type === "path")) {
    c.warn("level-fit", ["interaction", "type"], `Ages 9–10 use tap interactions; ${it.type} may be too fiddly`);
  }
  const fg = sol.tolerance.facingDeg;
  if (fg !== undefined && fg < 15 && (lesson.meta.level === "recognize" || lesson.meta.level === "decide")) {
    c.warn("level-fit", ["solution", "tolerance", "facingDeg"], "Facing grace below 15° is for execute level and above");
  }
  const behaviourIds = new Set(lesson.scene.players.filter((p) => p.behaviour && p.behaviour.kind !== "static").map((p) => p.id));
  for (const [s, base] of allScripts(lesson)) {
    if (base[0] === "intro") continue;
    walkSteps(s, base, (st, path) => {
      // A rush is meant to override the behaviour (the defender steps in); moves and runs are not.
      const who = st.kind !== "rush" && "who" in st && typeof st.who === "string" ? st.who : undefined;
      if (who && behaviourIds.has(who)) c.warn("behaviour-overlap", path, `${who} has a behaviour and a step here; the step wins while it runs (D7)`);
    });
  }

  return { c, ...(Object.keys(heatmaps).length ? { heatmaps } : {}), verdicts, pxPerM, graceM };
}

/** The solution moved 1 m in each of 8 directions (and facing ±10°) must still be solved. */
function jitter(lesson: Lesson, sol: Answer, freeze: SimState, c: Collector) {
  const dirs = Array.from({ length: 8 }, (_, k) => (k * Math.PI) / 4);
  const shift = (p: P, a: number, m = JITTER_M): P => {
    const q = toM(p);
    return fromM({ mx: q.mx + m * Math.sin(a), my: q.my + m * Math.cos(a) });
  };
  const fails: string[] = [];
  const tryAnswer = (label: string, a: Answer) => {
    const v = judge(lesson, a, freeze);
    if (!v.solved) fails.push(`${label} → ${v.failKey}`);
  };
  if (sol.type === "drag") {
    for (const id of Object.keys(sol.moves).sort()) {
      const m = sol.moves[id]!;
      for (const a of dirs) tryAnswer(`${id} ${Math.round((a * 180) / Math.PI)}°`, withPlayerAt(lesson, id, shift(m.at, a)));
      if (m.facing !== undefined && lesson.interaction.allowRotate) {
        for (const d of [-JITTER_DEG, JITTER_DEG]) {
          tryAnswer(`${id} facing ${d > 0 ? "+" : ""}${d}°`, { type: "drag", moves: { ...sol.moves, [id]: { at: m.at, facing: m.facing + d } } });
        }
      }
    }
  } else if (sol.type === "path") {
    for (const a of dirs) tryAnswer(`run ${Math.round((a * 180) / Math.PI)}°`, { ...sol, path: sol.path.map((p) => shift(p, a)) });
  } else if (sol.type === "tap_target" && typeof sol.pick === "object") {
    for (const a of dirs) tryAnswer(`tap ${Math.round((a * 180) / Math.PI)}°`, { type: "tap_target", pick: shift(sol.pick, a) });
  } else if (sol.type === "dribble") {
    for (const a of dirs) tryAnswer(`carry ${Math.round((a * 180) / Math.PI)}°`, { ...sol, path: sol.path.map((p) => shift(p, a)) });
  } else if (sol.type === "pass_space") {
    for (const a of dirs) tryAnswer(`pass ${Math.round((a * 180) / Math.PI)}°`, { type: "pass_space", to: shift(sol.to, a) });
  }
  if (fails.length) {
    c.error("jitter", ["solution"], `Moving the answer by ${JITTER_M} m (or turning ${JITTER_DEG}°) fails: ${fails.slice(0, 4).join("; ")}${fails.length > 4 ? "…" : ""}`, {
      message: "Move the solution towards the middle of the green area, or raise the tolerance",
    });
  }
}

/** A target zone where other must rules fail in > 25 % of it looks right but mostly isn't. */
function halfValidZones(lesson: Lesson, freeze: SimState, c: Collector) {
  lesson.rules.forEach((r, i) => {
    if (r.type !== "in_zone" || (r.weight ?? "must") !== "must") return;
    const who = r.params.who;
    if (!lesson.solution.moves?.[who]?.at) return;
    const zone = typeof r.params.zone === "string" ? resolveLandmark(r.params.zone, snapshot(freeze)) : ({ kind: "rect", ...r.params.zone } as const);
    const b = shapeBounds(zone);
    const A = toM({ x: b.x0, y: b.y0 });
    const B = toM({ x: b.x1, y: b.y1 });
    let total = 0;
    let bad = 0;
    for (let my = A.my + 0.25; my <= B.my; my += 0.5) {
      for (let mx = A.mx + 0.25; mx <= B.mx; mx += 0.5) {
        const at = fromM({ mx, my });
        if (!inShape(at, zone) || !onPitch(at)) continue;
        total++;
        const prep = prepare(lesson, withPlayerAt(lesson, who, at), freeze);
        const others = runRules(prep.ctx).filter((x) => x.index !== i && x.weight === "must");
        if (others.some((x) => !x.pass)) bad++;
      }
      if (total > 4000) break;
    }
    if (total > 0 && bad / total > HALF_VALID_MAX) {
      c.error("half-valid-zone", ["rules", i, "params", "zone"], `${Math.round((100 * bad) / total)}% of this zone fails other rules (max ${HALF_VALID_MAX * 100}%): it looks right but mostly isn't`, {
        message: "Shrink the zone to where the other rules pass (see the heatmap)",
      });
    }
  });
}

/** Two runs of each script must end in identical positions. */
function determinism(lesson: Lesson, sol: Answer, start: Answer | null, c: Collector) {
  const run = () => {
    const out: string[] = [];
    const freeze = freezeState(lesson);
    out.push(JSON.stringify(freeze));
    out.push(JSON.stringify(playOutcome(lesson, sol, true, undefined, { frames: false }).final));
    const failAnswer = start ?? sol;
    for (const key of [...new Set(lesson.rules.map((r) => r.failKey))].sort()) {
      out.push(JSON.stringify(playOutcome(lesson, failAnswer, false, key, { frames: false }).final));
    }
    return out;
  };
  const a = run();
  const b = run();
  a.forEach((s, i) => {
    if (s !== b[i]) c.error("determinism", i === 0 ? ["intro"] : ["outcomes"], "Two runs of the same script ended in different positions");
  });
}

/** Human-readable one-liner per issue, for logs and CI. */
export function formatReport(r: Report): string {
  const line = (i: CheckIssue) => `${i.severity === "error" ? "✗" : "!"} [${i.check}] ${formatPath(i.path) || "(lesson)"}: ${i.message}${i.fix ? `  → ${i.fix.message}` : ""}`;
  return [...r.errors.map(line), ...r.warnings.map(line)].join("\n") || "✓ no issues";
}
