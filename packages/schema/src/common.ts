import { z } from "zod";

/** Normalized point. Range is checked by the checker (off-pitch), not here. */
export const PSchema = z.strictObject({ x: z.number(), y: z.number() });

export const RectSchema = z.strictObject({
  x0: z.number(),
  x1: z.number(),
  y0: z.number(),
  y1: z.number(),
});

/** Short, stable player id such as "h8" or "a4". "ball" is reserved. */
export const PlayerIdSchema = z
  .string()
  .regex(/^[a-z][a-z0-9_]{0,15}$/, "Player ids are short lowercase ids like h8 or a4")
  .refine((s) => s !== "ball", '"ball" is reserved');

export const FailKeySchema = z.string().regex(/^[a-zA-Z][a-zA-Z0-9_]{0,31}$/, "failKey: letters, digits, _");

export const TeamSchema = z.enum(["home", "away"]);

/** Static landmark or dynamic area id, e.g. "box.opp", "coverShadow(a6)". Checked against geometry later. */
export const LandmarkIdSchema = z.string().min(1).max(64);

/** D7: offset in metres. `resolvedAt` is written by the compiler so exported JSON always has numbers. */
export const LandmarkRefSchema = z.strictObject({
  landmark: LandmarkIdSchema,
  offset: z.strictObject({ dmx: z.number(), dmy: z.number() }).optional(),
  resolvedAt: PSchema.optional(),
});

export const PointOrRefSchema = z.union([PSchema, LandmarkRefSchema]);

/** A zone is either a landmark id or an explicit rectangle. */
export const ZoneSchema = z.union([LandmarkIdSchema, RectSchema]);

/** Plain per-language strings. ka is required for publishing; the checker enforces it. */
export const LocalizedSchema = z.record(z.string().regex(/^[a-z]{2}(-[A-Z]{2})?$/, "language code like ka or en"), z.string());

export const LevelSchema = z.enum(["recognize", "decide", "execute", "defend", "game-speed"]);
export const AgeBandSchema = z.enum(["9-10", "11-13"]);
export const PositionSchema = z.enum(["GK", "DEF", "MID", "ATT"]);
/** How much the screen helps (D20): full = guided practice, some = challenge, none = puzzle. */
export const AssistSchema = z.enum(["full", "some", "none"]);
export const LessonStatusSchema = z.enum(["draft", "review", "approved", "archived"]);

export type P = z.infer<typeof PSchema>;
export type Rect = z.infer<typeof RectSchema>;
export type LandmarkRef = z.infer<typeof LandmarkRefSchema>;
export type PointOrRef = z.infer<typeof PointOrRefSchema>;
export type Zone = z.infer<typeof ZoneSchema>;
export type Localized = z.infer<typeof LocalizedSchema>;
export type Level = z.infer<typeof LevelSchema>;
export type AgeBand = z.infer<typeof AgeBandSchema>;
export type LessonStatus = z.infer<typeof LessonStatusSchema>;
export type Assist = z.infer<typeof AssistSchema>;
