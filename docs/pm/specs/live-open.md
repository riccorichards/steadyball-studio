# Spec: the live open, the reel's accent colour and the retention marks

Owner: Engineer. Written by the product manager, 14 December 2026. Ricco approved the direction
the same day ("we have to be more creative in the starting screens ... attractive colours and
interesting marketing sticks to keep viewers in the screen"). First reel: `channels-01`.

## Why
`box-to-box-01` v2 opened on the still brand card (`brand: "open"`) and got 715 views; the
half-space reel that opened on moving play got 20k. A still card reads as an ad and gets swiped.
The brand elements stay (topic, logo, slogan, the spoken question in the first ~1.5 s), but they
go **over moving play** and arrive with energy. The rest of the reel needs more devices that make
people wait for the next thing (a countdown of reasons, a "?" over a confused defender) and a
bolder colour per reel.

## What the cinema library must do

### 1. New brand block `live-open` (a beat with `brand: "live-open"`)
- The reel's first beat, 1.5 s by default (check allows 1.2 to 2.5 s). Unlike `open`, it has a
  **`shot` and a `play`** like any other beat: the pitch, the camera moving, players already running
  from frame 1. It needs a shot; the play is optional.
- Over it, the same brand elements as `open`, same copy keys (`open.label`, `open.l1`, `open.l2`,
  `open.sub`, `open.voice`, `end.slogan`), laid out to leave the middle of the frame for the play:
  - top: the logo lockup (mark + "SteadyBall"), about 45 % of the frame wide;
  - upper third: the series chip, then the topic, big, italic caps, `open.l2` on a bar in the
    reel's **accent colour** (see 2);
  - lower third: the question (`open.sub`) on a navy plate, and the slogan under it.
  - A soft dark gradient only behind the top and bottom text groups so they read over the pitch;
    the play in the middle stays bright.
- Entrance, all readable by 0.4 s: the logo drops in, the topic **slams** in word by word (scale
  1.25 → 1 with a small overshoot, 60–80 ms apart), the accent bar wipes in behind `open.l2`, one
  short accent-coloured flash at 0 s, the question and slogan fade up last. A short "whoosh"
  sound on the slam if a sound already exists in the assets; no new sound files otherwise.
- At the end of the beat the brand group leaves fast (0.2 s, up and out), and the corner logo
  takes over, as after `open`.
- The voice line may run past the beat into beat 2, as with `open`.
- `open` stays working (it is in the posted reels); the catalog marks `live-open` as the one new
  reels use.

### 2. The reel's accent colour (file field `accent`)
- Optional top-level field: a colour role from `PAGE.colour` (e.g. `"gap"` = pink) or a hex.
  Default: today's cyan.
- Used for: the live-open bar behind `open.l2`, the opening flash, the new `chip` mark, the
  spotlight ring and its tag, the counter plate's edge, the "?" bubble on a player. Zone colours
  do not change. Never red or green (they mean wrong and right).
- Text on an accent plate uses `labelInk` when the accent is light, white when it is dark
  (pick by contrast).

### 3. Retention marks (`marks[]`)
- `chip` {text: copy key, at?, until?}: a pill in the accent colour under the corner logo,
  e.g. "REASON 1/3". Pops in (scale 0.6 → 1, overshoot) with a soft ding (the existing ding of the
  `?` mark). Only one chip on screen at a time; a new chip replaces the old one with the same pop.
  It counts in the no-overlap and safe-area checks.
- `doubt` {player: str, at?, until?}: a "?" bubble in the accent colour above one player of the
  play, following him (like `spotlight`'s tag). Two at once are allowed (two defenders looking at
  each other). It pops in and wobbles once.
- Both documented in the catalog with one example each.

### 4. Check
`pnpm check-cinematic`: `live-open` is the first beat and has a shot; its length; every brand
text inside the safe area in ka, en, ru, tr (Georgian longest: wrap, then shrink, never overflow);
`chip` and `doubt` inside the safe area and overlapping no title, caption or plate; `accent` is
a known role or a valid hex and not red or green.

## Done when
- Tests in `packages/cinema` for the live-open layout, the accent fallback and contrast, `chip`
  replacing `chip`, and `doubt` following its player.
- A test shot list using `live-open` (shot `follow` on a running player, `accent: "gap"`), a
  `chip` and two `doubt` bubbles passes `check-cinematic` in ka, en, ru, tr.
- Frames rendered at 0.1 s, 0.4 s and 1.3 s of the test live open, and one frame with the chip
  and two doubt bubbles, in ka and en; paths in your report, so Ricco can look.
- `pnpm cinema-catalog` re-run; package tests pass; report any failure honestly.
