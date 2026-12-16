import { z } from "zod";

/**
 * The cinematic reel's shot list, `reels/<id>/cinematic.json` (docs/pm/specs/studio-library.md).
 * A reel is a list of beats; each beat names blocks of the library (packages/cinema): a camera
 * shot, zone actions, marks, a play, a title, a caption and a voice line. Beat times follow from
 * the durations; every time inside a beat is in seconds from the beat's start. Every text is a key
 * into the reel's copy.json (ka/en/ru, and tr when the reel has it), never words. Whether the names
 * exist (zones, plays, copy keys, voice files) is the check's job (`pnpm check-cinematic`), not the schema's.
 */

/** The languages of a cinematic reel. ka, en and ru are in every reel; tr only when copy.json has a `tr` block. */
export const CINE_LANGS = ["ka", "en", "ru", "tr"] as const;
export type CineLang = (typeof CINE_LANGS)[number];
export const REQUIRED_LANGS: readonly CineLang[] = ["ka", "en", "ru"];
export const OPTIONAL_LANGS: readonly CineLang[] = ["tr"];
export const isCineLang = (s: string): s is CineLang => (CINE_LANGS as readonly string[]).includes(s);
/** The languages a reel's copy.json carries: ka, en, ru, and each optional language whose block is there. */
export function cineLangs(copy: Record<string, unknown>): CineLang[] {
  return CINE_LANGS.filter((l) => REQUIRED_LANGS.includes(l) || (!!copy[l] && typeof copy[l] === "object"));
}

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

export const SHOT_TYPES = ["establish", "sweep", "push-in", "low-angle", "top-down", "orbit", "pull-back", "hold", "follow"] as const;
export const ShotSchema = z.strictObject({
  type: z.enum(SHOT_TYPES),
  on: TargetSchema.optional(),
  /** follow: the id of the player (in this beat's play) the camera stays close on */
  player: z.string().min(1).optional(),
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
  /** the loss: a red ring on the grass around a spot, and a red flash over the picture */
  z.strictObject({ mark: z.literal("ring"), spot: SpotSchema, at: Seconds.default(0), until: z.number().optional(), r: z.number().positive().optional(), flash: z.boolean().optional() }),
  /** the right way: a green tick on the grass at a spot */
  z.strictObject({ mark: z.literal("tick"), spot: SpotSchema, at: Seconds.default(0), until: z.number().optional(), size: z.number().positive().optional() }),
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
  /** a glowing ring on the grass under one player of the beat's play that follows him; label: a small tag above him (a copy key) */
  z.strictObject({ mark: z.literal("spotlight"), player: z.string().min(1), at: Seconds.default(0), until: z.number().optional(), label: CopyKeySchema.optional(), r: z.number().positive().optional() }),
  /** a plate counting the metres a player of the beat's play runs from `at` (from + his path), and the seconds with time */
  z.strictObject({ mark: z.literal("counter"), player: z.string().min(1), at: Seconds.default(0), until: z.number().optional(), from: z.number().nonnegative().optional(), unit: z.literal("m").optional(), time: z.boolean().optional() }),
  /** the ball goes in: a white flash, a short camera shake and the crowd */
  z.strictObject({ mark: z.literal("goal"), at: Seconds.default(0) }),
  /** a pill in the reel's accent under the corner logo ("REASON 1/3", text = copy key); a new chip replaces the one on screen */
  z.strictObject({ mark: z.literal("chip"), text: CopyKeySchema, at: Seconds.default(0), until: z.number().optional() }),
  /** a "?" bubble in the reel's accent above one player of the beat's play, following him */
  z.strictObject({ mark: z.literal("doubt"), player: z.string().min(1), at: Seconds.default(0), until: z.number().optional() }),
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
  z.strictObject({ type: z.literal("pass"), from: z.string(), to: PassTo, at: z.number().nonnegative(), d: z.number().positive(), ease: Ease.optional(), line: LineKind.optional(), lineWidth: z.number().positive().optional(), foot: SpotSchema.optional() }),
  /** the ball stays at the player's foot while he moves: 0.6 m ahead of him, or at `foot` (an offset),
   *  where he will be `lead` seconds later; with `to`, it runs from where it is to that spot instead */
  z.strictObject({ type: z.literal("dribble"), by: z.string(), at: z.number().nonnegative(), d: z.number().positive(), to: SpotSchema.optional(), ease: Ease.optional(), foot: SpotSchema.optional(), lead: z.number().nonnegative().optional() }),
  /** a short touch to a spot */
  z.strictObject({ type: z.literal("touch"), by: z.string(), to: SpotSchema, at: z.number().nonnegative(), d: z.number().positive(), ease: Ease.optional() }),
  /** a shot to a spot, lifted off the grass by `lift` metres at its highest; `net` metres rolled on into the net */
  z.strictObject({ type: z.literal("shot"), from: z.string(), to: SpotSchema, at: z.number().nonnegative(), d: z.number().positive(), ease: Ease.optional(), lift: z.number().nonnegative().optional(), line: LineKind.optional(), lineWidth: z.number().positive().optional(), foot: SpotSchema.optional(), net: z.number().nonnegative().optional(), netFor: z.number().positive().optional() }),
]);
export const PlayDefSchema = z.strictObject({
  players: z.array(CinePlayerSchema).min(1),
  ball: z.array(BallEventSchema).optional(),
  /** seconds after the play's own appear time that the ball appears */
  ballDelay: z.number().nonnegative().optional(),
});
/** What a beat (or a play part) is about: only these drawings, and every text, plate, "?" and brand
 *  block, must stay inside the social safe area; the other players, the ball and the marks may run
 *  under the platforms' buttons (specs/platform-targets.md rule 2). No focus: every drawing is key. */
