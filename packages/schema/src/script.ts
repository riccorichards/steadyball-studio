import { z } from "zod";
import { PlayerIdSchema, PointOrRefSchema, PSchema, ZoneSchema } from "./common";

/** Opponent behaviours, used during outcome scripts. Deterministic, 1/60 s steps. */
export const BehaviourSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("static") }),
  z.strictObject({ kind: z.literal("follow"), target: PlayerIdSchema, gapM: z.number().min(0) }),
  z.strictObject({ kind: z.literal("holdLine"), withIds: z.array(PlayerIdSchema).min(1) }),
  z.strictObject({ kind: z.literal("press"), target: PlayerIdSchema, speedMps: z.number().positive() }),
  z.strictObject({ kind: z.literal("cover"), zone: ZoneSchema }),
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
