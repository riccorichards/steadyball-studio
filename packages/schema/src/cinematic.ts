import { z } from "zod";

/**
 * The cinematic reel's shot list, `reels/<id>/cinematic.json` (docs/pm/specs/studio-library.md).
 * A reel is a list of beats; each beat names blocks of the library (packages/cinema): a camera
 * shot, zone actions, marks, a play, a title, a caption and a voice line. Beat times follow from
 * the durations; every time inside a beat is in seconds from the beat's start. Every text is a key
 * into the reel's copy.json (ka/en/ru), never words. Whether the names exist (zones, plays, copy
 * keys, voice files) is the check's job (`pnpm check-cinematic`), not the schema's.
 */

/** A spot on the pitch in the page's metres: [mx across from the left touchline, my from OUR goal line]. */
export const SpotSchema = z.tuple([z.number(), z.number()]);
/** What a camera looks at or a pass goes to: a zone id, a named spot ("middle", "their-goal"…), or a spot. */
export const TargetSchema = z.union([z.string().min(1), SpotSchema]);
/** A key into copy.json: a dotted path such as "halfspace" or "ground.thirds.0". */
export const CopyKeySchema = z.string().regex(/^[a-zA-Z][\w-]*(\.[\w-]+)*$/, "a copy.json key such as halfspace or ground.thirds.0");
const Seconds = z.number().nonnegative();
const Hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "a colour such as #FF9A3C");
const Ease = z.string().min(1);

/** One camera pose. `at` may be before 0 or after the beat's end: where the move comes from or
 *  goes to, so the camera is already moving when the beat starts (as one long move cut in). */
export const CamPoseSchema = z.strictObject({
  at: z.number(),
  /** what the camera looks at (default: the shot's `on`, else the middle of the pitch) */
  on: TargetSchema.optional(),
  /** frame this zone: look at its centre from the distance that fits its width */
  frame: z.string().optional(),
  /** how much of the frame's width the framed zone fills (0-1, default 0.7) */
  fill: z.number().positive().max(1).optional(),
  /** move the framed target along the pitch, metres */
  shift: z.number().optional(),
  yaw: z.number().optional(),
  elev: z.number().min(0).max(90).optional(),
  dist: z.number().positive().optional(),
  /** multiply the distance (0.96 = a slow creep in) */
  zoom: z.number().positive().optional(),
  /** the camera rests on this pose (zero velocity) */
  hold: z.boolean().optional(),
});

export const SHOT_TYPES = ["establish", "sweep", "push-in", "low-angle", "top-down", "orbit", "pull-back", "hold"] as const;
export const ShotSchema = z.strictObject({
  type: z.enum(SHOT_TYPES),
  on: TargetSchema.optional(),
  from: TargetSchema.optional(),
  to: TargetSchema.optional(),
  yaw: z.number().optional(),
  /** orbit: the yaw it ends on */
  toYaw: z.number().optional(),
  elev: z.number().min(0).max(90).optional(),
  dist: z.number().positive().optional(),
  /** the poses, when the type's own are not what the beat needs */
  poses: z.array(CamPoseSchema).min(1).optional(),
});

export const ZONE_ACTIONS = ["light", "outline", "halo", "dim", "off", "breathe", "label"] as const;
export const ZoneActionSchema = z.strictObject({
  id: z.string().min(1),
  do: z.enum(ZONE_ACTIONS),
  at: Seconds.default(0),
  /** how long the change takes */
  for: z.number().positive().optional(),
  /** light: grow in from our end over this many seconds */
  grow: z.number().positive().optional(),
  /** light: draw the edge on over this many seconds */
  drawEdge: z.number().positive().optional(),
  /** light: fill strength, 1 = the page's 35% */
  fill: z.number().min(0).max(1.5).optional(),
  /** light: edge opacity (0 = no edge) */
  edge: z.number().min(0).max(1).optional(),
  /** light, halo: the glow's strength */
  halo: z.number().min(0).max(1).optional(),
  /** dim: the level it dims to */
  level: z.number().min(0).max(1).optional(),
  /** breathe: until this beat time (default: the end of the reel's pitch); label: hide at this beat time */
  until: z.number().optional(),
  /** breathe: how deep */
  depth: z.number().min(0).max(1).optional(),
  /** label: the copy key of the words on the plate */
  text: CopyKeySchema.optional(),
  /** label: where the plate stands (default: the zone's centre) */
  spot: SpotSchema.optional(),
  /** label: font px */
  size: z.number().positive().optional(),
  /** a colour other than the zone's own (never red) */
  colour: Hex.optional(),
});

