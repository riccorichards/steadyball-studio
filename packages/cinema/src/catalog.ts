/**
 * The block catalog, packages/cinema/CATALOG.md (`pnpm cinema-catalog`): every block a shot list may
 * use, one line each, with its JSON fields read from the schema and a one-line "use it for". It is
 * what the shot-list writer reads instead of old reels. A test fails when the file is stale, and
 * when a block of the schema or the library has no "use it for" line here.
 */
import {
  BRANDS, BallEventSchema, CamPoseSchema, CineDrawingSchema, DrawingPickSchema, CaptionSchema, CinePlayerSchema, CineRunSchema, CinematicBeatSchema, FocusSchema, FreezeSchema, MarkSchema,
  PlayDefSchema, PlayPartSchema, PlayRefSchema, RewindSchema, RuleFrameSchema, SHOT_TYPES, ShotSchema, SlowmoSchema, TitleSchema,
  VOICE_MOODS, VoiceSchema, ZONE_ACTIONS, ZoneActionSchema,
} from "@pss/schema";
import { BRAND_BLOCKS, EDGES, PLAYS, SPOTS } from "./library";
import { PAGE, SERIES, ZONES } from "./page";

/** "Use it for", per block. A block with no line here fails the catalog test. */
export const USE: Record<string, string> = {
  // camera shot types (beat.shot.type)
  "shot/establish": "the whole pitch, still, from high: the reel's first look, or a reset (on, yaw, elev, dist)",
  "shot/sweep": "a travelling move along the pitch from one spot to another (from, to)",
  "shot/push-in": "move in close on a zone (frames it) or a spot (dist): the moment the beat is about",
  "shot/low-angle": "a dramatic low look at the box or a finish, creeping in",
  "shot/top-down": "a map view straight down: shapes, widths, lanes",
  "shot/orbit": "circle a spot from yaw to toYaw: show a zone from another side",
  "shot/pull-back": "ease back out to see the whole pitch at the beat's end",
  "shot/hold": "a still camera on a spot while a play or the words run",
  "shot/follow": "stay close on one player of the play (player; dist 40, elev 45 by default): players about 57 px tall, the star in the middle of the frame",
  // zone actions (beat.zones[].do)
  "zone/light": "fill a zone with its colour (grow, drawEdge, fill, edge, halo)",
  "zone/outline": "draw only a zone's edge, no fill",
  "zone/halo": "make a lit zone glow (halo = strength)",
  "zone/dim": "fade a zone down to level, keep it faintly",
  "zone/off": "remove a zone (and its plate)",
  "zone/breathe": "a lit zone pulses softly until a time: it stays the subject",
  "zone/label": "a plate with words (text = copy key) on the zone, or at spot",
  // marks (beat.marks[].mark)
  "mark/line": "a line drawn on along the grass: a named edge or from/to",
  "mark/?": "the mystery zone: a big \"?\" plate in the zone's colour (a ding)",
  "mark/ring": "the loss: a red ring on the grass and a red flash",
  "mark/tick": "the right way: a green tick on the grass",
  "mark/paint": "a word painted flat on the grass, on a navy plate (text = copy key)",
  "mark/spotlight": "a glowing ring under one player of the play that follows him (label: a copy key on a tag above him): the star, readable on a phone",
  "mark/counter": "a big plate counting the metres a player runs from at (from + his real path; time: the seconds too, \"75 m · 12 s\"); it takes the slot (above the captions, else under the titles) he never runs through",
  "mark/goal": "the ball goes in (needs a shot in the play): a white flash, a short camera shake and the crowd (cheer.mp3); the net ripple is the shot's net",
  "mark/chip": "a pill in the reel's accent under the corner logo that pops in with a soft ding; one at a time, a new chip replaces the old (until: default the beat's end). E.g. `{\"mark\": \"chip\", \"text\": \"reason.1\", \"at\": 0.3}` (copy reason.1 = \"Reason 1/3\")",
  "mark/doubt": "a \"?\" bubble in the reel's accent over one player of the play, following him; pops in, wobbles once; two at once are fine (two defenders looking at each other). E.g. `{\"mark\": \"doubt\", \"player\": \"their-cb\", \"at\": 1.2, \"until\": 3}`",
  // a recorded take's drawings (play.draw[].type; reel director phase 3)
  "draw/box": "a glowing space box: its edge draws in, then it breathes, in the accent; pinned between two players it moves and stretches with them; a plate on it when the shot list's labels maps its id to a copy key",
  "draw/offside": "the offside line: a bright line across the whole pitch at their last outfield player, sliding with him (or fixed at my)",
  "draw/run": "a curved run arrow on the grass with a soft trail and a head: a recorded run draws on just ahead of its runner (so slow motion, a freeze or a rewind move it), a free curve over the first 70 % of its time (at most 1.5 s)",
  "draw/pass": "a dashed pass line from a player to a spot (straight or curved), drawn on in 0.45 s",
  "draw/spotlight": "the spotlight mark on a player for its in-out time; tag: his number on the tag",
  "draw/question": "the doubt mark's \"?\" bubble over a player for its in-out time",
  "draw/label": "a plate at a spot, like a zone label; its words are a copy key (labels.<its text, dashed>, or the shot list's labels)",
  // ball events (play.def.ball[].type)
  "ball/pass": "a pass along the grass from a player to a spot or a player",
  "ball/dribble": "the ball stays at a player's foot while he runs",
  "ball/touch": "a short touch to a spot",
  "ball/shot": "a shot to a spot, lifted by lift metres, rolling net metres into the net",
  // time effects (play, or each play part)
  "time/slowmo": "slow the play down (speed < 1, the edges darken) or catch up (speed > 1)",
  "time/freeze": "the play stands still for a moment",
  "time/rewind": "the play runs back to action second `to` with the rewind look (wrong way, then right way)",
  // brand blocks (beat.brand)
  "brand/live-open": "NEW REELS USE THIS: the brand over moving play, the reel's first beat (d 1.5 s, 1.2-2.5) with a shot (and a play: its players on the pitch from frame 1): logo at the top, series chip and topic (open.l2 on the accent bar) slamming in, question (open.sub) and slogan at the bottom, all in by 0.4 s; same copy keys as open; its voice may run into beat 2. Then the corner logo",
  "brand/open": "the still brand card, the reel's first beat (d 1.5 s, 1.2-2.0): logo lockup, series chip (open.label), topic (open.l1, open.l2 on the cyan bar), question (open.sub), slogan (end.slogan); its voice (open.voice) may run into beat 2. Then the corner logo. Kept for the posted reels; new reels use live-open",
  "brand/hook": "the logo and slogan over the opening beat (2.4 s); kept for the posted reels, new reels use open",
  "brand/endcard": "the locked end card: title (l1, l2, sub), slogan, call to action; may carry a voice line (end.voice: the spoken slogan)",
  "brand/next-part": "the end card that teases the next part (title key with l1, l2, sub); may carry a voice line (end.voice)",
  // plays of the library (beat.play.id or a part's id)
  "play/pitch-map/half-space": "Zone 3: the 8's diagonal pass into the box, the 9 runs on to it",
  "play/pitch-map/pocket": "Zone 5: our 6 finds our 10 between their lines; he turns and touches forwards",
  "play/pitch-map/gap": "Zone 6: our 8 runs through the gap between their CB and FB (no ball)",
  "play/pitch-map/buildup-wrong": "build-up, wrong way: our 4 dribbles inside and loses it to their 9",
  "play/pitch-map/buildup-right": "build-up, right way: our 4 passes at once to the free 3",
  "play/pitch-map/middle": "middle third: 5 to 6 half-turned, a touch, the pass between their 6 and 8 to the 10",
  "play/pitch-map/finishing": "finishing: our 9 takes on their 4 and shoots low across goal",
  "play/pitch-map/golden": "Zone 7: the 7's cut-back, the 9's one-touch finish",
};

