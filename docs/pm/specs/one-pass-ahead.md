# Spec: the "One Pass Ahead" format (cold open, brand chip, freeze, storyteller voice)

Owner: Engineer. Written by the product manager, 18 December 2026; Ricco agreed the direction the
same day. The format itself is `docs/reel-format.md`; read it first. First reel: the remake of
`create-space-01` as `create-space-02`.

## Why
`create-space-01` (live open: brand stack over a far wide pitch) kept about 10 % of viewers at 5 s;
`pitch-map-02-thirds` (no title card, straight on the pitch) kept 51 %. The engine must make the
new shape easy and make the old mistakes impossible to pass the check.

## What the cinema library must do

### 1. Cold open (no brand block on the first beat)
- A reel may start on an ordinary beat with no `brand`. `check-cinematic` today requires the open
  card or live open first: replace that rule with **"the first beat has no `open`, `live-open` or
  `hook` brand block"** for reels whose shot list sets `"format": "one-pass-ahead"`. Old reels
  (no `format`) keep the old rules, so they still render and check the same.
- The corner logo shows **from frame 0** in this format (today it starts after the open beat).

### 2. Brand chip (`brand: "chip"` on a beat)
- A small lower-third chip over the moving play, for the beat's length: the mark, "SteadyBall",
  the slogan (`end.slogan`) and a follow sign (a small "+ follow" pill). It slides in, holds, slides
  out; it never covers the beat's focus (the existing focus and safe-area checks apply).
- Copy key for its spoken line: `brand.voice`. `voice-cinematic` records it like any other line.
- Check: in this format exactly one beat has the chip, starting between 4 and 9 s.

### 3. Rewind as a beat (`shot.type: "rewind"` or a part's `rewind`, as today)
Reuse the existing rewind. Check: the chip beat sits on the rewind or right after it.

### 4. Freeze with options (`title.style: "options"`)
- The play freezes on a chosen moment of a take (`freezeAt` seconds into the take). Over it: 2–3
  numbered markers drawn **on the pitch** at given points (`options: [{ "n": 1, "at": [x, y] }, ...]`,
  pitch coordinates), the question (copy `ask.l1` / `ask.l2`) at the top, and a countdown ring
  (the beat's length, 3–5 s).
- Copy keys: `ask.voice` for the spoken question; `options.<n>` for an optional one-word label.

### 5. Close-up rules in the check
- **Player size:** in the first beat, and in the beat where the ball goes in, the focus players are
  at least 60 px tall on the 1080 × 1920 frame (measure as `check-cinematic` measures the focus box
  today). A failure names the beat and the measured height.
- **No empty pitch:** in this format a `rule`, `ask` or end beat with a pitch shot must have a
  `play` part (a replay of the right way), or the check fails.
- **Length:** 22–32 s for this format.

### 6. The storyteller voice
- In `scripts/gemini-tts.ts`, add a third style, `STORY`, **without changing `STYLE` or `LIVELY`**
  (they are part of the posted takes' hashes):
  > one youth football coach sitting next to a 10-year-old player he likes, watching a video of a
  > play together and explaining it to him: calm, warm and clear, telling the story of the play,
  > what happens and why, a little slower before the key moment, curious when he asks a question,
  > quietly pleased when the move works, never shouting, never excited like a TV commentator, the
  > same man and the same energy from the first line to the last, a short pause between lines
- Its moods replace the commentator moods for this format: `hook` (a sentence a coach says at
  training, natural and direct), `explain` (patient, giving the reason), `question` (curious,
  inviting an answer), `reveal` (quietly pleased, "see?"), `brand` (warm and sure, an invitation,
  not an ad).
- In this format the check refuses the old moods `excited`, `dramatic` and `punchy`, and any
  `style` other than `story`.
- **Ricco's own voice:** if `assets/voice/<id>/<line>.ka.ricco.m4a` exists, it is used for that line
  in ka instead of the Gemini take, and `voice-cinematic` never records over it.

### 7. Catalog
Document `format`, the chip, the options freeze, the STORY style and moods, and Ricco's voice file
in `packages/cinema/CATALOG.md`.

## Done when
- Tests for each check rule above (passing and failing case each) and for the chip and options
  layouts in ka and en.
- `create-space-02`'s shot list passes `check-cinematic` in ka, en, ru, tr.
- A frame at 0.5 s, one on the chip, one on the freeze, rendered in ka; paths in your report.
- The posted reels still check and render unchanged.
