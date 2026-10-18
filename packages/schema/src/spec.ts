import { z } from "zod";
import {
  AgeBandSchema,
  FailKeySchema,
  LandmarkRefSchema,
  LevelSchema,
  LocalizedSchema,
  PlayerIdSchema,
  PSchema,
  RectSchema,
  TeamSchema,
} from "./common";
import { InteractionTypeSchema, LessonTextSchema } from "./lesson";
import { RULE_TYPES } from "./rules";

/**
 * ScenarioSpec: what an AI writes. Intent in football vocabulary; the compiler
 * turns it into a Lesson and computes every number. Raw points only when unavoidable.
 */
const BallRef = z.union([PlayerIdSchema, z.literal("ball")]);

export const RelationSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("inShadowOf"), presser: PlayerIdSchema, ball: BallRef, depthM: z.number().positive() }),
  z.strictObject({ kind: z.literal("outOfShadowOf"), presser: PlayerIdSchema, ball: BallRef, sideM: z.number().positive() }),
  z.strictObject({ kind: z.literal("between"), a: PlayerIdSchema, b: PlayerIdSchema, t: z.number().min(0).max(1).optional() }),
  z.strictObject({ kind: z.literal("behind"), of: PlayerIdSchema, m: z.number().positive(), angleDeg: z.number().optional() }),
  z.strictObject({ kind: z.literal("goalSide"), of: PlayerIdSchema, m: z.number().positive() }),
  /** On a line, at a given x (normalized). */
  z.strictObject({ kind: z.literal("onLine"), line: z.enum(["offside", "boxEdge.opp", "halfway"]), at: z.number() }),
]);

export const PlaceSchema = z.union([LandmarkRefSchema, z.strictObject({ relation: RelationSchema }), PSchema]);

export const SpecPlayerSchema = z.strictObject({
  id: PlayerIdSchema,
  team: TeamSchema,
  number: z.number().int().min(1).max(99).optional(),
  role: z.string().max(12).optional(),
  isGK: z.boolean().optional(),
  place: PlaceSchema,
  facing: z.union([z.enum(["ball", "goal.opp", "goal.own"]), z.number()]).optional(),
});

export const SpecRuleSchema = z.strictObject({
  type: z.enum(RULE_TYPES as [string, ...string[]]),
  failKey: FailKeySchema.optional(),
  weight: z.enum(["must", "soft"]).optional(),
  /** Thresholds may be left out; the compiler fills them. */
  params: z.record(z.string(), z.unknown()),
});

export const ScenarioSpecSchema = z.strictObject({
  topic: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  level: LevelSchema,
  difficulty: z.number().int().min(1).max(50),
  ageBand: AgeBandSchema,
  title: LocalizedSchema.optional(),
  players: z.array(SpecPlayerSchema).min(1).max(22),
  ball: z.strictObject({ holder: PlayerIdSchema }),
  camera: z.strictObject({ focus: RectSchema }).optional(),
  task: z.strictObject({
    interaction: InteractionTypeSchema,
    who: z.array(PlayerIdSchema),
    /** One sentence of intent, e.g. "receive between the lines facing forward". */
    intent: z.string().min(1).max(300),
    options: z.array(z.strictObject({ id: z.string().min(1).max(16), place: PlaceSchema })).optional(),
  }),
  rules: z.array(SpecRuleSchema).min(1),
  solutionIntent: z.union([
    z.strictObject({ who: PlayerIdSchema, place: PlaceSchema, facing: z.union([z.enum(["ball", "goal.opp"]), z.number()]).optional() }),
    z.strictObject({ sequence: z.array(PlayerIdSchema).min(2) }),
    z.strictObject({ pick: z.string().min(1) }),
    z.strictObject({ who: PlayerIdSchema, via: z.array(PlaceSchema).min(1) }),
  ]),
  text: LessonTextSchema,
  /** Free-text hints for the endings; the compiler builds the scripts. */
  outcomes: z.strictObject({ success: z.string().max(300).optional(), fail: z.string().max(300).optional() }).optional(),
});

export type Relation = z.infer<typeof RelationSchema>;
export type Place = z.infer<typeof PlaceSchema>;
export type ScenarioSpec = z.infer<typeof ScenarioSpecSchema>;
