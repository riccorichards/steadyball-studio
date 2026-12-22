import { z } from "zod";
import {
  AssistSchema,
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
  /** Vision cones (D22): our outfield players (default), only the child's player, or none. */
  vision: z.enum(["attackers", "child", "none"]).optional(),
});

export const InteractionTypeSchema = z.enum(["drag", "path", "pass_sequence", "choose", "tap_target", "pass_space", "dribble"]);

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
  /** drag: the most players the child may move (puzzles). */
  maxMoves: z.number().int().min(1).max(11).optional(),
  /** pass_space: the pass the child plays. Ground pass by default. */
  pass: z
    .strictObject({
      lofted: z.boolean().optional(),
      /** Ball speed (default 20 m/s on the ground, 13 m/s lofted). */
      speedMps: z.number().positive().optional(),
      /** Longest pass allowed (default 45 m). */
      maxLengthM: z.number().positive().optional(),
    })
    .optional(),
  /** dribble: the carry and what happens at its end. */
  dribble: z
    .strictObject({
      /** Longest carry (default 25 m). */
      maxLengthM: z.number().positive().max(60).optional(),
      /** Speed with the ball (default 5.5 m/s). */
      speedMps: z.number().min(2).max(7).optional(),
      /** At the end of the carry: keep the ball (none, default), pass to a teammate (player) or into space. */
      release: z.enum(["none", "player", "space"]).optional(),
      /** release player: the teammates the child may pass to. */
      to: z.array(PlayerIdSchema).optional(),
    })
    .optional(),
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
  /** pass_space answer: where the ball is played. */
  passTo: PSchema.optional(),
  /** dribble answer: the release at the end of the carry (a teammate or a spot). The carry is moves[carrier].path. */
  release: z.union([PlayerIdSchema, PSchema]).optional(),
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

/**
 * Hint ladder: after N wrong tries in a stage, show more help.
 * The highest level reached applies; each level reached costs 25 % of the XP (floor 25 %).
 */
export const HintSchema = z.strictObject({
  afterWrong: z.number().int().min(1).max(10),
  text: LocalizedSchema.optional(),
  /** Outline the zones of this stage's in_zone rules. */
  showZones: z.boolean().optional(),
  /** Extra areas to outline. */
  reveal: z.array(z.union([LandmarkIdSchema, RectSchema])).optional(),
  /** Players who glow. */
  pulse: z.array(PlayerIdSchema).optional(),
  /** Dim everything except an area or some players. */
  spotlight: z.union([z.strictObject({ zone: z.union([LandmarkIdSchema, RectSchema]) }), z.strictObject({ players: z.array(PlayerIdSchema).min(1) })]).optional(),
  /** Animate the right movement as a ghost. */
  ghost: z.boolean().optional(),
});

export const MAX_STAGES = 5;

/** Opponents react to the child's moves for `ms` before the answer is judged (drag tasks). */
export const ReactionSchema = z.strictObject({ ms: z.number().int().min(200).max(4000) });

export const OutcomesSchema = z.strictObject({
  success: ScriptSchema,
  /** One script for every failure, or one per failKey; the key "default" is the fallback. */
  fail: z.union([ScriptSchema, z.record(z.string().min(1), ScriptSchema)]),
});

/** Text for one stage. The lesson line belongs to the whole lesson. */
export const StageTextSchema = LessonTextSchema.omit({ lessonLine: true });

/**
 * Stage 2, 3…: starts where the previous stage's success ending finished
 * (from the stored solution), plays its own intro, then freezes for its own task.
 */
export const StageSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,31}$/, "stage id slug like run-in-behind"),
  /** The task camera for this stage. */
  camera: z.strictObject({ focus: RectSchema }),
  overlays: z.array(OverlayRefSchema).optional(),
  intro: ScriptSchema,
  interaction: InteractionSchema,
  rules: z.array(RuleSchema).min(1),
  solution: SolutionSchema,
  outcomes: OutcomesSchema,
  text: StageTextSchema,
  hints: z.array(HintSchema).max(5).optional(),
  timing: z.strictObject({ timeLimitMs: z.number().int().positive().optional() }).optional(),
  assist: AssistSchema.optional(),
  reaction: ReactionSchema.optional(),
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
  /** Hint ladder for the first stage. */
  hints: z.array(HintSchema).max(5).optional(),
  /** How much the screen helps in stage 1 (default full). */
  assist: AssistSchema.optional(),
  /** Opponents react to the child's moves before judging (stage 1). */
  reaction: ReactionSchema.optional(),
  /** Stages after the first (the top-level task is stage 1). */
  stages: z.array(StageSchema).max(MAX_STAGES - 1).optional(),
  /** Plays after the last stage is solved: the cinematic ending. */
  finale: ScriptSchema.optional(),
  /**
   * The app's puzzle file (schemaVersion 2) this lesson was opened from (D24). The Studio edits the
   * lesson and writes the changes back into this file, so what it can't show is never lost.
   */
  app: z.record(z.string(), z.unknown()).optional(),
});

export type Lesson = z.infer<typeof LessonSchema>;
export type LessonMeta = z.infer<typeof LessonMetaSchema>;
export type Player = z.infer<typeof PlayerSchema>;
export type Scene = z.infer<typeof SceneSchema>;
export type Interaction = z.infer<typeof InteractionSchema>;
export type InteractionType = z.infer<typeof InteractionTypeSchema>;
export type Solution = z.infer<typeof SolutionSchema>;
export type LessonText = z.infer<typeof LessonTextSchema>;
export type Stage = z.infer<typeof StageSchema>;
export type Hint = z.infer<typeof HintSchema>;
