import { z } from "zod";
import { AgeBandSchema, LevelSchema, LocalizedSchema, PlayerIdSchema } from "./common";
import { InteractionSchema, LessonTextSchema, SceneSchema, SolutionSchema } from "./lesson";
import { RuleSchema } from "./rules";
import { SCHEMA_VERSION } from "./lesson";

/**
 * D11: a template is a saved starting point — an example scene with the interaction,
 * rules and text skeleton already set. Slots name the roles in the example scene
 * ("receiver" → h8) so the Studio can map them onto the coach's own players.
 */
export const TemplateSchema = z.strictObject({
  schemaVersion: z.literal(SCHEMA_VERSION),
  kind: z.literal("template"),
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{1,63}$/),
  name: LocalizedSchema,
  description: LocalizedSchema.optional(),
  topic: z.string().regex(/^[a-z0-9][a-z0-9-]*$/).optional(),
  level: LevelSchema.optional(),
  ageBand: AgeBandSchema.optional(),
  slots: z.record(
    z.string().regex(/^[a-z][a-zA-Z0-9]{0,23}$/, "slot names like receiver or presser"),
    z.strictObject({ player: PlayerIdSchema, label: LocalizedSchema.optional() }),
  ),
  scene: SceneSchema,
  interaction: InteractionSchema,
  rules: z.array(RuleSchema).min(1),
  solution: SolutionSchema.optional(),
  text: LessonTextSchema.partial().optional(),
});

export type Template = z.infer<typeof TemplateSchema>;
