import {
  angleDiff,
  angleTo,
  cameraPxPerM,
  dist,
  inShape,
  LANE_CLEARANCE_M,
  offsideLineY,
  onsideMarginM,
  otherTeam,
  pathLengthM,
  pointAtDistanceM,
  resample,
  resolveLandmark,
  segmentClearance,
  shadowCone,
  signedDistanceToShape,
  TAP_RADIUS_FLOOR_PX,
  visionMargin,
  type P,
  type Shape,
} from "@pss/geometry";
import { RULE_DEFAULTS, type Rule, type Zone } from "@pss/schema";
import { raceMarginM, TACKLE_M } from "@pss/sim";
import { targetPoint, type JudgeContext } from "./prepare";

/** How a rule's margin may be forgiven. */
export type GraceKind = "position" | "angle" | "half-position" | "none";

export interface RuleResult {
  index: number;
  type: Rule["type"];
  failKey: string;
  weight: "must" | "soft";
  /** Signed: ≥ 0 passes. Metres for positional rules, degrees for angles, ±1 for yes/no. */
  margin: number;
  unit: "m" | "deg" | "bool";
  grace: GraceKind;
  /** Passes on its own merit. */
  pass: boolean;
  /** Passes once grace is applied. */
  passWithGrace: boolean;
}

const zoneShape = (z: Zone, ctx: JudgeContext): Shape =>
  typeof z === "string" ? resolveLandmark(z, ctx.scene) : { kind: "rect", ...z };

const pos = (id: string, ctx: JudgeContext): P => {
  const p = ctx.state.players[id];
  if (!p) throw new Error(`Unknown player ${id}`);
  return p.at;
};

const bool = (ok: boolean) => ({ margin: ok ? 1 : -1, unit: "bool" as const, grace: "none" as const });

type Eval = { margin: number; unit: "m" | "deg" | "bool"; grace: GraceKind };

