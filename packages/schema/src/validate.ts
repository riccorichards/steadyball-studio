import { isKnownLandmark, STATIC_LANDMARKS } from "@pss/geometry";
import type { z } from "zod";
import type { LandmarkRef, PointOrRef, Zone } from "./common";
import { LessonSchema, type Hint, type Interaction, type Lesson, type Scene, type Solution } from "./lesson";
import { migrate } from "./migrate";
import type { Rule } from "./rules";
import type { Script, Step } from "./script";
import { ScenarioSpecSchema, type ScenarioSpec } from "./spec";
import { TemplateSchema, type Template } from "./template";

export type IssueCode = "schema" | "version" | "reference" | "landmark" | "shape" | "policy";

export interface Issue {
  code: IssueCode;
  /** Path into the JSON, e.g. ["rules", 2, "params", "who"]. */
  path: (string | number)[];
  message: string;
}

export type ValidationResult<T> = { ok: true; value: T; issues: [] } | { ok: false; value?: undefined; issues: Issue[] };

export const formatPath = (path: readonly (string | number)[]): string =>
  path.reduce<string>((s, k) => (typeof k === "number" ? `${s}[${k}]` : s ? `${s}.${k}` : k), "");

const zodIssues = (e: z.ZodError): Issue[] =>
  e.issues.map((i) => ({ code: "schema", path: i.path.filter((k): k is string | number => typeof k !== "symbol"), message: i.message }));

const isP = (v: unknown): v is { x: number; y: number } =>
  typeof v === "object" && v !== null && "x" in v && "y" in v;

/** Cross-reference checks shared by lessons and templates. */
class RefChecker {
  readonly issues: Issue[] = [];
  readonly ids: Map<string, Scene["players"][number]>;
  readonly failKeys: Set<string>;

  constructor(
    private readonly scene: Scene,
    private readonly interaction: Interaction,
    private readonly rules: readonly Rule[],
    /** Path prefix for a later stage, e.g. ["stages", 0]. */
    private readonly prefix: (string | number)[] = [],
  ) {
    this.ids = new Map();
    scene.players.forEach((p, i) => {
      if (this.ids.has(p.id)) this.add("reference", ["scene", "players", i, "id"], `Duplicate player id "${p.id}"`);
      this.ids.set(p.id, p);
    });
    this.failKeys = new Set(rules.map((r) => r.failKey));
  }

  add(code: IssueCode, path: (string | number)[], message: string) {
    const full = path[0] === "scene" && this.prefix.length ? path : [...this.prefix, ...path];
    this.issues.push({ code, path: full, message });
  }

  player(id: string, path: (string | number)[]) {
    if (!this.ids.has(id)) this.add("reference", path, `Unknown player "${id}"`);
  }

  landmark(id: string, path: (string | number)[]) {
    if (!isKnownLandmark(id)) {
      this.add("landmark", path, `Unknown landmark "${id}"`);
      return;
    }
    const call = /^\w+\((.*)\)$/.exec(id.replace(/\s+/g, ""));
    if (call) {
      call[1]!
        .split(",")
        .filter((a) => a && !Number.isFinite(Number(a)))
        .forEach((a) => this.player(a, path));
    }
  }

  pointOrRef(v: PointOrRef | LandmarkRef, path: (string | number)[]) {
    if ("landmark" in v) this.landmark(v.landmark, [...path, "landmark"]);
  }

  zone(z: Zone, path: (string | number)[]) {
    if (typeof z === "string") this.landmark(z, path);
  }

  /** A target: "ball", a player id, a landmark id, or a point. */
  target(t: unknown, path: (string | number)[]) {
    if (typeof t !== "string" || t === "ball" || this.ids.has(t)) return;
    if (STATIC_LANDMARKS.has(t) || isKnownLandmark(t)) this.landmark(t, path);
    else this.add("reference", path, `"${t}" is not a player, "ball" or a landmark`);
  }