export const FocusSchema = z.strictObject({
  /** the play's player ids the beat is about */
  players: z.array(z.string().min(1)).optional(),
  /** the ball is what the beat is about */
  ball: z.boolean().optional(),
  /** the beat's red rings and green ticks are what it is about */
  marks: z.boolean().optional(),
});

/** A window of the play's clock at another speed (beat seconds): under 1 is slow motion (the edges
 *  darken), over 1 catches up. */
export const SlowmoSchema = z.strictObject({ at: Seconds, for: z.number().positive(), speed: z.number().positive().max(4) });
/** The play stands still (beat seconds). */
export const FreezeSchema = z.strictObject({ at: Seconds, for: z.number().positive() });
/** The play runs back to action second `to` (default 0) over `for` seconds, with the rewind look. */
export const RewindSchema = z.strictObject({ at: Seconds, for: z.number().positive(), to: z.number().nonnegative().optional() });
const TimeControls = {
  slowmo: z.union([SlowmoSchema, z.array(SlowmoSchema)]).optional(),
  freeze: z.union([FreezeSchema, z.array(FreezeSchema)]).optional(),
  rewind: RewindSchema.optional(),
};
/**
 * A drawing on a play (docs/pm/specs/reel-director.md, phase 3): a recorded take's drawings, inlined
 * by the shot list's loader (`draw`), or written here. Times are the play's action seconds (`in`,
 * `out`), so slow motion, a freeze and a rewind move them with the play. Players are ids of the play;
 * `colour` is a palette name ("accent" = the reel's, "red", "green" or a zone colour role).
 */