export const MarkSchema = z.discriminatedUnion("mark", [
  /** a line drawn on along the grass: a named edge of the page ("third-line-1"…) or from/to */
  z.strictObject({
    mark: z.literal("line"),
    edge: z.string().optional(),
    from: SpotSchema.optional(),
    to: SpotSchema.optional(),
    at: Seconds.default(0),
    for: z.number().positive().optional(),
    until: z.number().optional(),
    colour: Hex.optional(),
    width: z.number().positive().optional(),
    dash: z.string().optional(),
    ease: Ease.optional(),
  }),
  /** the mystery zone: a big "?" on a plate in the zone's colour */
  z.strictObject({ mark: z.literal("?"), zone: z.string().min(1), at: Seconds.default(0), size: z.number().positive().optional() }),
  /** a word painted flat on the grass */
  z.strictObject({
    mark: z.literal("paint"),
    text: CopyKeySchema,
    spot: SpotSchema,
    at: Seconds.default(0),
    until: z.number().optional(),
    h: z.number().positive().optional(),
    colour: Hex.optional(),
  }),
]);

export const CineRunSchema = z.strictObject({
  to: SpotSchema,
  /** action seconds */
  at: z.number().nonnegative(),
  d: z.number().positive(),
  ease: Ease.optional(),
});
export const CinePlayerSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9][\w-]{0,15}$/, "a short player id such as 8 or their-cb"),
  kit: z.enum(["home", "away", "keeper"]),
  at: SpotSchema,
  runs: z.array(CineRunSchema).optional(),
  /** seconds after the play's own appear time that this player appears */
  delay: z.number().nonnegative().optional(),
  /** a dashed trail behind the player from where his first run starts */
  trail: z.boolean().optional(),
});
const PassTo = z.union([SpotSchema, z.string().min(1)]);
const LineKind = z.enum(["dashed", "zone", "none"]);
export const BallEventSchema = z.discriminatedUnion("type", [
  /** along the grass from a player's foot to a spot or a player */
  z.strictObject({ type: z.literal("pass"), from: z.string(), to: PassTo, at: z.number().nonnegative(), d: z.number().positive(), ease: Ease.optional(), line: LineKind.optional(), foot: SpotSchema.optional() }),
  /** the ball stays at the player's foot while he moves */
  z.strictObject({ type: z.literal("dribble"), by: z.string(), at: z.number().nonnegative(), d: z.number().positive() }),
  /** a short touch to a spot */
  z.strictObject({ type: z.literal("touch"), by: z.string(), to: SpotSchema, at: z.number().nonnegative(), d: z.number().positive(), ease: Ease.optional() }),
  /** a shot to a spot, lifted off the grass by `lift` metres at its highest; `net` metres rolled on into the net */
  z.strictObject({ type: z.literal("shot"), from: z.string(), to: SpotSchema, at: z.number().nonnegative(), d: z.number().positive(), ease: Ease.optional(), lift: z.number().nonnegative().optional(), line: LineKind.optional(), foot: SpotSchema.optional(), net: z.number().nonnegative().optional() }),
]);
export const PlayDefSchema = z.strictObject({
  players: z.array(CinePlayerSchema).min(1),
  ball: z.array(BallEventSchema).optional(),
  /** seconds after the play's own appear time that the ball appears */
  ballDelay: z.number().nonnegative().optional(),
});
export const SlowmoSchema = z.strictObject({ at: Seconds, for: z.number().positive(), speed: z.number().positive().max(1) });
export const PlayRefSchema = z
  .strictObject({
    /** a play of the library ("pitch-map/half-space") */
    id: z.string().optional(),
    /** or the play written here */
    def: PlayDefSchema.optional(),
    /** beat seconds the action starts */
    at: Seconds.default(0),
    /** beat seconds the players appear and leave (default 0.2 and the beat's end) */
    show: z.number().optional(),
    hide: z.number().optional(),
    /** the zone whose colour a "zone" pass line takes */
    zone: z.string().optional(),
    slowmo: z.union([SlowmoSchema, z.array(SlowmoSchema)]).optional(),
  })
  .refine((p) => !!p.id !== !!p.def, "a play has an id (from the library) or a def (written here), not both");

