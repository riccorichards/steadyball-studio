import { z } from "zod";
import { BallEventSchema, CamPoseSchema, CinePlayerSchema, CineRunSchema, FocusSchema, SpotSchema } from "./cinematic";

/**
 * A recorded play, `playbook/plays/<topic>/<name>.json` (docs/pm/specs/playbook-recorder.md): the
 * start position, named takes and optional rules. Each take is in the cinema library's play format
 * (runs per player, ball events), so a shot list uses it by name: "play": "<topic>/<name>#<take>".
 * Spots are page metres [mx from the left touchline, my from our goal line]; we attack up. Times are
 * the take's action seconds (0 = the take starts from the start position).
 */

export const PlayIdSchema = CinePlayerSchema.shape.id;
/** One player at the start: id, team, shirt number, kit (default: the team's; "keeper" for a keeper). */
export const PlayStartPlayerSchema = z.strictObject({
  id: PlayIdSchema,
  team: z.enum(["home", "away"]),
  number: z.number().int().min(1).max(99).optional(),
  kit: z.enum(["home", "away", "keeper"]).optional(),
  at: SpotSchema,
});
/** A suggested camera: a pose with no time (it holds). */
export const PlayCameraSchema = CamPoseSchema.omit({ at: true, hold: true });
export const PLAY_TAKE_KINDS = ["wrong", "right", "extra"] as const;
export const TakeNameSchema = z.string().regex(/^[a-z0-9][\w-]{0,31}$/, "a short take name such as wrong, right or wing");

/**
 * A drawing on a take (docs/pm/specs/reel-director.md, phase 2): shown from `in` to `out` (the
 * take's action seconds), in a colour of the palette: "accent" (the reel's, the default), "red"
 * (wrong), "green" (right) or a zone colour role of the page ("half", "gap"…; check-play checks the
 * name). Players are named by id; `check-play` checks they exist, the times and the pitch.
 */
const DrawBase = {
  /** unique in the take; a later shot list keeps only some by id */
  id: z.string().regex(/^[a-z0-9][\w-]{0,31}$/, "a short id such as box1"),
  in: z.number().nonnegative(),
  out: z.number().positive(),
  colour: z.string().regex(/^[a-z][a-z0-9-]*$/, "accent, red, green or a zone colour role").optional(),
};
const Pid = z.string().min(1);
export const PLAY_DRAWING_TYPES = ["box", "offside", "run", "pass", "spotlight", "question", "label"] as const;
export const PlayDrawingSchema = z.discriminatedUnion("type", [
  /** a space box: a shape on the grass (page metres, a rectangle is 4 points), or pinned between two
   *  players: then each point is [u, v] in their frame (u: 0 at `pin[0]`, 1 at `pin[1]`; v: metres to
   *  the left of the line from pin[0] to pin[1]), so the box moves and stretches with them */
  z.strictObject({ type: z.literal("box"), points: z.array(SpotSchema).min(3).max(24), pin: z.tuple([Pid, Pid]).optional(), ...DrawBase }),
  /** the offside line: follows their last outfield player, or fixed at `my` */
  z.strictObject({ type: z.literal("offside"), my: z.number().optional(), ...DrawBase }),
  /** a run arrow: a free curve (`points`), or a player's recorded run (`player` and `run`, 1 = his first) */
  z.strictObject({ type: z.literal("run"), points: z.array(SpotSchema).min(2).max(64).optional(), player: Pid.optional(), run: z.number().int().min(1).optional(), ...DrawBase }),
  /** a dashed pass line from a player to a spot; `curve`: metres it bends to the left (0 or none: straight) */
  z.strictObject({ type: z.literal("pass"), from: Pid, to: SpotSchema, curve: z.number().optional(), ...DrawBase }),
  /** a ring on a player; `tag`: with his number */
  z.strictObject({ type: z.literal("spotlight"), player: Pid, tag: z.boolean().optional(), ...DrawBase }),
  /** the "?" bubble over a player */
  z.strictObject({ type: z.literal("question"), player: Pid, ...DrawBase }),
  /** a short label (1-3 words) at a spot; later a copy key */
  z.strictObject({ type: z.literal("label"), at: SpotSchema, text: z.string().trim().min(1).max(24).regex(/^\S+(\s\S+){0,2}$/, "1-3 words"), ...DrawBase }),
]);
export type PlayDrawing = z.infer<typeof PlayDrawingSchema>;
export const PlayDrawingsSchema = z.array(PlayDrawingSchema).superRefine((ds, ctx) => {
  const seen = new Set<string>();
  ds.forEach((d, i) => {
    if (d.out <= d.in) ctx.addIssue({ code: "custom", path: [i, "out"], message: "out must be after in" });
    if (seen.has(d.id)) ctx.addIssue({ code: "custom", path: [i, "id"], message: `two drawings are "${d.id}"` });
    seen.add(d.id);
    if (d.type === "run" && !d.points === !d.player) ctx.addIssue({ code: "custom", path: [i], message: "a run arrow has either points (a free curve) or a player (his recorded run)" });
    if (d.type === "run" && d.player && d.run == null) ctx.addIssue({ code: "custom", path: [i, "run"], message: "which of his runs (1 = his first)" });
  });
});

