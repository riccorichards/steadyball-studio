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

## D18 — Story lessons (M4.5)
- **One lesson, several stages.** The lesson's own task is stage 1. `stages[]` adds up to four more (five in all); each has its own camera, intro, task, rules, solution, endings, texts and hints. Players and ball are *not* stored per stage: stage k starts where stage k−1's success ending finishes, played from the stored solution. The checker, judge and player see each stage as an ordinary single-stage lesson (a "stage view"), so all existing checks apply unchanged.
- **Finale** (`finale`): a script after the last stage is solved, starting where that stage's success ending finishes. The victory card shows when it ends.
- **Director steps** in any script: `camera` (whole pitch, task view, a rectangle, or follow a player), `spotlight` (an area or players; stays on until switched off, also into the task), `pulse`, `reveal` (stays for the task), `slowmo`, `caption`. They never move players. Camera shots and captions take their time; the others run alongside the next step. A script lasts until its last effect ends.
- **At the freeze** the camera eases to the stage's task view over 500 ms.
- **Behaviours** react in endings by default; `when: "always"` makes them run in intros too. `follow` takes an optional speed (so a defender can be slower than the runner).
- **Hint ladder** per stage: `{ afterWrong, text?, showZones?, reveal?, pulse?, spotlight?, ghost? }`, levels in rising order. All levels reached apply together; the highest level's text shows. Each level used costs 25 % of the XP, never below 25 %.
- **Mistakes** repeat only the current stage. Between stages, players blend for 300 ms from where the child's answer really left them.
- No `schemaVersion` bump: every new field is optional, old lessons are unchanged.