const DrawId = z.string().regex(/^[a-z0-9][\w-]{0,31}$/, "a short id such as box1");
const CineDrawBase = { id: DrawId, in: z.number().nonnegative(), out: z.number().positive(), colour: z.string().regex(/^[a-z][a-z0-9-]*$/).optional() };
export const CineDrawingSchema = z.discriminatedUnion("type", [
  /** a glowing space box: page metres, or [u, v] between the two `pin` players (it moves with them); `label`: a copy key on its plate */
  z.strictObject({ type: z.literal("box"), points: z.array(SpotSchema).min(3).max(24), pin: z.tuple([z.string().min(1), z.string().min(1)]).optional(), label: CopyKeySchema.optional(), ...CineDrawBase }),
  /** the offside line across the pitch: at their last outfield player (kit away), or fixed at `my` */
  z.strictObject({ type: z.literal("offside"), my: z.number().optional(), ...CineDrawBase }),
  /** a run arrow along `points`: with `player` and `times` (the action second he reaches each point) it draws on as he runs; else over in-out */
  z.strictObject({ type: z.literal("run"), points: z.array(SpotSchema).min(2).max(64), player: z.string().min(1).optional(), times: z.array(z.number()).optional(), ...CineDrawBase }),
  /** a dashed pass line from a player to a spot; `curve`: metres it bends to the left */
  z.strictObject({ type: z.literal("pass"), from: z.string().min(1), to: SpotSchema, curve: z.number().optional(), ...CineDrawBase }),
  /** the spotlight mark on a player; `tag`: the words on its tag (his number) */
  z.strictObject({ type: z.literal("spotlight"), player: z.string().min(1), tag: z.string().min(1).max(4).optional(), ...CineDrawBase }),
  /** the doubt mark's "?" bubble over a player */
  z.strictObject({ type: z.literal("question"), player: z.string().min(1), ...CineDrawBase }),
  /** a plate at a spot; `text`: a copy key */
  z.strictObject({ type: z.literal("label"), at: SpotSchema, text: CopyKeySchema, ...CineDrawBase }),
]);
/** Which of a take's drawings a beat (or a part) brings: false = none; a list of indexes (0 = the first) or ids = only those. Default: all. */
export const DrawingPickSchema = z.union([z.literal(false), z.array(z.union([z.number().int().nonnegative(), DrawId])).min(1)]);
/** A take's drawing id -> the copy key of its words: a label's, or a space box's plate (default for a label: "labels.<its text, dashed>"). */
export const DrawingLabelsSchema = z.record(DrawId, CopyKeySchema);
const DrawFields = {
  /** which of the take's drawings to bring (default all; false = none) */
  drawings: DrawingPickSchema.optional(),
  /** drawing id -> copy key of its words */
  labels: DrawingLabelsSchema.optional(),
  /** the drawings themselves (the loader inlines a take's here) */
  draw: z.array(CineDrawingSchema).optional(),
};

/** One part of a play in several parts (the wrong way, the rewind, then the right way): a play of
 *  its own with its own clock; a player id in several parts is the same player on the pitch. */
/** A take of a recorded play file: "<topic>/<name>#<take>" = playbook/plays/<topic>/<name>.json, take <take>
 *  ("#start": the players at their start spots, no runs). The shot list's loader inlines it as a def. */
export const PLAY_TAKE_REF = /^[a-z0-9][a-z0-9-]*\/[a-z0-9][a-z0-9-]*#[a-z0-9][\w-]*$/;
export const PlayTakeRefSchema = z.string().regex(PLAY_TAKE_REF, "a recorded play's take such as half-space/sweet-spot#right");
const oneSource = (p: { id?: unknown; def?: unknown; play?: unknown }) => [p.id, p.def, p.play].filter((x) => x != null).length;
export const PlayPartSchema = z
  .strictObject({
    id: z.string().optional(),
    def: PlayDefSchema.optional(),
    /** or a recorded take ("half-space/sweet-spot#right") */
    play: PlayTakeRefSchema.optional(),
    at: Seconds.default(0),
    ...TimeControls,
    /** what this part is about (default: the beat's focus) */
    focus: FocusSchema.optional(),
    ...DrawFields,
  })
  .refine((p) => oneSource(p) === 1, "a part has one of: an id (from the library), a def (written here), or a play (a recorded take)");
export const PlayRefSchema = z
  .strictObject({
    /** a play of the library ("pitch-map/half-space") */
    id: z.string().optional(),
    /** or the play written here */
    def: PlayDefSchema.optional(),
    /** or a recorded take ("half-space/sweet-spot#right") */
    play: PlayTakeRefSchema.optional(),
    /** or a play in parts, each starting at its own beat second */
    parts: z.array(PlayPartSchema).min(1).optional(),
    /** beat seconds the action starts */
    at: Seconds.default(0),
    /** beat seconds the players appear and leave (default 0.2 and the beat's end) */
    show: z.number().optional(),
    hide: z.number().optional(),
    /** beat seconds the pass lines leave (default 0.1 s before the players) */
    linesHide: z.number().optional(),
    /** the zone whose colour a "zone" pass line takes */
    zone: z.string().optional(),
    ...TimeControls,
    ...DrawFields,
  })
  .refine((p) => [p.id, p.def, p.play, p.parts].filter((x) => x != null).length === 1, "a play has one of: an id (from the library), a def (written here), a play (a recorded take), or parts")
  .refine((p) => !p.parts || (p.slowmo == null && p.freeze == null && p.rewind == null), "a play in parts sets its clock on each part");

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
/** How a voice line is spoken (scripts/gemini-tts.ts MOODS): each adds a short direction to the lively coach. */
export const VOICE_MOODS = ["curious", "excited", "disappointed", "dramatic", "punchy", "playful", "proud"] as const;
export type VoiceMood = (typeof VOICE_MOODS)[number];
export const VoiceSchema = z.strictObject({
  /** the copy key, and the voice file assets/voice/<reel id>/<line>.<lang>.m4a */
  line: CopyKeySchema,
  at: Seconds.optional(),
  /** lively (default): the expressive coach; calm: the posted reels' steady coach */
  style: z.enum(["calm", "lively"]).optional(),
  /** the line's emotion (lively only) */
  mood: z.enum(VOICE_MOODS).optional(),
});