export function evaluateRule(rule: Rule, ctx: JudgeContext): Eval {
  switch (rule.type) {
    case "in_zone": {
      const sd = signedDistanceToShape(pos(rule.params.who, ctx), zoneShape(rule.params.zone, ctx));
      return { margin: (rule.params.toleranceM ?? 0) - sd, unit: "m", grace: "position" };
    }
    case "lane_open": {
      const from = ctx.state.players[rule.params.from]!;
      const to = pos(rule.params.to, ctx);
      const opponents = Object.values(ctx.state.players)
        .filter((p) => p.team !== from.team)
        .map((p) => ({ ...p.at, id: p.id }));
      const c = segmentClearance(from.at, to, opponents);
      const need = rule.params.clearanceM ?? LANE_CLEARANCE_M;
      return { margin: (Number.isFinite(c.min) ? c.min : 1e6) - need, unit: "m", grace: "position" };
    }
    case "sees": {
      const p = ctx.state.players[rule.params.who]!;
      const half = rule.params.halfAngle ?? RULE_DEFAULTS.sees.halfAngle;
      const m = Math.min(...rule.params.targets.map((t) => visionMargin(p, targetPoint(t, ctx), half)));
      return { margin: m, unit: "deg", grace: "angle" };
    }
    case "diagonal_behind": {
      const who = pos(rule.params.who, ctx);
      const def = ctx.state.players[rule.params.defender]!;
      // 0° = straight behind the defender, towards the goal they defend.
      const behind = def.team === "away" ? 0 : 180;
      const a = Math.abs(angleDiff(behind, angleTo(def.at, who)));
      const m = Math.min(a - rule.params.minDeg, rule.params.maxDeg - a);
      return { margin: m, unit: "deg", grace: "angle" };
    }
    case "onside_at_pass": {
      const runner = ctx.state.players[rule.params.who]!;
      const at = ctx.path ? pointAtDistanceM(ctx.path, rule.params.passAfterM) : runner.at;
      const defending = otherTeam(runner.team);
      // The line is set by the defenders and the ball at the freeze.
      const line = offsideLineY(
        Object.values(ctx.freeze.players).map((p) => ({ id: p.id, team: p.team, at: p.at })),
        ctx.freeze.ball.at,
        defending,
      );
      // D5: level counts as onside, no extra grace.
      return { margin: onsideMarginM(at, line, defending), unit: "m", grace: "none" };
    }
    case "path_clear": {
      const runner = ctx.state.players[rule.params.who]!;
      const path = ctx.path ?? [runner.at];
      const pts = path.length > 1 ? resample(path, Math.max(2, Math.ceil(pathLengthM(path) / 0.25) + 1)) : path;
      const opponents = Object.values(ctx.state.players).filter((p) => p.team !== runner.team);
      let min = Infinity;
      for (const q of pts) for (const o of opponents) min = Math.min(min, dist(q, o.at));
      const need = rule.params.minM ?? RULE_DEFAULTS.path_clear.minM;
      return { margin: (Number.isFinite(min) ? min : 1e6) - need, unit: "m", grace: "half-position" };
    }
    case "sequence": {
      const seq = ctx.answer.type === "pass_sequence" ? ctx.answer.sequence : [];
      const eq = (o: readonly string[]) => o.length === seq.length && o.every((id, i) => id === seq[i]);
      const ok = rule.params.order ? eq(rule.params.order) : (rule.params.anyOf ?? []).some(eq);
      return bool(ok);
    }
    case "min_distance": {
      const me = rule.params.who;
      const f = rule.params.from;
      const ids =
        typeof f === "string" ? [f] : Array.isArray(f) ? f : Object.values(ctx.state.players).filter((p) => p.team === f.team).map((p) => p.id);
      const d = Math.min(...ids.filter((id) => id !== me).map((id) => dist(pos(me, ctx), pos(id, ctx))));
      return { margin: (Number.isFinite(d) ? d : 1e6) - rule.params.m, unit: "m", grace: "position" };
    }
    case "max_distance": {
      const d = dist(pos(rule.params.who, ctx), targetPoint(rule.params.to, ctx));
      return { margin: rule.params.m - d, unit: "m", grace: "position" };
    }
    case "out_of_shadow":
    case "in_shadow": {
      const presserId = rule.params.presser;
      const presser = pos(presserId, ctx);
      const opts = {
        lengthM: rule.params.lengthM ?? RULE_DEFAULTS[rule.type].lengthM,
        halfAngle: rule.params.halfAngle ?? RULE_DEFAULTS[rule.type].halfAngle,
      };
      const cone = shadowCone(presser, ctx.state.ball.at, opts);
      if (cone.pts.length === 0) return { margin: rule.type === "out_of_shadow" ? 1e6 : -1e6, unit: "m", grace: "position" };
      const subject = rule.type === "out_of_shadow" ? pos(rule.params.who, ctx) : pos(rule.params.target, ctx);
      const sd = signedDistanceToShape(subject, cone);
      return { margin: rule.type === "out_of_shadow" ? sd : -sd, unit: "m", grace: "position" };
    }
    case "picks": {
      const correct = Array.isArray(rule.params.correct) ? rule.params.correct : [rule.params.correct];
      const a = ctx.answer;
      if (a.type === "choose") return bool(correct.includes(a.pick));
      if (a.type !== "tap_target") return bool(false);
      if (typeof a.pick === "string") return bool(correct.includes(a.pick));
      // A tap on the pitch: near a correct player, or inside a correct area.
      const tapR = Math.max(1.5, ctx.lesson.interaction.tapRadiusM ?? 0, TAP_RADIUS_FLOOR_PX / cameraPxPerM(ctx.lesson.scene.camera.focus));
      const tap = a.pick;
      let best = -Infinity;
      for (const c of correct) {
        const p = ctx.state.players[c];
        if (p) best = Math.max(best, tapR - dist(tap, p.at));
        else {
          const shape = resolveLandmark(c, ctx.scene);
          best = Math.max(best, inShape(tap, shape) ? tapR : tapR - signedDistanceToShape(tap, shape));
        }
      }
      return { margin: best, unit: "m", grace: "none" };
    }
    case "reaches_first": {
      const race = ctx.race;
      if (!race) return bool(false);
      const need = rule.params.marginM ?? RULE_DEFAULTS.reaches_first.marginM;
      // A pass that is cut out never arrives.
      const m = race.cutOut ? Math.min(race.clearM, -0.01) : raceMarginM(race, ctx.state, rule.params.who) - need;
      return { margin: race.winner === null ? -1 : m, unit: "m", grace: "none" };
    }
    case "pass_clear": {
      const race = ctx.race;
      if (!race) return bool(false);
      return { margin: race.clearM - (rule.params.clearanceM ?? RULE_DEFAULTS.pass_clear.clearanceM), unit: "m", grace: "none" };
    }
    case "keeps_ball": {
      const c = ctx.carry;
      if (!c) return bool(false);
      if (c.tackledBy) return { margin: Math.min(-0.01, c.minGapM - TACKLE_M), unit: "m", grace: "none" };
      return { margin: c.minGapM - TACKLE_M - (rule.params.marginM ?? RULE_DEFAULTS.keeps_ball.marginM), unit: "m", grace: "none" };
    }
    case "commits": {
      const carrier = ctx.lesson.interaction.who[0];
      if (!carrier || ctx.state.ball.holder !== carrier) return bool(false);
      const d = dist(pos(rule.params.who, ctx), pos(carrier, ctx));
      return { margin: (rule.params.m ?? RULE_DEFAULTS.commits.m) - d, unit: "m", grace: "half-position" };
    }
    case "lead_pass": {
      const to = ctx.answer.type === "pass_space" ? ctx.answer.to : ctx.releaseAt;
      const r = ctx.state.players[rule.params.who];
      if (!to || !r) return bool(false);
      // Metres in front of the receiver, towards the goal his team attacks.
      const ahead = (to.y - r.at.y) * 1.05 * (r.team === "home" ? 1 : -1);
      const lo = rule.params.minM ?? RULE_DEFAULTS.lead_pass.minM;
      const hi = rule.params.maxM ?? RULE_DEFAULTS.lead_pass.maxM;
      return { margin: Math.min(ahead - lo, hi - ahead), unit: "m", grace: "half-position" };
    }
    case "count_in_zone": {
      const shape = zoneShape(rule.params.zone, ctx);
      const n = Object.values(ctx.state.players).filter((p) => p.team === rule.params.team && inShape(p.at, shape)).length;
      const okMin = rule.params.min === undefined || n >= rule.params.min;
      const okMax = rule.params.max === undefined || n <= rule.params.max;
      return bool(okMin && okMax);
    }
    case "gap_width": {
      return { margin: dist(pos(rule.params.a, ctx), pos(rule.params.b, ctx)) - rule.params.m, unit: "m", grace: "half-position" };
    }
    case "breaks_line": {
      const holder = ctx.freeze.ball.holder;
      const passer = holder && (ctx.answer.type !== "dribble" || ctx.state.ball.holder === holder) ? ctx.state.players[holder] : undefined;
      if (!passer) return bool(false);
      const target = rule.params.to ? pos(rule.params.to, ctx) : ctx.answer.type === "pass_space" ? ctx.answer.to : ctx.releaseAt;
      if (!target) return bool(false);
      const line = rule.params.line
        .map((id) => ctx.state.players[id]?.at)
        .filter((p): p is P => !!p)
        .sort((a, b) => a.x - b.x);
      const yAt = (x: number): number => {
        if (x <= line[0]!.x) return line[0]!.y;
        if (x >= line[line.length - 1]!.x) return line[line.length - 1]!.y;
        for (let i = 1; i < line.length; i++) {
          const a = line[i - 1]!;
          const b = line[i]!;
          if (x <= b.x) return a.y + ((b.y - a.y) * (x - a.x)) / Math.max(1e-9, b.x - a.x);
        }
        return line[line.length - 1]!.y;
      };
      // Home attacks towards y = 100: the passer is behind the line and the ball ends beyond it.
      const dir = passer.team === "home" ? 1 : -1;
      const beyond = (target.y - yAt(target.x)) * dir * 1.05;
      const behind = (yAt(passer.at.x) - passer.at.y) * dir * 1.05;
      // No grace: level with the line is not beyond it.
      return { margin: Math.min(beyond, behind), unit: "m", grace: "none" };
    }
  }
}

export function graceAmount(kind: GraceKind, ctx: JudgeContext): number {
  switch (kind) {
    case "position":
      return ctx.graceM;
    case "half-position":
      return ctx.graceM / 2;
    case "angle":
      return ctx.facingGraceDeg;
    case "none":
      return 0;
  }
}

export function runRules(ctx: JudgeContext): RuleResult[] {
  return ctx.lesson.rules.map((rule, index) => {
    const e = evaluateRule(rule, ctx);
    const g = graceAmount(e.grace, ctx);
    return {
      index,
      type: rule.type,
      failKey: rule.failKey,
      weight: rule.weight ?? "must",
      margin: e.margin,
      unit: e.unit,
      grace: e.grace,
      pass: e.margin >= -1e-9,
      passWithGrace: e.margin + g >= -1e-9,
    };
  });
}