## D19 — SteadyBall look (M4.6)
- The player (and so the Studio's play-test) uses the pilot SteadyBall app's visual language: deep green striped pitch with faint lane guides, sky-blue team and rose opponents with outlined shirts, shadows, facing arrows and role labels, the child's player in yellow with a cyan glow, cyan for interactive things (zones, lanes, runs, pulses), yellow pass arrows, a green offside line, dark cover shadows, glass banner and toasts, gradient Check button, trophy victory card.
- No instruction badges on the pitch ("DRAG ME", A/B/C): the task text says what to do.
- Tokens keep a steady size on screen (16 px radius, between 1.1 and 2.4 m). Role labels are hidden where players stand close together.
- Named areas get short caps labels (COVER SHADOW, HALF-SPACE, ZONE 14…); drawn rectangles and lines don't.
- A fail message with two or more sentences shows its first sentence as the toast title; otherwise the title is "Not yet!".
- The Studio's editor keeps its own look; only shared pieces (pitch, tokens) changed with it.


## D20 — Passing into space and puzzles (M4.7)
- **Learning structure.** An idea is taught as a unit: an illustrated explanation (in the app), guided practice (full help, hint ladders), challenges with less help, then puzzles with none. The format serves the last three; the explanation screen is SteadyBall's job (M5).
- **`pass_space` interaction.** The child drags from the ball carrier to any spot; the answer is `{type:"pass_space", to}`, the solution `passTo`. Options in `interaction.pass`: `lofted`, `speedMps`, `maxLengthM`. The success ending plays the pass and the race winner collects it without any authored steps.
- **The race is a fixed, simple model** so coaches can predict it: ball 20 m/s on the ground, 13 m/s lofted; reaction 0.15 s + 0.35 s × turn/180° for attackers, 0.5 s + 0.3 s × turn/180° for defenders; the first 5 m at 5.5 m/s from a standstill (skipped for an attacker already running within 45° of the spot), then 7 m/s or the behaviour's slower speed; reach 1 m; the keeper takes part only inside his own box. A ground pass is sampled every 0.5 m for interceptions; a lofted one only over its first 3 m. No randomness: same answer, same result.
- **New rules:** `reaches_first {who, marginM=1}`, `pass_clear {clearanceM=0.5}`, `breaks_line {line, to?}`, `count_in_zone {zone, team, min?, max?}`, `gap_width {a, b, m}`. The race rules and `breaks_line` get no forgiveness band (the race already has margins); `gap_width` forgives half the position tolerance.
- **Reaction before judging** (`reaction {ms}`, drag only): moved players run to their spots over `ms` while behaviours run, and the rules judge the state at the end. The outcome replay starts with the same reaction, so what the child sees is what was judged.
- **`maxMoves`** limits how many of `who` the child may move; extra drags are refused in the player and ignored by the judge. Dropping a player back on his start frees the move.
- **`assist`** (`full` | `some` | `none`, lesson or stage): `some` hides halos, lane glow and the carried intro spotlight; `none` also hides the yellow child's player and the hint button. The checker's difficulty band counts `none` as four extra players and warns when a ghost hint comes too early.
- No `schemaVersion` bump: all fields optional, old lessons unchanged.

## D21 — Dribbling (M4.8)
- **`dribble` interaction.** `who` is the ball carrier (exactly one). The child draws the carry from him; the answer is `{type:"dribble", path, release?}`, the solution `moves[carrier].path` plus `release`. `interaction.dribble`: `release` none / player / space, `to` (teammates for a player release), `maxLengthM` (25), `speedMps` (5).
- **The carry is simulated, not drawn.** The carrier runs the smoothed path at his speed while every opponent behaviour runs. Any opponent within 1.2 m wins the ball: the carry stops, a `tackle` event fires and, in the replay, the tackler breaks away 5 m with the ball while the other behaviours stop.
- **Judged at the release.** The rules see the picture at the end of the carry (as with D20's reaction). `keeps_ball` (not tackled, closest opponent ≥ 1.2 m + margin) and `commits` (a defender within m of the carrier at the release, half-position grace) are new; `pass_clear` and `breaks_line` also work for the release, which uses the D20 race model (a release to a teammate is cut out when an opponent reaches its line first).
- **`engage` behaviour** for 1v1 / 2v1 defending: until the carrier comes within `engageM` (7 m) the defender shades across to cover the pass to `mark` (the nearest point of that lane, 30–70 % along it, at 4 m/s); then he takes a spot 1.8 m goal-side of the carrier at `speedMps` (5) and backs off at most 3 m/s. A carrier who keeps driving at him closes the gap and is tackled; one who releases while he is stepping out finds the partner free. The latch is per simulation.
- **Playback:** the carry plays first, then the ending from where it finished (`play_answer` plays the release). The player draws the carry as the ball's dotted yellow trail; pressing on the carrier again redraws it.
- No `schemaVersion` bump: all fields optional.

## D22 — Vision cones and body shape (M4.9)
- Every outfield player of ours shows a **vision cone**: 60° each side of his facing, 11 m long (longer when the camera is far out), white, fading out, 0.4 opacity, with an eye in the middle. It turns with the player during playback, so the child sees what each player can and cannot see.
- `scene.vision`: `attackers` (default), `child` (only the child's player) or `none`. Opponents and goalkeepers never show one.
- The cone is a picture, not a rule: the `sees` rule still judges with 95° each side (peripheral vision). The cone shows where the player is looking.
- Every token has **shoulders and hands** across its facing, so an open or closed body reads at a glance.

## D23 — Pass in front, calmer races (M4.9)
- **`lead_pass {who, minM=2, maxM=12}`**: for a pass into space or a dribble release, the ball must go minM–maxM metres in front of the receiver (towards the goal he attacks). It is what tells "into space" from "to his feet". Half-position grace.
- **Who chases a pass into space:** the winner runs onto it; opponents run only if they were within 0.4 s of winning it, and stop 3 m short; the winner's teammates hold their positions. Before, everyone within 1.6 s ran, which pulled whole lines out of shape in story lessons.
- Stage views keep `scene.vision`.
- Fixture `open-the-half-space`: a five-stage story (move #8 so their #6 follows; #9 drops with an open body; one touch into space for #8; #7 comes inside between #5 and #3; #8 plays #7 in behind; finale).

## D24 — The app's puzzles and the app's own screen in the Studio
- **Why:** the Studio tested lessons in its own player and only read version 1 files, while the app plays version 2 puzzles with its own pitch, live hints and feedback. A coach's test has to show what the child gets.
- **Play-test runs the app's code.** `apps/studio/app-player.html` plays `ChallengeRunner` from `vendor/steadyball` unchanged, through react-native-web and CanvasKit, in a frame of a phone's size. It is a page of its own because the app reads the window's size and paints with WebGL. Answers are scored by the server's preview function (`previewResult`), and the phone gets the puzzle without its rules, as a child's phone does.
- **What is replaced** (`src/app-test/shims`): the network client, telemetry, the Energy sheet, storage, sound playback, vibration and the phone's language. Nothing that draws or judges.
- **Known differences from a phone:** a mouse instead of a finger, no vibration, points and Energy at 0, text laid out by the browser. Shirt numbers use Roboto, Android's font. Speed on a cheap phone can only be tested on one.
- **`react-native` resolves to `react-native-web`** for the whole workspace (`pnpm.overrides`), and Skia's native binaries are left out, so nothing native is downloaded. react-native-web stays on 0.21: Reanimated 4.7 reads files that 0.22 removed.
- **Version 2 files stay whole.** The editor still works on a version 1 lesson. `lesson.app` keeps the app's file, and `app-bridge.ts` writes back only the fields the coach changed, so opening and exporting gives the same file. A changed rule keeps its mistake tag; a new one gets the app's suggested tag.
- **One checker list:** the Studio's checks plus the app's validator (with the engine and all required languages). Either one blocks export.
- **The Studio package doesn't know the app:** it talks to an optional `AppAdapter`, which `apps/studio` provides. Without it, or for lessons with stages, the Studio's own player is used.
- `fail.default` is now allowed in a lesson's texts: it is the fallback in both formats.
