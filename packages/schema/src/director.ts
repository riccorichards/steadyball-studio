import { z } from "zod";
import { TakeNameSchema } from "./playfile";

/**
 * A reel's director file, `reels/<id>/director.json` (docs/pm/specs/reel-director.md, phase 4): the
 * vision (topic, what kids learn, the hook question, a famous player), the takes of one play in the
 * order the reel shows them, and timed notes on those takes with camera tags. It names the play
 * file (`playbook/plays/<play>.json`). Note times are the take's action seconds, like drawings.
 *
 * The schema is the shape only: a half-filled file (an empty topic, a note with no words yet) still
 * parses, so the Studio can save work in progress; `pnpm check-director` says what is missing.
 */

export const PlayNameSchema = z.string().regex(/^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*$/, "a play name <topic>/<name>, e.g. half-space/sweet-spot");
export const ReelIdSchema = z.string().regex(/^[a-z0-9][a-z0-9-]*$/, "a reel id: small letters, digits and dashes, e.g. half-space-01-sweet-spot");

/** the camera tags, in the order the Studio shows their buttons */
export const DIRECTOR_TAG_TYPES = ["slowmo", "freeze", "rewind", "closeup", "follow", "wide"] as const;
export type DirectorTagType = (typeof DIRECTOR_TAG_TYPES)[number];
const Pid = z.string().min(1);
export const DirectorTagSchema = z.discriminatedUnion("type", [
  /** slow motion from the note's moment */
  z.strictObject({ type: z.literal("slowmo") }),
  /** freeze the frame at the note's moment */
  z.strictObject({ type: z.literal("freeze") }),
  /** rewind to the note's moment (and play it again) */
  z.strictObject({ type: z.literal("rewind") }),
  /** close-up on a player (his id in the play's start) */
  z.strictObject({ type: z.literal("closeup"), player: Pid }),
  /** the camera follows a player */
  z.strictObject({ type: z.literal("follow"), player: Pid }),
  /** the wide view (the whole shape) */
  z.strictObject({ type: z.literal("wide") }),
]);
export type DirectorTag = z.infer<typeof DirectorTagSchema>;

export const DirectorNoteSchema = z.strictObject({
  /** unique in the file: n1, n2… */
  id: z.string().regex(/^[a-z0-9][\w-]{0,31}$/, "a short id such as n1"),
  /** the take it is on */
  take: TakeNameSchema,
  /** the take's action seconds */
  at: z.number().nonnegative(),
  /** what happens and why, e.g. "9 drops, 4 follows, space opens behind for 10" */
  text: z.string().max(400),
  tags: z.array(DirectorTagSchema).optional(),
});
export type DirectorNote = z.infer<typeof DirectorNoteSchema>;

export const DirectorVisionSchema = z.strictObject({
  /** the reel's title */
  topic: z.string(),
  /** what kids should learn, in one sentence */
  learn: z.string(),
  /** the hook question */
  hook: z.string(),
  /** a famous player (optional) */
  famous: z.string().optional(),
  /** the series the reel belongs to (draft-reel, phase 5): it sets the page and the length range; default pitch-map */
  series: z.enum(["pitch-map", "half-space", "box-to-box", "channels"]).optional(),
  /** the reel's accent colour (draft-reel): a colour role of the page ("gap") or a hex; default the library's */
  accent: z.string().regex(/^(#[0-9a-fA-F]{6}|[a-z][a-z0-9-]*)$/, "a colour role such as gap, or a hex such as #FF7AC6").optional(),
});
export type DirectorVision = z.infer<typeof DirectorVisionSchema>;

export const DirectorFileSchema = z.strictObject({
  kind: z.literal("director"),
  /** the play file, playbook/plays/<play>.json */
  play: PlayNameSchema,
  vision: DirectorVisionSchema,
  /** the takes to use, in the reel's order (e.g. wrong, then right) */
  takes: z.array(TakeNameSchema),
  notes: z.array(DirectorNoteSchema),
});
export type DirectorFile = z.infer<typeof DirectorFileSchema>;

/** Parse a director file: the file, or every schema issue with its path. */
export function parseDirectorFile(raw: unknown): { ok: true; value: DirectorFile } | { ok: false; issues: { path: string; message: string }[] } {
  const r = DirectorFileSchema.safeParse(raw);
  if (r.success) return { ok: true, value: r.data };
  return {
    ok: false,
    issues: r.error.issues.map((i) => ({ path: i.path.map((p) => (typeof p === "number" ? `[${p}]` : `.${String(p)}`)).join("").replace(/^\./, ""), message: i.message })),
  };
}