  scenePart() {
    const { scene } = this;
    scene.players.forEach((p, i) => {
      this.pointOrRef(p.at, ["scene", "players", i, "at"]);
      const b = p.behaviour;
      const bp = ["scene", "players", i, "behaviour"];
      if (!b) return;
      if (p.team !== "away" && b.kind !== "static") this.add("policy", bp, "Behaviours are for opponents (away) only");
      if (b.kind === "follow" || b.kind === "press" || b.kind === "engage") this.player(b.target, [...bp, "target"]);
      if (b.kind === "engage" && b.mark) this.player(b.mark, [...bp, "mark"]);
      if (b.kind === "holdLine") b.withIds.forEach((id, k) => this.player(id, [...bp, "withIds", k]));
      if (b.kind === "cover") this.zone(b.zone, [...bp, "zone"]);
    });
    if ("holder" in scene.ball) this.player(scene.ball.holder, ["scene", "ball", "holder"]);
    else this.pointOrRef(scene.ball.at, ["scene", "ball", "at"]);
    scene.overlays?.forEach((o, i) => this.landmark(o.landmark, ["scene", "overlays", i, "landmark"]));
  }

  interactionPart() {
    const it = this.interaction;
    const ip = ["interaction"];
    it.who.forEach((id, i) => {
      this.player(id, [...ip, "who", i]);
      const p = this.ids.get(id);
      if (p && p.team !== "home") this.add("policy", [...ip, "who", i], `Only the child's team (home) is touchable; "${id}" is away`);
    });
    if (it.bounds && "landmark" in it.bounds) this.landmark(it.bounds.landmark, [...ip, "bounds", "landmark"]);
    const needWho = it.type === "drag" || it.type === "path";
    if (needWho && it.who.length === 0) this.add("shape", [...ip, "who"], `${it.type} needs at least one touchable player`);
    if (it.type === "dribble" && it.who.length !== 1) this.add("shape", [...ip, "who"], "dribble needs exactly one player: the ball carrier");
    if (it.dribble && it.type !== "dribble") this.add("shape", [...ip, "dribble"], "dribble settings are only used by dribble");
    if (it.type === "dribble") {
      const rel = it.dribble?.release ?? "none";
      const to = it.dribble?.to ?? [];
      if (rel === "player" && to.length === 0) this.add("shape", [...ip, "dribble", "to"], "release player needs the teammates the child may pass to");
      if (rel !== "player" && to.length) this.add("shape", [...ip, "dribble", "to"], "dribble.to is only used when release is player");
      to.forEach((id, i) => {
        this.player(id, [...ip, "dribble", "to", i]);
        if (it.who.includes(id)) this.add("shape", [...ip, "dribble", "to", i], "The carrier cannot pass to himself");
      });
    }
    if (it.type === "path" && it.who.length > 1) this.add("shape", [...ip, "who"], "path draws one run: exactly one player");
    if (it.type === "pass_sequence" && it.who.length < 2) this.add("shape", [...ip, "who"], "pass_sequence needs at least two players");
    if (it.type === "choose") {
      const n = it.options?.length ?? 0;
      if (n < 2 || n > 4) this.add("shape", [...ip, "options"], "choose needs 2–4 options");
      const optIds = new Set<string>();
      it.options?.forEach((o, i) => {
        if (optIds.has(o.id)) this.add("reference", [...ip, "options", i, "id"], `Duplicate option id "${o.id}"`);
        optIds.add(o.id);
      });
    } else if (it.options?.length) {
      this.add("shape", [...ip, "options"], "options are only used by choose");
    }
    if (it.path && it.type !== "path") this.add("shape", [...ip, "path"], "path settings are only used by path");
    if (it.type === "pass_space" && it.who.length === 0) this.add("shape", [...ip, "who"], "pass_space needs at least one player who can receive");
    if (it.pass && it.type !== "pass_space") this.add("shape", [...ip, "pass"], "pass settings are only used by pass_space");
    if (it.maxMoves !== undefined && it.type !== "drag") this.add("shape", [...ip, "maxMoves"], "maxMoves is only used by drag");
    if (it.maxMoves !== undefined && it.maxMoves > it.who.length && it.who.length) this.add("shape", [...ip, "maxMoves"], "maxMoves is more than the players the child can move");
  }

