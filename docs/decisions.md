# Decisions (M0)

Agreed 2026-10-18. These refine the build brief; where they differ, this file wins.

## Principle

The Studio builds **any** challenge. A challenge = scene + what the child does (interaction) +
a combination of rules + endings + texts. Rules and areas are a toolbox; no rule is mandatory.
Templates are saved presets (data), never code.

## D1 — Packages and layers

| Layer    | Package                                   | May import            |
|----------|-------------------------------------------|-----------------------|
| core     | `@pss/geometry`                           | nothing               |
| core     | `@pss/schema`                             | geometry (types)      |
| logic    | `@pss/sim` (scripts + behaviours stepper) | core                  |
| logic    | `@pss/rules`                              | core, sim             |
| logic    | `@pss/checker`                            | core, logic           |
| logic    | `@pss/compiler`                           | core, logic           |
| logic    | `@pss/checker-render`                     | core, logic (+ DOM)   |
| UI       | `@pss/player`                             | core, logic           |
| UI       | `@pss/studio`                             | everything above      |
| adapters | `@pss/adapter-local`, `@pss/adapter-supabase` | schema only       |
| apps     | `apps/studio`, `apps/player-demo`         | anything              |

Core and logic packages compile with `lib: ES2022` and no DOM types. Upward imports fail CI.

## D2 — Rule defaults are opt-in

Every rule and dynamic area has defaults, applied only when a challenge uses that rule.
Cover shadow (only used by `out_of_shadow` / `in_shadow` / the `coverShadow(id)` area):
apex at the presser, axis from ball through presser, half-angle 20°, length 15 m,
2 m wide at the presser.

## D3 — Touch precision

- Camera scale at 360×640: ≥ 8 px/m for drag/path tasks, ≥ 5 px/m for tap/choose tasks.
- While dragging, the token is drawn 48 px above the finger; the token centre is the answer.
- Positional grace = `max(1.0 m, 12 px)`; valid-region floor radius = `max(1.5 m, 24 px)`.
- Only `interaction.who` players are hit-tested; a touch goes to the nearest of them.
  The 44 px check applies between touchable players and between options only.
- The snap "ding" plays on a landmark snap only, never on entering the correct region.

## D4 — Fixtures are build tests only

The five reference lessons prove the engine works. They are not content and do not limit
what the Studio can make. Cut-back defenders: GK a1 (54, 98.5), a5 (47.5, 97), a4 (58, 96),
a3 (42, 95.5), a2 (83, 99.5); camera x 30–92, y 78–100; solution #9 (50, 88.5).
Curved-run back line: a2 (25, 68), a4 (42, 68), a5 (58, 68), a3 (75, 68); passAfterM = 12.

## D5 — Offside

Line = second-last defender or the ball, whichever is nearer the defenders' goal line,
never inside the attackers' own half (clamped to halfway). A runner is onside when their
centre is at most 0.5 m beyond the line ("level"). No extra grace for offside.
If the defending team has fewer than two players on the scene, the missing one is treated
as standing on their goal line.

## D6 — Lane clearance

Measured from an opponent's centre to the pass segment. Default `clearanceM` = 2.5 m.

## D7 — Units and precedence

`LandmarkRef.offset` is in metres: `{ dmx, dmy }`. While a player has an active script step,
the step wins; their behaviour resumes when the step ends. The checker warns on overlap.

## D8 — Interactions

All five ship in v1: `drag` (+ rotate), `path`, `pass_sequence`, `choose`, `tap_target`.
New rule `picks { correct: id | id[] }`. `tap_target` on empty space is judged as `in_zone`
with a tap radius of `max(1.5 m, 22 px)`.

## D9 — Checker split

`@pss/checker` is headless (Node). `@pss/checker-render` runs text-collision and
touch-target checks: live in the Studio (real DOM), and in CI with Playwright.
AI-generated lessons carry `render: "pending"` until checked. Pack export needs both.

## D10 — Drawing space

The SVG is drawn in metres, 68 × 105: `svgX = x × 0.68`, `svgY = (100 − y) × 1.05`.
JSON stays normalized 0–100.

## D11 — Templates

A template is a partial lesson (interaction + rules + text skeleton + optional scene).
The Studio offers "start from template" or "blank". Templates live in storage like lessons.

## D12 — AI gate

M6 gate: a 50-lesson batch on **any** topic compiles, opens and is reviewable in the Studio;
≥ 80 % pass the checker unaided.

## D13 — Schema additions to the brief (M1)

- `solution.sequence` (pass_sequence) and `solution.pick` (choose / tap_target) sit next to
  `solution.moves`, instead of inside a player's move.
- Script step `play_answer` replays the child's own answer in an ending (their drag, drawn run
  with its timed pass, or pass sequence). `pass.interceptedBy` shows a pass being cut out.
