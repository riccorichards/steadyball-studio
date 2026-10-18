import { z } from "zod";
import {
  AgeBandSchema,
  FailKeySchema,
  LandmarkIdSchema,
  LandmarkRefSchema,
  LessonStatusSchema,
  LevelSchema,
  LocalizedSchema,
  PlayerIdSchema,
  PointOrRefSchema,
  PositionSchema,
  PSchema,
  RectSchema,
  TeamSchema,
} from "./common";
import { RuleSchema } from "./rules";
import { BehaviourSchema, ScriptSchema } from "./script";

export const SCHEMA_VERSION = 1 as const;

export const PlayerSchema = z.strictObject({
  id: PlayerIdSchema,
  team: TeamSchema,
  number: z.number().int().min(1).max(99),
  role: z.string().max(12).optional(),
  at: PointOrRefSchema,
  /** Degrees in metre space: 0 = towards the opponent goal, clockwise positive. */
  facing: z.number(),
  isGK: z.boolean().optional(),
  /** The child's player (highlight ring). */
  highlight: z.boolean().optional(),
  behaviour: BehaviourSchema.optional(),
});

export const OverlayRefSchema = z.strictObject({
  landmark: LandmarkIdSchema,
  style: z.enum(["hint", "zone", "line"]).optional(),
  label: LocalizedSchema.optional(),
});

export const SceneSchema = z.strictObject({
  /** Normalized rectangle that must stay fully visible. */
  camera: z.strictObject({ focus: RectSchema }),
  players: z.array(PlayerSchema).min(1).max(22),
  ball: z.union([z.strictObject({ at: PointOrRefSchema }), z.strictObject({ holder: PlayerIdSchema })]),
  overlays: z.array(OverlayRefSchema).optional(),
});

export const InteractionTypeSchema = z.enum(["drag", "path", "pass_sequence", "choose", "tap_target"]);

export const InteractionSchema = z.strictObject({
  type: InteractionTypeSchema,
  /** Touchable players. For pass_sequence, the players who can receive. */
  who: z.array(PlayerIdSchema),
  allowRotate: z.boolean().optional(),
  /** Where a drag may end; outside snaps back (not a failed attempt). */
  bounds: z.union([RectSchema, LandmarkRefSchema]).optional(),
  /** choose: 2–4 marked spots. */
  options: z
    .array(z.strictObject({ id: z.string().min(1).max(16), at: PSchema, label: LocalizedSchema.optional() }))
    .optional(),
  path: z
    .strictObject({
      maxLengthM: z.number().positive().optional(),
      runSpeedMps: z.number().positive().optional(),
      passAfterM: z.number().min(0).optional(),
    })
    .optional(),
  /** tap_target on empty space: tap radius in metres (D8 floor applies). */
  tapRadiusM: z.number().positive().optional(),
});

export const SolutionSchema = z.strictObject({
  moves: z
    .record(
      PlayerIdSchema,
      z.strictObject({
        at: PSchema.optional(),
        facing: z.number().optional(),
        path: z.array(PSchema).min(2).optional(),
      }),
    )
    .optional(),
  /** pass_sequence answer. */
  sequence: z.array(PlayerIdSchema).min(2).optional(),
  /** choose / tap_target answer: option id, player id, or point. */
  pick: z.union([z.string().min(1), PSchema]).optional(),
  tolerance: z.strictObject({
    radiusM: z.number().min(1).max(3),
    facingDeg: z.number().min(0).max(45).optional(),
  }),
});

export const LessonTextSchema = z.strictObject({
  /** The task, one short sentence (≤ 60 chars). */
  banner: LocalizedSchema,
  hint: LocalizedSchema.optional(),
  /** Keyed by rule failKey. */
  fail: z.record(FailKeySchema, LocalizedSchema),
  almost: LocalizedSchema.optional(),
  success: LocalizedSchema,
  /** One-line takeaway in the victory modal. */
  lessonLine: LocalizedSchema,
});

export const LessonMetaSchema = z.strictObject({
  title: LocalizedSchema,
  topic: z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "topic slug like half-turn"),
  level: LevelSchema,
  difficulty: z.number().int().min(1).max(50),
  ageBand: AgeBandSchema,
  positions: z.array(PositionSchema).optional(),
  tags: z.array(z.string().min(1)).optional(),
  status: LessonStatusSchema,
  source: z.enum(["coach", "ai", "ai+coach"]),
  author: z.strictObject({ id: z.string(), name: z.string() }).optional(),
  /** ISO time of the last passing checker run. */
  checkedAt: z.iso.datetime().optional(),
  /** D9: render checks state. */
  render: z.enum(["pending", "passed", "failed"]).optional(),
  /** Template this lesson started from, if any. */
  template: z.string().optional(),
});

export const OutcomesSchema = z.strictObject({
  success: ScriptSchema,
  /** One script for every failure, or one per failKey; the key "default" is the fallback. */
  fail: z.union([ScriptSchema, z.record(z.string().min(1), ScriptSchema)]),
});

export const LessonSchema = z.strictObject({
  schemaVersion: z.literal(SCHEMA_VERSION),
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{1,63}$/, "id slug like half-turn-01"),
  meta: LessonMetaSchema,
  scene: SceneSchema,
  intro: ScriptSchema,
  interaction: InteractionSchema,
  /** All "must" rules must pass for a correct answer. */
  rules: z.array(RuleSchema).min(1),
  solution: SolutionSchema,
  outcomes: OutcomesSchema,
  text: LessonTextSchema,
  rewards: z.strictObject({
    xp: z.number().int().min(0),
    speedBonus: z.strictObject({ underSeconds: z.number().positive(), xp: z.number().int().min(0) }).optional(),
  }),
  timing: z
    .strictObject({ introMs: z.number().int().min(0).optional(), timeLimitMs: z.number().int().positive().optional() })
    .optional(),
});

export type Lesson = z.infer<typeof LessonSchema>;
export type LessonMeta = z.infer<typeof LessonMetaSchema>;
export type Player = z.infer<typeof PlayerSchema>;
export type Scene = z.infer<typeof SceneSchema>;
export type Interaction = z.infer<typeof InteractionSchema>;
export type InteractionType = z.infer<typeof InteractionTypeSchema>;
export type Solution = z.infer<typeof SolutionSchema>;
export type LessonText = z.infer<typeof LessonTextSchema>;