  rulesPart() {
    const type = this.interaction.type;
    const optionIds = new Set(this.interaction.options?.map((o) => o.id) ?? []);
    this.rules.forEach((r, i) => {
      const p = ["rules", i, "params"];
      const ps = r.params as Record<string, unknown>;
      for (const k of ["who", "defender", "presser"] as const) {
        if (typeof ps[k] === "string") this.player(ps[k] as string, [...p, k]);
      }
      switch (r.type) {
        case "in_zone":
          this.zone(r.params.zone, [...p, "zone"]);
          break;
        case "lane_open":
          this.player(r.params.from, [...p, "from"]);
          this.player(r.params.to, [...p, "to"]);
          break;
        case "sees":
          r.params.targets.forEach((t, k) => this.target(t, [...p, "targets", k]));
          break;
        case "min_distance": {
          const f = r.params.from;
          if (typeof f === "string") this.player(f, [...p, "from"]);
          else if (Array.isArray(f)) f.forEach((id, k) => this.player(id, [...p, "from", k]));
          break;
        }
        case "max_distance":
          this.target(r.params.to, [...p, "to"]);
          break;
        case "in_shadow":
          this.player(r.params.target, [...p, "target"]);
          break;
        case "sequence": {
          const { order, anyOf } = r.params;
          if ((order === undefined) === (anyOf === undefined)) this.add("shape", p, "sequence needs exactly one of order or anyOf");
          order?.forEach((id, k) => this.player(id, [...p, "order", k]));
          anyOf?.forEach((o, a) => o.forEach((id, k) => this.player(id, [...p, "anyOf", a, k])));
          if (type !== "pass_sequence") this.add("policy", ["rules", i, "type"], "sequence rules need a pass_sequence interaction");
          break;
        }
        case "picks": {
          if (type !== "choose" && type !== "tap_target") this.add("policy", ["rules", i, "type"], "picks needs choose or tap_target");
          const c = r.params.correct;
          (Array.isArray(c) ? c : [c]).forEach((id, k) => {
            const ok = type === "choose" ? optionIds.has(id) : this.ids.has(id) || isKnownLandmark(id);
            if (!ok) this.add("reference", Array.isArray(c) ? [...p, "correct", k] : [...p, "correct"], `"${id}" is not an option, player or landmark`);
          });
          break;
        }
        case "onside_at_pass":
          if (type !== "path" && type !== "pass_space") this.add("policy", ["rules", i, "type"], "onside_at_pass needs a path or pass_space interaction");
          break;
        case "path_clear":
          if (type !== "path") this.add("policy", ["rules", i, "type"], `${r.type} needs a path interaction`);
          break;
        case "keeps_ball":
          if (type !== "dribble") this.add("policy", ["rules", i, "type"], "keeps_ball needs a dribble interaction");
          break;
        case "lead_pass":
          if (type !== "pass_space" && type !== "dribble") this.add("policy", ["rules", i, "type"], "lead_pass needs a pass_space or dribble interaction");
          if (r.params.minM !== undefined && r.params.maxM !== undefined && r.params.minM > r.params.maxM) this.add("shape", p, "minM is more than maxM");
          break;
        case "commits":
          if (type !== "dribble") this.add("policy", ["rules", i, "type"], "commits needs a dribble interaction");
          break;
        case "pass_clear":
          if (type !== "pass_space" && type !== "dribble") this.add("policy", ["rules", i, "type"], "pass_clear needs a pass_space or dribble interaction");
          break;
        case "reaches_first":
          if (type !== "pass_space") this.add("policy", ["rules", i, "type"], `${r.type} needs a pass_space interaction`);
          break;
        case "count_in_zone":
          this.zone(r.params.zone, [...p, "zone"]);
          if (r.params.min === undefined && r.params.max === undefined) this.add("shape", p, "count_in_zone needs min, max or both");
          if (r.params.min !== undefined && r.params.max !== undefined && r.params.min > r.params.max) this.add("shape", p, "min is more than max");
          break;
        case "gap_width":
          this.player(r.params.a, [...p, "a"]);
          this.player(r.params.b, [...p, "b"]);
          break;
        case "breaks_line":
          r.params.line.forEach((id, k) => this.player(id, [...p, "line", k]));
          if (r.params.to) this.player(r.params.to, [...p, "to"]);
          else if (type !== "pass_space" && type !== "dribble") this.add("shape", [...p, "to"], "breaks_line needs `to` unless the task is pass_space or dribble");
          break;
        default:
          break;
      }
    });
  }