export const PlayTakeSchema = z.strictObject({
  /** wrong: must break at least one rule; right: must keep them all; extra: not judged.
   *  Default: from the name (wrong, right; any other name is an extra). */
  kind: z.enum(PLAY_TAKE_KINDS).optional(),
  /** each player's runs, in order (players not named here stand still) */
  runs: z.record(PlayIdSchema, z.array(CineRunSchema)).optional(),
  ball: z.array(BallEventSchema).optional(),
  ballDelay: z.number().nonnegative().optional(),
  /** play the take this much faster (0.8 = slower): every time is divided by it */
  speed: z.number().positive().max(4).optional(),
  /** the camera the take is meant to be seen from (default: the play's) */
  camera: PlayCameraSchema.optional(),
  /** what the take is about (as a shot list's focus): only these players (and the ball and marks,
   *  when named) count for the safe area and the lane-edge rule; a shot list's part takes it as its
   *  focus unless it sets its own. No focus: everything counts. */
  focus: FocusSchema.optional(),
  /** a line on what the take shows */
  note: z.string().optional(),
  /** the drawings on the take (reel director phase 2) */
  drawings: PlayDrawingsSchema.optional(),
});

/** Who or where a rule measures: a player id, "ball", or a spot. */
const Who = z.union([z.string().min(1), SpotSchema]);
/** Action seconds of the take, or "end" (when its last run or ball event ends). */
const When = z.union([z.number().nonnegative(), z.literal("end")]);
const Team = z.enum(["home", "away"]);
const RuleBase = { at: When, /** what the rule means, in a line (shown when it fails) */ note: z.string().optional() };
export const PlayRuleSchema = z.discriminatedUnion("type", [
  /** how many of a team stand in a page zone */
  z.strictObject({ type: z.literal("count_in_zone"), zone: z.string().min(1), team: Team, min: z.number().int().nonnegative().optional(), max: z.number().int().nonnegative().optional(), ...RuleBase }),
  /** no opponent within `width` metres of the line from -> to (the passer's opponents; from the ball or a spot: away) */
  z.strictObject({ type: z.literal("lane_open"), from: Who, to: Who, width: z.number().positive().optional(), against: Team.optional(), ...RuleBase }),
  /** `player` is in `by`'s cover shadow: `by` stands on the line from `from` (default: the ball) to him, within `width` metres */
  z.strictObject({ type: z.literal("in_shadow"), player: z.string().min(1), by: z.string().min(1), from: Who.optional(), width: z.number().positive().optional(), ...RuleBase }),
  /** the gap between two players, in metres */
  z.strictObject({ type: z.literal("gap_width"), between: z.tuple([Who, Who]), min: z.number().nonnegative().optional(), max: z.number().nonnegative().optional(), ...RuleBase }),
  z.strictObject({ type: z.literal("min_distance"), a: Who, b: Who, m: z.number().nonnegative(), ...RuleBase }),
  z.strictObject({ type: z.literal("max_distance"), a: Who, b: Who, m: z.number().nonnegative(), ...RuleBase }),
]);
export const PLAY_RULE_TYPES = ["count_in_zone", "lane_open", "in_shadow", "gap_width", "min_distance", "max_distance"] as const;

export const PlayFileSchema = z.strictObject({
  kind: z.literal("play"),
  start: z.strictObject({
    players: z.array(PlayStartPlayerSchema).min(1),
    /** where the ball lies at the start (the editor's; a take's ball events say where it goes) */
    ball: SpotSchema.optional(),
  }),
  takes: z.record(TakeNameSchema, PlayTakeSchema),
  rules: z.array(PlayRuleSchema).optional(),
  /** the camera the play is meant to be seen from (the safe-area check) */
  camera: PlayCameraSchema.optional(),
  meta: z
    .strictObject({
      /** who recorded it, and when (YYYY-MM-DD) */
      by: z.string().optional(),
      date: z.string().optional(),
      /** the page zone it teaches */
      zone: z.string().optional(),
      note: z.string().optional(),
    })
    .optional(),
});

export type PlayStartPlayer = z.infer<typeof PlayStartPlayerSchema>;
export type PlayTake = z.infer<typeof PlayTakeSchema>;
export type PlayRule = z.infer<typeof PlayRuleSchema>;
export type PlayCamera = z.infer<typeof PlayCameraSchema>;
export type PlayFile = z.infer<typeof PlayFileSchema>;

/** Parse a play file: the file, or every schema issue with its path. */
export function parsePlayFile(raw: unknown): { ok: true; value: PlayFile } | { ok: false; issues: { path: string; message: string }[] } {
  const r = PlayFileSchema.safeParse(raw);
  if (r.success) return { ok: true, value: r.data };
  return {
    ok: false,
    issues: r.error.issues.map((i) => ({ path: i.path.map((p) => (typeof p === "number" ? `[${p}]` : `.${String(p)}`)).join("").replace(/^\./, ""), message: i.message })),
  };
}
