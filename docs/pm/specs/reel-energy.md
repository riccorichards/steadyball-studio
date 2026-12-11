# Spec: reel energy — text plates, overflow check, player ring, counter, goal moment, voice emotion

Owner: Engineer. Written by the product manager, 11 December 2026. Ricco approved the same day
after `box-to-box-01` v1 ("too boring", "bad explanation", "why does text have no background?",
`reels/box-to-box-01/feedback-1.md`). First user: `box-to-box-01` v2. All blocks go in the cinema
library (`packages/cinema`, CATALOG regenerated), never per-reel code.

## 1. A background plate behind every text
Today the open card's question (`open.sub`) and slogan, the end card's lines and slogan, and the
words painted by `rule` / `paint` are bare text. Every one gets a solid plate in the series style
(the dark navy plate the captions already use, or the cyan bar for the main line), padded, readable
over any background. Painted rule words: a plate under each word, flat on the grass. The open card
and end card sit on a solid navy background: the pitch must not show through the open card (v1
shows it faintly).

## 2. The check catches text off the frame
v1's ask title ran off the right edge ("WHO'S THE BEST BOX-TO-B…") and `check-cinematic` passed.
Every title / card line must fit the frame and the safe area in every language: wrap, then
shrink, and the check fails if it still can't fit. Test with that exact line in en, ka, ru, tr.

## 3. Player ring (`marks[]`, e.g. `{"mark": "spotlight", "player": "8", "at", "until", "label"?}`)
A glowing ring on the grass under one player that **follows him** through the play, optionally a
small tag above him (a copy key, e.g. "8"). Makes the star readable on a phone.

## 4. Distance counter (e.g. `{"mark": "counter", "player": "8", "from": n, "at", "until", "unit": "m", "time"?: true}`)
A plate on screen counting the metres the player has run since `at` (from his real path), and
optionally the seconds alongside ("75 m · 12 s"). Big, inside the safe area, never over the focus.

## 5. Goal moment (e.g. `{"mark": "goal", "at"}`)
When the ball goes in: a white flash, a short camera shake, the net ripple the shot already has,
and a sound (crowd roar or a goal sting from the existing sfx library, or a new one placed by the
library's sound rules).

## 6. Closer cameras
Check the follow and hold shots: in v1 players were ~15 px tall on a 1080 x 1920 frame for most of
the play. Give the shot-list writer a way to follow one player closely (e.g. `shot.type: "follow"`,
`player`, `dist`), keeping the focus inside the safe area. Players about 3 times bigger.

## 7. Voice emotion (Gemini TTS)
Today every line uses one style (`scripts/gemini-tts.ts` `STYLE`: "calm and steady ... the same
energy from first line to last"). Make emotion per line:
- The base keeps the same voice identity (one youth football coach, voice `Achird`) but drops "calm,
  steady, same energy"; it asks for a lively, expressive coach.
- A voice line may carry `mood` in the shot list (`voice: {line, at, mood}`): `curious` (the open
  question), `excited` (the run, the goal), `disappointed` (a wrong way), `dramatic` (a slow-motion
  build-up), `punchy` (the rule), `playful` (the ask), `proud` (the slogan). Each maps to a short
  direction added to the style prompt. No mood = the lively base.
- The mood is part of a take's hash, so changing it re-records only that line.
- Keep the old calm style reachable (`style: calm`) so posted reels' takes stay valid.

## Done when
- Tests for each block, the overflow failure, and the voice prompt built per mood (Gemini mocked;
  no paid calls in tests).
- `npx vitest run` and typecheck pass; CATALOG regenerated.
- Frames (draft render of a test shot list) of: the open card, a painted rule word with its plate,
  the spotlight + counter mid-run, the goal flash. Paths in your report.