  script(s: Script, path: (string | number)[]) {
    s.steps.forEach((st, i) => this.step(st, [...path, "steps", i]));
  }

  step(st: Step, path: (string | number)[]) {
    switch (st.kind) {
      case "move":
        this.player(st.who, [...path, "who"]);
        this.pointOrRef(st.to, [...path, "to"]);
        break;
      case "run_path":
      case "rush":
        this.player(st.who, [...path, "who"]);
        if (st.kind === "rush") this.player(st.at, [...path, "at"]);
        break;
      case "pass":
        this.player(st.from, [...path, "from"]);
        if (typeof st.to === "string") this.player(st.to, [...path, "to"]);
        if (st.interceptedBy) this.player(st.interceptedBy, [...path, "interceptedBy"]);
        break;
      case "shoot":
        this.player(st.from, [...path, "from"]);
        break;
      case "group":
        this.script(st.script, [...path, "script"]);
        break;
      case "camera":
        if ("follow" in st.to) this.player(st.to.follow, [...path, "to", "follow"]);
        break;
      case "spotlight":
        if (st.on && "zone" in st.on) this.zone(st.on.zone, [...path, "on", "zone"]);
        if (st.on && "players" in st.on) st.on.players.forEach((id, k) => this.player(id, [...path, "on", "players", k]));
        break;
      case "pulse":
        st.who.forEach((id, k) => this.player(id, [...path, "who", k]));
        break;
      case "reveal":
        this.zone(st.zone, [...path, "zone"]);
        break;
      default:
        break;
    }
  }

  hints(hints: readonly Hint[] | undefined, path: (string | number)[]) {
    let last = 0;
    hints?.forEach((h, i) => {
      const p = [...path, i];
      if (h.afterWrong <= last) this.add("shape", [...p, "afterWrong"], "Each hint level needs more wrong tries than the one before");
      last = h.afterWrong;
      h.reveal?.forEach((z, k) => this.zone(z, [...p, "reveal", k]));
      h.pulse?.forEach((id, k) => this.player(id, [...p, "pulse", k]));
      if (h.spotlight && "zone" in h.spotlight) this.zone(h.spotlight.zone, [...p, "spotlight", "zone"]);
      if (h.spotlight && "players" in h.spotlight) h.spotlight.players.forEach((id, k) => this.player(id, [...p, "spotlight", "players", k]));
      if (!h.text && !h.showZones && !h.reveal?.length && !h.pulse?.length && !h.spotlight && !h.ghost) this.add("shape", p, "This hint shows nothing");
    });
  }

