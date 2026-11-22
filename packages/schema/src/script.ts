import { z } from "zod";
import { LocalizedSchema, PlayerIdSchema, PointOrRefSchema, PSchema, RectSchema, ZoneSchema } from "./common";

/** When a behaviour runs: only in endings (default), or also in intros. */
const When = z.enum(["outcomes", "always"]).optional();

/** Opponent behaviours. Deterministic, 1/60 s steps. */
export const BehaviourSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("static") }),
  /** speedMps below the target's speed makes the attacker win the race. Default 7 m/s. */
  z.strictObject({ kind: z.literal("follow"), target: PlayerIdSchema, gapM: z.number().min(0), speedMps: z.number().positive().optional(), when: When }),
  z.strictObject({ kind: z.literal("holdLine"), withIds: z.array(PlayerIdSchema).min(1), when: When }),
  z.strictObject({ kind: z.literal("press"), target: PlayerIdSchema, speedMps: z.number().positive(), when: When }),
  z.strictObject({ kind: z.literal("cover"), zone: ZoneSchema, when: When }),
  /**
   * 1v1 / 2v1 defending (D21): waits (covering the pass to `mark`, if given) until the ball carrier
   * `target` comes within `engageM`, then closes him down at `speedMps` and can tackle.
   */
  z.strictObject({
    kind: z.literal("engage"),
    target: PlayerIdSchema,
    engageM: z.number().min(1).max(20).optional(),
    speedMps: z.number().positive().max(8).optional(),
    mark: PlayerIdSchema.optional(),
    when: When,
  }),
]);

const Ms = z.number().int().min(0).max(30_000);

const MoveStep = z.strictObject({
  kind: z.literal("move"),
  who: PlayerIdSchema,
  to: PointOrRefSchema,
  ms: Ms,
  face: z.union([z.number(), z.literal("ball")]).optional(),
});
const RunPathStep = z.strictObject({
  kind: z.literal("run_path"),
  who: PlayerIdSchema,
  path: z.array(PSchema).min(2),
  ms: Ms,
});
const PassStep = z.strictObject({
  kind: z.literal("pass"),
  from: PlayerIdSchema,
  to: z.union([PlayerIdSchema, PSchema]),
  ms: Ms,
  lofted: z.boolean().optional(),
  /** The pass is cut out by this opponent (fail endings). */
  interceptedBy: PlayerIdSchema.optional(),
});
const ShootStep = z.strictObject({
  kind: z.literal("shoot"),
  from: PlayerIdSchema,
  target: z.union([z.literal("goal"), PSchema]),
  ms: Ms,
  result: z.enum(["goal", "save", "wide"]),
});
const RushStep = z.strictObject({ kind: z.literal("rush"), who: PlayerIdSchema, at: PlayerIdSchema, ms: Ms });
const FlagStep = z.strictObject({ kind: z.literal("flag"), reason: z.literal("offside") });
const WaitStep = z.strictObject({ kind: z.literal("wait"), ms: Ms });
/** Replays the child's own answer (their drag, drawn run with its timed pass, or pass sequence). */
const PlayAnswerStep = z.strictObject({ kind: z.literal("play_answer"), ms: Ms.optional() });

// ── Director steps: camera and effects. They never move players. ──

/** Zoom or pan: to an area, to the whole pitch, back to the task camera, or following a player. */
const CameraStep = z.strictObject({
  kind: z.literal("camera"),
  to: z.union([RectSchema, z.strictObject({ preset: z.enum(["pitch", "focus"]) }), z.strictObject({ follow: PlayerIdSchema, widthM: z.number().min(10).max(68).optional() })]),
  ms: Ms,
});
/** Dim everything except an area or some players. `on: null` turns the spotlight off. */
const SpotlightStep = z.strictObject({
  kind: z.literal("spotlight"),
  on: z.union([z.strictObject({ zone: ZoneSchema }), z.strictObject({ players: z.array(PlayerIdSchema).min(1) }), z.null()]),
  dim: z.number().min(0).max(0.9).optional(),
  ms: Ms,
});
const PulseStep = z.strictObject({ kind: z.literal("pulse"), who: z.array(PlayerIdSchema).min(1), ms: Ms });
const RevealStep = z.strictObject({ kind: z.literal("reveal"), zone: ZoneSchema, ms: Ms });
const SlowmoStep = z.strictObject({ kind: z.literal("slowmo"), factor: z.number().min(0.1).max(1), ms: Ms });
const CaptionStep = z.strictObject({ kind: z.literal("caption"), text: LocalizedSchema, ms: Ms });

export const DIRECTOR_KINDS = ["camera", "spotlight", "pulse", "reveal", "slowmo", "caption"] as const;
export type DirectorStep =
  | z.infer<typeof CameraStep>
  | z.infer<typeof SpotlightStep>
  | z.infer<typeof PulseStep>
  | z.infer<typeof RevealStep>
  | z.infer<typeof SlowmoStep>
  | z.infer<typeof CaptionStep>;
export const isDirector = (s: { kind: string }): s is DirectorStep => (DIRECTOR_KINDS as readonly string[]).includes(s.kind);

type GroupStep = { kind: "group"; script: Script };
export type Step =
  | z.infer<typeof MoveStep>
  | z.infer<typeof RunPathStep>
  | z.infer<typeof PassStep>
  | z.infer<typeof ShootStep>
  | z.infer<typeof RushStep>
  | z.infer<typeof FlagStep>
  | z.infer<typeof WaitStep>
  | z.infer<typeof PlayAnswerStep>
  | DirectorStep
  | GroupStep;
export interface Script {
  mode: "sequential" | "parallel";
  steps: Step[];
}

const GroupStep: z.ZodType<GroupStep> = z.strictObject({
  kind: z.literal("group"),
  get script(): z.ZodType<Script> {
    return ScriptSchema;
  },
});

export const StepSchema: z.ZodType<Step> = z.union([
  MoveStep,
  RunPathStep,
  PassStep,
  ShootStep,
  RushStep,
  FlagStep,
  WaitStep,
  PlayAnswerStep,
  CameraStep,
  SpotlightStep,
  PulseStep,
  RevealStep,
  SlowmoStep,
  CaptionStep,
  GroupStep,
]);

export const ScriptSchema: z.ZodType<Script> = z
  .strictObject({
    mode: z.enum(["sequential", "parallel"]),
    get steps() {
      return z.array(StepSchema);
    },
  })
  .meta({ id: "Script", description: "Steps played in order (sequential) or together (parallel)." });

export type Behaviour = z.infer<typeof BehaviourSchema>;