export const TitleSchema = z.union([
  CopyKeySchema,
  z.strictObject({
    key: CopyKeySchema,
    /** card: label + two big lines (+ sub); zone: the label as one big word on a bar */
    style: z.enum(["card", "zone"]).optional(),
    /** the bar's colour: a zone's, or "thirds" (the three colours) */
    zone: z.string().optional(),
    at: Seconds.optional(),
    until: z.number().optional(),
  }),
]);
export const CaptionSchema = z.union([
  CopyKeySchema,
  z.strictObject({ key: CopyKeySchema, at: Seconds.optional(), until: z.number().optional() }),
]);
export const VoiceSchema = z.strictObject({
  /** the copy key, and the voice file assets/voice/<reel id>/<line>.<lang>.m4a */
  line: CopyKeySchema,
  at: Seconds.optional(),
  style: z.enum(["calm", "lively"]).optional(),
});

export const BRANDS = ["hook", "endcard", "next-part"] as const;
export const CinematicBeatSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9][\w-]{0,31}$/, "a short beat id such as hook or half-space"),
  d: z.number().positive(),
  brand: z.enum(BRANDS).optional(),
  shot: ShotSchema.optional(),
  zones: z.array(ZoneActionSchema).optional(),
  marks: z.array(MarkSchema).optional(),
  play: PlayRefSchema.optional(),
  title: TitleSchema.optional(),
  caption: CaptionSchema.optional(),
  voice: VoiceSchema.optional(),
});

export const CinematicSchema = z.strictObject({
  kind: z.literal("cinematic"),
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/),
  series: z.string().min(1),
  page: z.string().min(1),
  copy: z.string().default("copy.json"),
  /** this file rebuilds some key moments of a reel only (a library test): the series length is not checked */
  excerpt: z.boolean().optional(),
  beats: z.array(CinematicBeatSchema).min(1),
});

export type Spot = z.infer<typeof SpotSchema>;
export type Target = z.infer<typeof TargetSchema>;
export type CamPose = z.infer<typeof CamPoseSchema>;
export type Shot = z.infer<typeof ShotSchema>;
export type ZoneAction = z.infer<typeof ZoneActionSchema>;
export type Mark = z.infer<typeof MarkSchema>;
export type PlayerDef = z.infer<typeof CinePlayerSchema>;
export type BallEvent = z.infer<typeof BallEventSchema>;
export type PlayDef = z.infer<typeof PlayDefSchema>;
export type PlayRef = z.infer<typeof PlayRefSchema>;
export type Slowmo = z.infer<typeof SlowmoSchema>;
export type Title = z.infer<typeof TitleSchema>;
export type Caption = z.infer<typeof CaptionSchema>;
export type Voice = z.infer<typeof VoiceSchema>;
export type CinematicBeat = z.infer<typeof CinematicBeatSchema>;
export type Cinematic = z.infer<typeof CinematicSchema>;

export interface CinematicIssue {
  path: string;
  message: string;
}
/** Parse a shot list: the file with its defaults filled in, or every schema issue with its path. */
export function parseCinematic(raw: unknown): { ok: true; value: Cinematic } | { ok: false; issues: CinematicIssue[] } {
  const r = CinematicSchema.safeParse(raw);
  if (r.success) return { ok: true, value: r.data };
  return {
    ok: false,
    issues: r.error.issues.map((i) => ({ path: i.path.map((p) => (typeof p === "number" ? `[${p}]` : `.${String(p)}`)).join("").replace(/^\./, ""), message: i.message })),
  };
}
