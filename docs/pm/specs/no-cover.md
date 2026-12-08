# Spec: captions, titles and answers never cover what the beat is about

Owner: Engineer. Written by the product manager, 8 December 2026. Priority 1, needed before the
next reel (the `check-reel` gate now stops the Producer on these).

## Why
`pnpm check-reel reels/cover-shadow-d1/lesson.json --target social` reports 4 **covered**
failures, the same ones Critic round 1 noted:
- the ka chapter title over their 4's badge in beats 2, 3 and 4 (19.2-20.5 s, 20.6-23.5 s,
  31.1-31.7 s);
- the ru answer A over our 10 during the question (23.9-24.6 s), the very player the question is
  about.

The JSON is valid, so by the engine's promise this is an engine bug. Georgian and Russian are
longer than English, so it will happen again on every reel.

## What the engine must do
Lay out titles, captions and answer boxes so they don't cover the beat's cast (the players the
camera frames for the beat, the ball holder) and its key drawings, in every language. Choose
the mechanism: placement that avoids the cast, a title size or wrap that fits, or a camera framing
that keeps the cast clear of the text bands. It must not change what the lesson JSON says, and
captions must stay inside the social safe area and the E320 line.

## Also, from Critic round 1 (lower priority, same area)
- A lone last word on a caption line ("pass.", "8."): balance the lines.

## Done when
- `pnpm check-reel reels/cover-shadow-d1/lesson.json --target social` exits clean, all three
  languages.
- Tests in `packages/reels` for each case above.
- A frame of each fixed moment (ka beat 2, ru answer A) rendered, and its path in your report, so
  the PM can look at it.
