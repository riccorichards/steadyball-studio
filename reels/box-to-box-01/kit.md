# Kit: `box-to-box-01`, the box-to-box midfielder

PM, 11 Dec 2026. A one-off reel (no series yet), 40–45 s, ka / en / ru (+ tr by the PM).
**Template:** `reels/half-space-01-sweet-spot/` for the shape of `copy.json` and `cinematic.json`
(same pitch scene, look and brand). Shot list: `"series": "pitch-map"`, `"page": "playbook/box-to-box.md"`.
**New format (Ricco, 11 Dec):** brand `open` card first, corner logo, the slogan spoken on the end
card (`packages/cinema/CATALOG.md` documents `brand: "open"` and `end.voice` once the Engineer
lands `docs/pm/specs/brand-open.md`).

## The one point
A box-to-box midfielder works from **his own box to their box in the same attack**: win it, give
it and go, arrive late. Real players: Valverde, Camavinga, Bellingham; legends Gerrard, Lampard
(names only; the true lines are on the page, top of `playbook/box-to-box.md`).

## Look
- Our 8 is the star: his run leaves a **trail** on the grass (player `trail: true`), drawn from
  our box to their box.
- Both penalty boxes outlined in cyan at the start and at the rule (marks `line` along the box
  edges; there is no box zone).
- Green tick at the goal. No red in this reel (nothing fails).

## Beats and copy keys
| # | key | ~s | on screen | words |
|---|---|---|---|---|
| 0 | `open` | 1.5 | brand open card | `label` "Box-to-box", `l1`/`l2` the topic ("Box-to-box" / "midfielder"), `sub` = the question, `voice` |
| 1 | `what` | 6 | top-down whole pitch: both boxes outlined, a dashed line from one box to the other (~75 m) | `label`, `voice` (what it means), `screen` |
| 2 | `win` | 6 | movement B2B part 1: their 10 dribbles at our box, our 8 wins it at my 20. Slow motion on the tackle | `label` "Win it", `voice`, `screen` |
| 3 | `go` | 9 | B2B part 2: pass to our 6, our 8 sprints up the centre, trail on; their 6 ball-watches and is passed at my 58; the long pass to our 7. Camera follows our 8 | `label` "Give & go", `voice`, `screen` |
| 4 | `arrive` | 8 | B2B part 3: our 7 carries, cuts back; our 8 arrives late at the penalty spot, shoots, goal. Slow motion on the arrival, green tick | `label` "Arrive late", `voice`, `screen` |
| 5 | `rule` | 5 | top-down hold: the whole trail box to box, three painted words along it: at our box, halfway, their box | `label`, `voice`, `screen`, `ground.rule[]` (3 words, e.g. WIN / RUN / ARRIVE) |
| 6 | `ask` | 4.5 | big card: "Who's the best box-to-box in the world? 👇" | `label`, `l1`/`l2`, `voice`, `sub` |
| – | `end` | 3.6 | `endcard` brand (title l1/l2/sub, slogan, cta) | `end.l1`, `end.l2`, `end.sub`, `slogan`, `cta`, **`voice`** "SteadyBall. Think one pass ahead." |

## The open question (for the words writer)
A question a kid really asks, naming a famous player, about 3 s spoken (7 words max in en), and
the reel must answer it. Direction: "How does Camavinga cover the whole pitch?" or with Valverde /
Bellingham. True claims only. The topic lines name the term plainly.

## Kid words (from the page)
Read only the "Kid words" section of `playbook/box-to-box.md`. Georgian name of the role:
"ბოქსიდან ბოქსამდე"; "საჯარიმო" for "box" everywhere else.

## Movement (for the shot-list writer)
Movement **B2B** in `playbook/box-to-box.md` (approved, review 1): every spot, time and speed is
there; write it as an inline `def` play split into parts (win, go, arrive) at the page's times.
Real time 12.2 s to the shot, plus slow motion. Our 8's `trail: true`.
