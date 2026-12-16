# Spec: the brand open, the corner logo and the spoken slogan

Owner: Engineer. Written by the product manager, 11 December 2026. Ricco approved the direction
the same day. First reels to use it: `half-space-01-sweet-spot` (remade) and `box-to-box-01`.

## Why
Reels get views (the last one: 20k) but viewers can't tell whose they are. The logo is the bare
mark, the word "SteadyBall" first appears on the end card at about 45 s, and the slogan is the
faintest text on screen. Ricco's format (11 Dec):
- The first ~1.5 s are a **still title card** in the centre: the logo, the topic, the slogan.
  The voice asks the question over it (the question names a famous player).
- A **small SteadyBall logo in a corner** for the rest of the reel, so the name is on screen
  wherever someone stops watching.
- At the end, the **voice says the slogan**.

## What the cinema library must do

### 1. New brand block `open` (a beat with `brand: "open"`)
- The reel's first beat, 1.5 s long by default (the beat's `d`; check allows 1.2 to 2.0 s).
- A still card: the navy background the series already uses, no pitch, no camera move. The
  hook's existing small fade-ins are fine, but the card must be fully readable by 0.3 s.
- Centred, top to bottom: the **logo lockup** (the mark `cinematic/pitch-map/assets/brand/mark.svg`
  and the word **SteadyBall** beside it, in the brand display font, white, large, about 60 % of the
  frame width); the **topic**, the biggest text on the card (copy keys `open.l1`, `open.l2`, styled
  as the hook card's big words today: italic caps, the second line on the cyan bar); the **series
  chip** above the topic (`open.label`, e.g. "Half-space · Part 1"; empty = none); the
  **question** under the topic (`open.sub`, one or two lines, smaller, white), because most
  people watch muted; the **slogan** (`end.slogan` from copy, the same line the end card uses),
  at the bottom of the group, clearly readable (white or light cyan, not today's faint lilac).
- The beat's `voice` line plays over it as usual. The spoken question may run past the card
  into beat 2; that is allowed for this beat only (today's rule says a line ends before the next
  line starts, and beat 2's voice must still start after this one ends).
- Everything inside the social safe area in ka, en, ru and tr (Georgian lines are the longest:
  wrap or shrink to fit, never overflow).

### 2. Corner logo (automatic)
- From the end of the `open` beat to the start of the end card (`endcard` / `next-part`), a small
  lockup (mark + "SteadyBall") sits in the **top-left corner**, inside the safe area, about 22 %
  of the frame width, about 85 % opacity, with no animation after a 0.3 s fade-in.
- It must never collide with beat titles, the "?" plate or captions: move those, or place the
  logo so the safe-area and no-overlap checks stay clean on the existing reels.
- On by default for any reel that has an `open` beat. A shot list may set `"cornerLogo": false`
  at the top to turn it off.

### 3. The spoken slogan on the end card
- The `endcard` and `next-part` beats may carry a `voice` line, as other beats do. Copy key:
  `end.voice` (e.g. "SteadyBall. Think one pass ahead."). `pnpm voice-cinematic` records it like
  any other line.

### 4. The old `hook` brand block
Keep it working, so the posted reels' excerpts still render; new reels use `open`.

### 5. Catalog and check
- `packages/cinema/CATALOG.md`: document `open`, `cornerLogo`, the end card's voice, and the
  copy keys `open.label / l1 / l2 / sub / voice` and `end.voice`.
- `pnpm check-cinematic` checks: `open` is the first beat; its length; every text inside the safe
  area; the corner logo overlaps nothing.

## Done when
- Tests in `packages/cinema` for the `open` layout, the corner logo span and the end-card voice.
- A test shot list using `open` passes `check-cinematic` in ka, en, ru, tr.
- One frame at 0.5 s of the test open card and one mid-reel frame with the corner logo, ka and en,
  rendered and their paths in your report, so Ricco can look.
- Package tests pass; report failures honestly.