  solution(sol: Solution, path: (string | number)[] = ["solution"]) {
    const it = this.interaction;
    const touchable = new Set(it.who);
    for (const [id, mv] of Object.entries(sol.moves ?? {})) {
      this.player(id, [...path, "moves", id]);
      if (this.ids.has(id) && !touchable.has(id)) this.add("reference", [...path, "moves", id], `"${id}" is not touchable in this challenge`);
      if (it.type === "drag" && !mv.at) this.add("shape", [...path, "moves", id, "at"], "drag solutions need an end position");
      if ((it.type === "path" || it.type === "dribble") && !mv.path) this.add("shape", [...path, "moves", id, "path"], `${it.type} solutions need a path`);
    }
    sol.sequence?.forEach((id, k) => this.player(id, [...path, "sequence", k]));
    const has = {
      drag: Object.keys(sol.moves ?? {}).length > 0,
      path: Object.keys(sol.moves ?? {}).length > 0,
      pass_sequence: !!sol.sequence,
      choose: sol.pick !== undefined,
      tap_target: sol.pick !== undefined,
      pass_space: sol.passTo !== undefined,
      dribble: Object.keys(sol.moves ?? {}).length > 0,
    } as const;
    if (!has[it.type]) {
      const what = { drag: "moves", path: "moves with a path", pass_sequence: "sequence", choose: "pick", tap_target: "pick", pass_space: "passTo", dribble: "moves with the carry path" }[it.type];
      this.add("shape", path, `A ${it.type} challenge needs a solution with ${what}`);
    }
    if (it.type === "choose" && typeof sol.pick === "string" && !it.options?.some((o) => o.id === sol.pick)) {
      this.add("reference", [...path, "pick"], `"${sol.pick}" is not an option`);
    }
    if (it.type === "tap_target" && typeof sol.pick === "string") this.target(sol.pick, [...path, "pick"]);
    if (it.maxMoves !== undefined && Object.keys(sol.moves ?? {}).length > it.maxMoves) {
      this.add("shape", [...path, "moves"], `The solution moves ${Object.keys(sol.moves ?? {}).length} players but maxMoves is ${it.maxMoves}`);
    }
    if (it.type === "dribble") {
      const rel = it.dribble?.release ?? "none";
      const r = sol.release;
      if (rel === "none" && r !== undefined) this.add("shape", [...path, "release"], "This dribble keeps the ball: no release");
      if (rel === "player" && (typeof r !== "string" || !(it.dribble?.to ?? []).includes(r))) this.add("shape", [...path, "release"], "release must be one of dribble.to");
      if (rel === "space" && !isP(r)) this.add("shape", [...path, "release"], "release must be a point {x, y} (the pass into space)");
    } else if (sol.release !== undefined) this.add("shape", [...path, "release"], "release is only used by dribble");
    if (it.type === "tap_target" && sol.pick !== undefined && !isP(sol.pick) && typeof sol.pick !== "string") {
      this.add("shape", [...path, "pick"], "pick must be a player id or a point");
    }
  }

  textFailKeys(fail: Record<string, unknown>, path: (string | number)[]) {
    for (const k of Object.keys(fail)) {
      // "default" is the fallback, as for the endings (the app's puzzles have one).
      if (k !== "default" && !this.failKeys.has(k)) this.add("reference", [...path, k], `No rule has failKey "${k}"`);
    }
  }
}

/** Checks shared by stage 1 (the lesson itself) and every later stage. */
function stageChecks(c: RefChecker, st: Pick<Lesson, "intro" | "outcomes" | "solution"> & { text: { fail: Record<string, unknown> } }) {
  c.script(st.intro, ["intro"]);
  c.script(st.outcomes.success, ["outcomes", "success"]);
  const fail = st.outcomes.fail;
  if ("mode" in fail && "steps" in fail && Array.isArray(fail.steps)) {
    c.script(fail as Script, ["outcomes", "fail"]);
  } else {
    const rec = fail as Record<string, Script>;
    for (const [k, s] of Object.entries(rec)) {
      if (k !== "default" && !c.failKeys.has(k)) c.add("reference", ["outcomes", "fail", k], `No rule has failKey "${k}"`);
      c.script(s, ["outcomes", "fail", k]);
    }
    if (!rec.default) {
      for (const k of c.failKeys) {
        if (!rec[k]) c.add("reference", ["outcomes", "fail"], `No fail ending for "${k}" and no "default"`);
      }
    }
  }
  c.solution(st.solution);
  c.textFailKeys(st.text.fail, ["text", "fail"]);

}

