# Kit (update): the brand open for `half-space-01-sweet-spot`

PM, 11 Dec 2026. Ricco's new format for every reel. Only these words change; every other key in
`copy.json` stays exactly as it is.

## New beats
| # | key | ~s | on screen | words |
|---|---|---|---|---|
| 0 | `open` | 1.5 | still card, centre: SteadyBall logo, series chip, the topic big, the question small under it, the slogan | `label`, `l1`, `l2`, `sub`, `voice` |
| 1 | (old `hook` beat) | 2.5 | the pitch, both half-spaces glow; **no title, no voice** | none (delete `hook` from copy) |
| end | `end` | 3.6 | end card | add `voice` |

## The words
- `open.label`: the series chip, "Half-space · Part 1" (keep the current translations).
- `open.l1` / `open.l2`: the topic, big, two short lines. It names the topic plainly this time,
  e.g. "The half-space" / "the best way into the box". Not a claim of "most dangerous".
- `open.sub`: the question in writing (most people watch muted): the same words as `open.voice`.
- `open.voice`: **a question a kid would really ask, naming a famous player**, spoken in about 3 s
  (7 words at most in en). The answer must be what the reel shows (the half-space is between the
  wing and the centre: closer than the wing, less crowded than the centre). True football only:
  Kevin De Bruyne and Lionel Messi are both famous for getting the ball between the wing and the
  centre. Example direction: "Why does De Bruyne always find space here?" Players by name only.
- `end.voice`: the brand and the slogan, spoken: "SteadyBall. Think one pass ahead." (ka and ru
  use the existing `end.slogan` text: "SteadyBall. იფიქრე ერთი პასით წინ.", "SteadyBall. Думай на
  пас вперёд."; the name stays in Latin letters).

## tr
The PM makes the Turkish of these keys with `pnpm translate-copy` afterwards; don't write tr.
