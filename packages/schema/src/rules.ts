import { z } from "zod";
import { FailKeySchema, LandmarkIdSchema, PlayerIdSchema, PSchema, TeamSchema, ZoneSchema } from "./common";

/**
 * The rule toolbox. A challenge combines any of these; none is required.
 * Thresholds are metres or degrees. Omitted thresholds take the documented defaults.
 * For path answers, positional rules judge the end of the run.
 */
const base = {
  failKey: FailKeySchema,
  /** "soft" failing alone gives "almost", never "wrong". Default "must". */
  weight: z.enum(["must", "soft"]).optional(),
};

/** A player id, "ball", a landmark id, or a point. */
const Target = z.union([PlayerIdSchema, z.literal("ball"), LandmarkIdSchema, PSchema]);
/** One player, several, or a whole team. */
const PlayerSet = z.union([PlayerIdSchema, z.array(PlayerIdSchema).min(1), z.strictObject({ team: TeamSchema })]);

const rule = <T extends string, S extends z.ZodRawShape>(type: T, params: S) =>
  z.strictObject({ type: z.literal(type), ...base, params: z.strictObject(params) });

export const RULE_DEFAULTS = {
  in_zone: { toleranceM: 0 },
  lane_open: { clearanceM: 2.5 },
  sees: { halfAngle: 95 },
  path_clear: { minM: 1 },
  out_of_shadow: { lengthM: 15, halfAngle: 20 },
  in_shadow: { lengthM: 15, halfAngle: 20 },
  reaches_first: { marginM: 1 },
  pass_clear: { clearanceM: 0.5 },
  keeps_ball: { marginM: 0 },
  commits: { m: 5 },
  lead_pass: { minM: 2, maxM: 12 },
} as const;

export const RuleSchema = z.discriminatedUnion("type", [
  rule("in_zone", { who: PlayerIdSchema, zone: ZoneSchema, toleranceM: z.number().min(0).optional() }),
  rule("lane_open", { from: PlayerIdSchema, to: PlayerIdSchema, clearanceM: z.number().min(0).optional() }),
  rule("sees", {
    who: PlayerIdSchema,
    targets: z.array(Target).min(1),
    halfAngle: z.number().min(1).max(180).optional(),
  }),
  rule("diagonal_behind", {
    who: PlayerIdSchema,
    defender: PlayerIdSchema,
    minDeg: z.number(),
    maxDeg: z.number(),
  }),
  rule("onside_at_pass", { who: PlayerIdSchema, passAfterM: z.number().min(0) }),
  rule("path_clear", { who: PlayerIdSchema, minM: z.number().min(0).optional() }),
  rule("sequence", {
    order: z.array(PlayerIdSchema).min(2).optional(),
    anyOf: z.array(z.array(PlayerIdSchema).min(2)).min(1).optional(),
  }),
  rule("min_distance", { who: PlayerIdSchema, from: PlayerSet, m: z.number().min(0) }),
  rule("max_distance", { who: PlayerIdSchema, to: Target, m: z.number().min(0) }),
  rule("out_of_shadow", {
    who: PlayerIdSchema,
    presser: PlayerIdSchema,
    lengthM: z.number().positive().optional(),
    halfAngle: z.number().min(1).max(89).optional(),
  }),
  rule("in_shadow", {
    presser: PlayerIdSchema,
    target: PlayerIdSchema,
    lengthM: z.number().positive().optional(),
    halfAngle: z.number().min(1).max(89).optional(),
  }),
  /** D8: choose / tap_target answers. */
  rule("picks", { correct: z.union([z.string().min(1), z.array(z.string().min(1)).min(1)]) }),
  /** pass_space: this player wins the race to the ball, ahead of every opponent by marginM. */
  rule("reaches_first", { who: PlayerIdSchema, marginM: z.number().min(0).optional() }),
  /** pass_space: no opponent can cut the pass out on its way. */
  rule("pass_clear", { clearanceM: z.number().min(0).optional() }),
  /** Numbers in an area: at least `min` and/or at most `max` players of a team. */
  rule("count_in_zone", {
    zone: ZoneSchema,
    team: TeamSchema,
    min: z.number().int().min(0).max(11).optional(),
    max: z.number().int().min(0).max(11).optional(),
  }),
  /** Two players (usually defenders) end at least m metres apart: a gap has opened. */
  rule("gap_width", { a: PlayerIdSchema, b: PlayerIdSchema, m: z.number().min(0) }),
  /** The pass (to a player, or the pass_space target) goes beyond the line these defenders form. */
  rule("breaks_line", { line: z.array(PlayerIdSchema).min(2), to: PlayerIdSchema.optional() }),
  /** dribble: the carrier is not tackled, and no opponent gets closer than the tackle reach + marginM. */
  rule("keeps_ball", { marginM: z.number().min(0).optional() }),
  /** dribble: at the release, defender `who` has come to the ball carrier (within m metres): he is committed. */
  rule("commits", { who: PlayerIdSchema, m: z.number().positive().optional() }),
  /** pass_space / dribble release: the ball goes minM–maxM metres in front of `who` (towards the goal he attacks), not to his feet. */
  rule("lead_pass", { who: PlayerIdSchema, minM: z.number().min(0).optional(), maxM: z.number().positive().optional() }),
]);

export type Rule = z.infer<typeof RuleSchema>;
export type RuleType = Rule["type"];
export const RULE_TYPES = RuleSchema.options.map((o) => o.shape.type.value) as RuleType[];