/** Full lesson validation: version, schema, then cross-references. */
export function validateLesson(raw: unknown): ValidationResult<Lesson> {
  const m = migrate(raw);
  if (!m.ok) return { ok: false, issues: [{ code: "version", path: ["schemaVersion"], message: m.message }] };
  const parsed = LessonSchema.safeParse(m.doc);
  if (!parsed.success) return { ok: false, issues: zodIssues(parsed.error) };
  const lesson = parsed.data;

  const c = new RefChecker(lesson.scene, lesson.interaction, lesson.rules);
  c.scenePart();
  c.interactionPart();
  c.rulesPart();
  stageChecks(c, lesson);
  c.hints(lesson.hints, ["hints"]);
  if (lesson.finale) c.script(lesson.finale, ["finale"]);
  if (lesson.rewards.speedBonus && lesson.meta.level !== "recognize") {
    c.add("policy", ["rewards", "speedBonus"], "Speed bonus is for recognize lessons only");
  }
  const issues = [...c.issues];
  const stageIds = new Set<string>();
  lesson.stages?.forEach((st, k) => {
    if (stageIds.has(st.id)) issues.push({ code: "reference", path: ["stages", k, "id"], message: `Duplicate stage id "${st.id}"` });
    stageIds.add(st.id);
    const sc = new RefChecker(lesson.scene, st.interaction, st.rules, ["stages", k]);
    sc.interactionPart();
    sc.rulesPart();
    stageChecks(sc, st);
    sc.hints(st.hints, ["hints"]);
    st.overlays?.forEach((o, i) => sc.landmark(o.landmark, ["overlays", i, "landmark"]));
    issues.push(...sc.issues);
  });

  return issues.length ? { ok: false, issues } : { ok: true, value: lesson, issues: [] };
}

export function validateTemplate(raw: unknown): ValidationResult<Template> {
  const m = migrate(raw);
  if (!m.ok) return { ok: false, issues: [{ code: "version", path: ["schemaVersion"], message: m.message }] };
  const parsed = TemplateSchema.safeParse(m.doc);
  if (!parsed.success) return { ok: false, issues: zodIssues(parsed.error) };
  const t = parsed.data;
  const c = new RefChecker(t.scene, t.interaction, t.rules);
  c.scenePart();
  c.interactionPart();
  c.rulesPart();
  for (const [slot, s] of Object.entries(t.slots)) c.player(s.player, ["slots", slot, "player"]);
  if (t.solution) c.solution(t.solution);
  if (t.text?.fail) c.textFailKeys(t.text.fail, ["text", "fail"]);
  return c.issues.length ? { ok: false, issues: c.issues } : { ok: true, value: t, issues: [] };
}

/** Spec validation is schema plus basic id checks; the compiler does the rest. */
export function validateScenarioSpec(raw: unknown): ValidationResult<ScenarioSpec> {
  const parsed = ScenarioSpecSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, issues: zodIssues(parsed.error) };
  const s = parsed.data;
  const issues: Issue[] = [];
  const ids = new Set<string>();
  s.players.forEach((p, i) => {
    if (ids.has(p.id)) issues.push({ code: "reference", path: ["players", i, "id"], message: `Duplicate player id "${p.id}"` });
    ids.add(p.id);
    if ("landmark" in p.place && !isKnownLandmark(p.place.landmark)) {
      issues.push({ code: "landmark", path: ["players", i, "place", "landmark"], message: `Unknown landmark "${p.place.landmark}"` });
    }
  });
  if (!ids.has(s.ball.holder)) issues.push({ code: "reference", path: ["ball", "holder"], message: `Unknown player "${s.ball.holder}"` });
  s.task.who.forEach((id, i) => {
    if (!ids.has(id)) issues.push({ code: "reference", path: ["task", "who", i], message: `Unknown player "${id}"` });
  });
  return issues.length ? { ok: false, issues } : { ok: true, value: s, issues: [] };
}