/** The rule frame: zones lit one after another, one word of a copy list on each, to read. */
export const RuleFrameSchema = z.strictObject({
  zones: z.array(z.string().min(1)).min(1),
  /** a copy key holding one word per zone ("ground.rule") */
  words: CopyKeySchema,
  at: Seconds.default(0.2),
  /** seconds between two words */
  step: z.number().positive().optional(),
  fill: z.number().min(0).max(1.5).optional(),
  size: z.number().positive().optional(),
});

export const BRANDS = ["live-open", "open", "hook", "endcard", "next-part"] as const;
export const CinematicBeatSchema = z.strictObject({
  id: z.string().regex(/^[a-z0-9][\w-]{0,31}$/, "a short beat id such as hook or half-space"),
  d: z.number().positive(),
  brand: z.enum(BRANDS).optional(),
  shot: ShotSchema.optional(),
  zones: z.array(ZoneActionSchema).optional(),
  marks: z.array(MarkSchema).optional(),
  /** a play, or a recorded take by name: "play": "half-space/sweet-spot#right" is { "play": "half-space/sweet-spot#right" } */
  play: z.preprocess((v) => (typeof v === "string" ? { play: v } : v), PlayRefSchema).optional(),
  rule: RuleFrameSchema.optional(),
  title: TitleSchema.optional(),
  caption: CaptionSchema.optional(),
  voice: VoiceSchema.optional(),
  /** what the beat is about: only it must stay inside the safe area (default: every drawing) */
  focus: FocusSchema.optional(),
  /** the recorded take's drawings this beat brings (default all; false = none); a part or the play object may set its own */
  drawings: DrawingPickSchema.optional(),
  /** a take's drawing id -> the copy key of its words (labels, space-box plates) */
  labels: DrawingLabelsSchema.optional(),
});

export const CinematicSchema = z.strictObject({
  kind: z.literal("cinematic"),
  /** "draft-reel": a first draft made from the director file (docs/pm/specs/reel-director.md, phase 5). draft-reel may
   *  overwrite it, and its length is not checked against the series (the words and voices set it); delete this field when
   *  the shot list is taken over by hand: then draft-reel never overwrites it and the length counts */
  _madeBy: z.string().optional(),
  id: z.string().regex(/^[a-z0-9][a-z0-9-]{0,63}$/),
  /** pitch-map, half-space, box-to-box or channels: check-cinematic checks it against the cinema library's SERIES (packages/cinema/src/page.ts) */
  series: z.enum(["pitch-map", "half-space", "box-to-box", "channels"]),
  page: z.string().min(1),
  copy: z.string().default("copy.json"),
  /** this file rebuilds some key moments of a reel only (a library test): the series length is not checked */
  excerpt: z.boolean().optional(),
  /** the small SteadyBall lockup in the top-left corner from the end of the `open` card to the end card (default: on when the reel opens with `open`) */
  cornerLogo: z.boolean().optional(),
  /** the reel's accent colour: a colour role of the page ("gap" = pink) or a hex (default: cyan); never red or green (the check) */
  accent: z.union([Hex, z.string().regex(/^[a-z][a-z0-9-]*$/, "a colour role such as gap, or a hex such as #FF7AC6")]).optional(),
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
export type Freeze = z.infer<typeof FreezeSchema>;
export type Rewind = z.infer<typeof RewindSchema>;
export type Focus = z.infer<typeof FocusSchema>;
export type PlayPart = z.infer<typeof PlayPartSchema>;
export type CineDrawing = z.infer<typeof CineDrawingSchema>;
export type DrawingPick = z.infer<typeof DrawingPickSchema>;
export type RuleFrame = z.infer<typeof RuleFrameSchema>;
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
