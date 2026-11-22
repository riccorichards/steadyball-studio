import { z } from "zod";
import { PlayerIdSchema, PSchema } from "./common";

/**
 * What the child did. Sent from the player to the judge, and to host callbacks
 * (onAttempt), so it is part of the contract too.
 */
export const AnswerSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("drag"),
    moves: z.record(PlayerIdSchema, z.strictObject({ at: PSchema, facing: z.number().optional() })),
  }),
  z.strictObject({
    type: z.literal("path"),
    who: PlayerIdSchema,
    /** Raw finger path; the judge smooths it. */
    path: z.array(PSchema).min(1),
  }),
  z.strictObject({ type: z.literal("pass_sequence"), sequence: z.array(PlayerIdSchema) }),
  z.strictObject({ type: z.literal("choose"), pick: z.string().min(1) }),
  z.strictObject({ type: z.literal("tap_target"), pick: z.union([z.string().min(1), PSchema]) }),
  /** Pass into space: where the ball is played. */
  z.strictObject({ type: z.literal("pass_space"), to: PSchema }),
  /** Dribble (D21): the carry drawn from the ball carrier, then the release: a teammate or a spot. */
  z.strictObject({ type: z.literal("dribble"), path: z.array(PSchema).min(1), release: z.union([PlayerIdSchema, PSchema]).optional() }),
]);

export type Answer = z.infer<typeof AnswerSchema>;