type Z = { _zod: { def: Record<string, unknown> & { type: string } } };
const def = (s: unknown) => (s as Z)._zod.def;

/** A field's type in a few characters. */
function typeOf(s: unknown): string {
  const d = def(s);
  switch (d.type) {
    case "optional":
    case "default":
      return typeOf(d.innerType);
    case "number":
      return "n";
    case "string":
      return "str";
    case "boolean":
      return "bool";
    case "literal":
      return (d.values as unknown[]).map((v) => JSON.stringify(v)).join("|");
    case "enum":
      return Object.values(d.entries as Record<string, string>).join("|");
    case "tuple":
      return (d.items as unknown[]).length === 2 && (d.items as unknown[]).every((i) => def(i).type === "number") ? "[mx,my]" : "[…]";
    case "array": {
      const t = typeOf(d.element);
      return t.includes("|") ? `(${t})[]` : `${t}[]`;
    }
    case "union":
      return [...new Set((d.options as unknown[]).map(typeOf))].join("|");
    case "object":
      return "{…}";
    default:
      return d.type;
  }
}
const optional = (s: unknown) => ["optional", "default"].includes(def(s).type);
const shapeOf = (s: unknown) => def(s).shape as Record<string, unknown>;
/** An object's fields: `name?: type`, required ones first as written. */
function fields(s: unknown, skip: string[] = []): string {
  return Object.entries(shapeOf(s))
    .filter(([k]) => !skip.includes(k))
    .map(([k, v]) => `${k}${optional(v) ? "?" : ""}: ${typeOf(v)}`)
    .join(", ");
}
const objectOf = (s: unknown): unknown => (def(s).type === "union" ? (def(s).options as unknown[]).find((o) => def(o).type === "object") : s);