- `outcomes.fail` per failKey may include a `"default"` fallback ending.
- Extra rule types: `picks` (D8) and `max_distance` ("stay within N m of …").
- `min_distance.from` takes one id, a list, or `{ "team": "away" }`.
- Objects are strict: an unknown field (a typo, or an AI inventing one) fails validation.
- Templates are separate documents (`kind: "template"`) with `slots` naming roles in an example scene.
- Passing-triangle fixture: #3 starts at (14, 42) instead of (8, 42) so the camera meets the
  D3 drag floor of 8 px/m.

## D14 — Judging and checking (M2)

- Rules judge the **freeze state** (end of the intro) with the answer applied, not the authored start.
- Positional grace = `max(1.0 m, 12 px, solution.tolerance.radiusM)`. The Studio's tolerance slider
  sets `radiusM`, so it widens the amber band directly.
- Grace per rule: positional rules get full grace; `path_clear` gets half (running through a
  defender is never "almost"); `onside_at_pass`, `sequence` and `picks` get none; vision and
  diagonal rules get the facing grace (±15° default).
- Correct = every rule passes on its own. Almost = every must rule passes with grace and
  something only passed thanks to grace (or a soft rule failed). Wrong = a must rule fails beyond
  grace; the first such rule in array order picks the fail text and ending.
- Path answers always start at the runner; positional rules judge the end of the smoothed run.
- Jitter for runs moves every drawn point 1 m in 8 directions; since drag answers always get at
  least ~1.4 m of grace, jitter mainly catches rules without grace (offside).
- Touch-target spacing (44 px at 360 px width) is checked headlessly from the camera scale now;
  the DOM-based render checks (text collision, real token sizes) move to M3 with the renderer.
- Fixture changes: passing-triangle's pressers now start further out and close to the brief's
  positions during the intro; curved-run's default fail ending pauses instead of rushing #4,
  who has a hold-the-line behaviour (D7).

## D15 — Player technology (M3)

- The renderer plays the simulator's precomputed 60 Hz frames with requestAnimationFrame, so
  what the child sees is exactly what the checker tested. framer-motion and @use-gesture are
  not used: CSS handles the banner and modal transitions, pointer events handle all gestures.
- howler.js (sound, iOS unlock) and canvas-confetti are kept as in the brief.
- Sounds: six synthesised placeholders (kick, net, whistle, ding, oooh, roar), loaded lazily and
  only when the host gives no `assets.soundUrl`. Replace them with recorded CC0 samples before
  release (`scripts/gen-sounds.mjs` makes the placeholders).
- The snap "ding" (D3) plays when a dragged player opens a passing lane, never on reaching the
  correct spot. Lane and triangle glows only react to players the child has moved.
- The ball is drawn at the carrier's feet, 1.55 m in front of him. Tokens never shrink below
  12 px radius on screen.
- During the ending, the camera eases out to include everything that moves (passes off-screen,
  the goal), then holds.
- Host callbacks: `onAttempt` (every Check: answer, result, failKey, time on task, timed out)
  and `onComplete` (first solve: result, attempts, XP). `onNext` is the host's to define.

## D16 — Play area

The banner (56 px) and the Check bar (72 px) cover the top and bottom of the phone, so the
camera focus is fitted into the play area between them: 360 × 512 on the small phone,
430 × 804 on the large one. `cameraPxPerM` uses this, which tightened the half-turn camera to
y 18–70.

## D17 — Studio technology (M4)

- Undo/redo is the Studio's own history (200 steps) instead of zundo: a drag is one undo step
  (`beginGesture` once, then live updates), which zundo's pause/resume could not express.
- Styling is plain CSS injected by the component (prefix `pst-`), not Tailwind, so a host app
  needs no Tailwind setup to embed `<Studio />`. Same reason as the player (D15).
- The Studio interface is in English for now; everything the child reads is ka/en.
- Every edit is a pure function in `lessonOps.ts`; the buttons call the same functions the
  M4 gate test uses, so the gate proves the Studio can build each reference lesson.
- The timeline writes scripts in one normal form: parallel lanes of `wait`/step sequences,
  with `play_answer` as a barrier between phases.
- Import is lenient: valid parts of a lesson JSON are kept, invalid parts are dropped or reset
  with a note, so an imperfect AI lesson opens instead of being rejected.
- Adding a player can take a shirt number; the id follows it (h8, a4…).
- Unticking a touchable player removes their demonstrated move (found by the gate test).
- Storage contract (`StorageAdapter`, `StudioAdapters`) lives in `@pss/schema`, so adapters
  depend on schema only (D1).

## Notes on landmark values

Static landmarks are computed from real metre dimensions (e.g. box x 20.35–79.65,
y 84.29–100) rather than the brief's rounded numbers. `cutBackZone` keeps the brief's
y 86–94.76.