function use(key: string): string {
  const u = USE[key];
  if (!u) throw new Error(`No "use it for" line for ${key} in packages/cinema/src/catalog.ts (USE)`);
  return u;
}
const code = (s: string) => `\`${s}\``;

export const CATALOG_EXAMPLE = {
  id: "half-space",
  d: 5,
  shot: { type: "push-in", on: "half-right" },
  zones: [
    { id: "half-right", do: "light", drawEdge: 0.6 },
    { id: "half-right", do: "label", text: "halfspace.label", at: 0.8 },
  ],
  play: { id: "pitch-map/half-space", at: 1.2, slowmo: { at: 2.4, for: 1, speed: 0.5 } },
  caption: "halfspace",
  voice: { line: "halfspace" },
  focus: { players: ["9"], ball: true },
};

/** The catalog's markdown. */
export function catalogMarkdown(): string {
  const L: string[] = [];
  const h = (t: string) => L.push("", `## ${t}`, "");
  const row = (name: string, flds: string, u: string) => L.push(`- ${code(name)}${flds ? ` {${flds}}` : ""}: ${u}`);
  L.push(
    "# Cinema block catalog",
    "",
    "<!-- GENERATED by `pnpm cinema-catalog` from packages/schema/src/cinematic.ts and packages/cinema/src (catalog.ts, library.ts, page.ts). Edit those, not this file; a test fails when it is stale. -->",
    "",
    "Every block a shot list (`reels/<id>/cinematic.json`) may use. `?` = optional; `n` = number, `str` = string,",
    "`[mx,my]` = a spot in page metres (across from the left touchline, up from OUR goal line). Beat times are",
    "seconds from the beat's start. Every text is a copy.json key, never words. Check with `pnpm check-cinematic`.",
  );

  h("File and beat");
  L.push(`- file {kind: "cinematic", id, series (${Object.keys(SERIES).join(", ")}), page, copy?, excerpt?, cornerLogo?, accent?, beats}`);
  L.push(`- \`accent\`: the reel's colour, a colour role (${Object.keys(PAGE.colour).map(code).join(", ")}) or a hex; default \`pocket\` cyan; never red or green. It colours the live open's bar and flash, the chip, the spotlight and its tag, the counter's edge and the "?" bubble (ink by contrast); zones keep their colours.`);
  L.push(`- beat {${fields(CinematicBeatSchema)}}`);

  h("Camera shots (`shot`)");
  L.push(`Fields {${fields(ShotSchema)}}. A pose {${fields(CamPoseSchema)}}.`, "");
  for (const t of SHOT_TYPES) row(t, "", use(`shot/${t}`));

  h("Zone actions (`zones[]`)");
  L.push(`Fields {${fields(ZoneActionSchema)}}.`, "");
  for (const a of ZONE_ACTIONS) row(a, "", use(`zone/${a}`));
  L.push("", `Zones: ${ZONES.map((z) => code(z.id)).join(", ")}.`);
  L.push(`Spots (a zone id is a spot too): ${Object.keys(SPOTS).map(code).join(", ")}. Edges: ${Object.keys(EDGES).map(code).join(", ")}.`);

  h("Play events (`play`)");
  L.push(`- play {${fields(PlayRefSchema)}}: one of id, def or parts`);
  L.push(`- part {${fields(PlayPartSchema)}}: one of id or def; the same player id is the same player in every part`);
  L.push(`- def {${fields(PlayDefSchema)}}: a play written in the beat (the playbook's movement)`);
  L.push(`- player {${fields(CinePlayerSchema)}}; a run {${fields(CineRunSchema)}} (action seconds)`);
  for (const o of def(BallEventSchema).options as unknown[]) {
    const type = (def(shapeOf(o).type).values as string[])[0]!;
    row(`ball ${type}`, fields(o, ["type"]), use(`ball/${type}`));
  }
  L.push("", "Library plays (`play.id`):", "");
  for (const id of Object.keys(PLAYS)) row(id, "", use(`play/${id}`));

  h("Drawings (a recorded take's, on `play`)");
  L.push(
    `A beat that plays a recorded take (\`"play": "<topic>/<name>#<take>"\`, also in parts) brings the take's drawings (drawn in the Studio), timed on its action seconds: slow motion, a freeze and a rewind move them with the play; in the reel's \`accent\` or the drawing's palette colour (\`red\` wrong, \`green\` right, a zone colour role). On the beat, the play object or a part: \`drawings\` ${typeOf(DrawingPickSchema)} (\`false\` = none; indexes, 0 = the first, or ids = only those; default all); \`labels\` {drawing id: copy key}: a label's words (default \`labels.<its text, dashed>\`: "sweet spot" -> \`labels.sweet-spot\`) or a space box's plate (none by default), in copy.json for every language. The loader inlines them as \`draw\` (a \`def\` may carry its own). check-cinematic: their players in the play, their words in every language, a palette colour; each plate, tag and "?" in the safe area and over no other text; a run arrow's head and a pass line's end in the safe area (with a focus: when their player is in it).`,
    "",
  );
  for (const o of def(CineDrawingSchema).options as unknown[]) {
    const type = (def(shapeOf(o).type).values as string[])[0]!;
    row(type, fields(o, ["type"]), use(`draw/${type}`));
  }

  h("Time effects (on `play`, or on each part)");
  row("slowmo", fields(SlowmoSchema), use("time/slowmo"));
  row("freeze", fields(FreezeSchema), use("time/freeze"));
  row("rewind", fields(RewindSchema), use("time/rewind"));

  h("Marks (`marks[]`)");
  for (const o of def(MarkSchema).options as unknown[]) {
    const kind = (def(shapeOf(o).mark).values as string[])[0]!;
    row(kind, fields(o, ["mark"]), use(`mark/${kind}`));
  }

  h("Brand blocks (`brand`)");
  for (const b of BRANDS) row(b, "", `${use(`brand/${b}`)}${BRAND_BLOCKS[b]?.built ? "" : " (not built yet)"}`);
  L.push(
    "",
    "- `cornerLogo` (file, bool): the small SteadyBall lockup in the top-left corner (about 22 % of the frame wide, 85 % opacity, a 0.3 s fade-in), from the end of the `open` or `live-open` beat to the end card. On by default after either; `\"cornerLogo\": false` turns it off.",
    "- Copy keys: `open.label` (series chip, \"\" = none), `open.l1`, `open.l2` (the topic), `open.sub` (the question on screen, \"\" = none), `open.voice` (the spoken question: `\"voice\": {\"line\": \"open\"}`); `end.slogan`; `end.voice` (the spoken slogan on the end card: `\"voice\": {\"line\": \"end\"}`).",
  );

  h("Rule frame (`rule`)");
  row("rule", fields(RuleFrameSchema), "zones lit one after another, one word of a copy list (words) on each: the reel's rule");

  h("Words");
  row("title", fields(objectOf(TitleSchema)), "a big title: style card (label, l1, l2, sub) or zone (one word on a bar); or just the key");
  row("caption", fields(objectOf(CaptionSchema)), "the on-screen line (key.screen; *stars* = the highlighted word); or just the key");
  row("voice", fields(VoiceSchema), "the spoken line (key.voice); file assets/voice/<reel>/<line>.<lang>.m4a (`pnpm voice-cinematic`)");
  L.push(`- Voice moods (\`voice.mood\`, on the lively coach): ${VOICE_MOODS.map(code).join(", ")}: curious = the open question, excited = the run or the goal, disappointed = a wrong way, dramatic = a slow-motion build-up, punchy = the rule, playful = the ask, proud = the slogan. No mood = the lively coach; \`style: "calm"\` = the posted reels' steady coach.`);
  L.push("- Every title, card line and painted word sits on a plate (navy, the cyan bar or the chip); a line wraps, then shrinks; one that still can't fit fails the check.");

  h("Focus (`focus`, on a beat or a play part)");
  row("focus", fields(FocusSchema), "what the beat is about: only it (and every text, plate, \"?\" and brand block) must stay inside the safe area; other players, the ball and marks may go under the platforms' buttons. No focus: everything counts.");

  h("Example beat");
  L.push("```json", JSON.stringify(CATALOG_EXAMPLE, null, 2), "```");
  return L.join("\n") + "\n";
}
