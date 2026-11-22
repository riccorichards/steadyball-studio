# TODO — Pitch Scenario Studio

The Studio builds *any* challenge. See `docs/decisions.md`.

## M0 — Decisions ✅
- [x] All decisions recorded in `docs/decisions.md`

## M1 — Core: geometry + schema
- [x] Monorepo scaffold (pnpm, TS strict, Vitest)
- [x] Layer-rule check (`pnpm check:layers`)
- [x] `@pss/geometry`: conversion, distance, angle, vision, clearance, shapes, paths, overlap nudge
- [x] Static landmarks
- [x] Dynamic areas + `resolveLandmark`
- [x] Unit + property tests (50 passing)
- [x] `@pss/schema`: Lesson, ScenarioSpec, Template (zod) + reference checks + JSON Schema export + migrations hook
- [x] 5 fixture lessons (build tests) + 1 example template
- [x] Gate: all fixtures validate (zod and JSON Schema) ✅

## M2 — Rules + checker
- [x] `@pss/sim`: deterministic scripts + behaviours (1/60 s), freeze state, endings
- [x] `@pss/rules`: all 12 rule types, margins, grace, correct/almost/wrong judge
- [x] `@pss/checker`: 17 headless checks, heatmaps, suggested fixes, random child
- [x] `pnpm check:lesson <file or folder>` command
- [x] `@pss/checker-render`: text collision, hidden players, touch sizes (done in M3)
- [x] Gate: fixtures pass; broken copies fail with the right reason ✅

## M3 — Player
- [x] Renderer (SVG in metres), camera with HUD-safe area, phase loop
- [x] Interactions: drag + rotate, path, pass sequence (with undo), choose, tap target
- [x] Juice: sounds (placeholders), slow-mo, ball trail, net ripple, shake, confetti, goal banner, lane/triangle glow, haptics
- [x] `onAttempt` / `onComplete` / `onNext` callbacks, time limit, retry, ka/en
- [x] Demo app (`pnpm demo`) with live layout checks and event log
- [x] Gate: installs alone (demo uses only @pss/player + @pss/schema) ✅
- [ ] Gate: 60 fps on a mid-range Android — **Ricco to confirm on a real phone** (`pnpm demo`, open the Network address)
- [ ] Replace placeholder sounds with recorded CC0 samples

## M4 — Studio
- [x] Layout: mode editor left, pitch centre, inspector + live checker right, timeline bottom
- [x] Challenge setup: blank or template (and save as template), interaction, rules toolbox (12 rules, plain-language forms)
- [x] Scene: palette, snapping (Alt = free), rotate handle, live metre readouts, camera tool + zoom check, overlays
- [x] Intro: 60 Hz recorder, timeline (lanes, retime, stretch, scrub, play), pass/shot/press/flag blocks
- [x] Task: interaction settings, demonstrate solution (all 5 types), heatmap, forgiveness slider, zones/bounds/options drawn on the pitch
- [x] Endings: success / any-fail / per-reason, child's-answer replay, opponent behaviours
- [x] Texts: ka/en side by side with counts; lesson details
- [x] Play-test: real player on two phones, live layout checks, random child ×20
- [x] Import any lesson JSON (lenient, with notes) → edit → export for SteadyBall
- [x] Undo/redo (200), autosave every 10 s, local adapter, export blocked on errors, clickable issues + Apply fix
- [x] Gate: rebuild the 5 fixtures from a blank lesson using Studio actions only ✅ (automated)
- [ ] Gate: Ricco rebuilds at least one fixture by hand in the browser (see `docs/studio-guide.md`)

## M4.5 — Story lessons ✅
- [x] Format: `stages[]` (up to 5 stages in all), `finale`, `hints[]` per stage, director steps (camera, spotlight, pulse, reveal, slow-mo, caption), behaviour `when` + follow speed — no version bump, old lessons unchanged
- [x] Engine: director cues, stage views (stage k starts where stage k−1's success ends), checker runs every stage + the finale
- [x] Player: camera shots, zoom-in at the freeze, spotlight carried into the task, pulses, reveals, captions, slow-mo, stage-to-stage flow, finale, hint ladder (text, zones, glow, spotlight, ghost), XP −25 % per hint level (floor 25 %), retry only the failed stage
- [x] Studio: stage strip (1 | 2 | + | Finale), Director lanes + forms, draw areas on the pitch, hint-ladder editor, play-test the whole story or one stage, "start after N mistakes" preview
- [x] Story fixture `story-run-behind` + gate: rebuilt with Studio actions only ✅
- [x] Fixed: an intro with an event at 0 ms froze the player (playback loop)
- [ ] Ricco builds his own story lesson in the browser

## M4.6 — SteadyBall look ✅
- [x] Player restyled to the pilot app's look (pitch, tokens, glow, zones, toasts, Check button, victory card); no DRAG ME / A-B-C badges
- [x] Checked in the browser on all six lessons
- [x] Connect SteadyBall: one `/lesson/[id]` page that plays any lesson JSON with `@pss/player` (delivered as a patch, applied)

## M4.7 — Passing into space + puzzles ✅
- [x] `pass_space` interaction (aim from the carrier, the ball goes to the spot, the race winner collects), lofted / speed / max length options
- [x] Race model (reaction, acceleration, interceptions, keeper only in his box), deterministic
- [x] Rules: `reaches_first`, `pass_clear`, `breaks_line`, `count_in_zone`, `gap_width`
- [x] Puzzles: `assist` levels, `reaction` before judging, `maxMoves` with a moves counter
- [x] Studio: pass target on the pitch, race readout, help-level section, forms for the new rules
- [x] Fixtures `through-ball` and `pull-the-cb`, rebuilt with Studio actions only ✅; checked in the browser
- [x] AI kit: `STYLE: puzzle`, unit order (practice → challenge → puzzle), race guidance, 2 new examples
- [ ] Bundle the new player into SteadyBall (`pnpm bundle:player ../steadyball2/vendor/pss-player`, then `npm install` there)
- [ ] "Learn" screen (illustration + short explanation) and unit unlocks in SteadyBall → M5

## M4.8 — Dribbling ✅
- [x] `dribble` interaction: draw the carry from the ball carrier; release none / to a teammate / into space
- [x] Carry simulation with tackles (1.2 m), behaviours reacting during the carry, the tackler breaking away in the replay
- [x] `engage` behaviour (cover the pass, step out, jockey goal-side, tackle)
- [x] Rules `keeps_ball`, `commits`; `pass_clear` and `breaks_line` for the release
- [x] Player: dotted carry trail, tap the teammate or aim the pass, redraw by pressing the carrier
- [x] Studio: dribble settings, engage form, draw the carry and set the release on the pitch, carry readout
- [x] Fixtures `two-v-one` and `escape-the-press`, rebuilt with Studio actions only ✅; checked in the browser
- [x] AI kit: dribble format, 2v1 / 1v2 recipes, 2 new examples
- [ ] Bundle the new player into SteadyBall

## M4.8.1 — fix
- [x] Recorded curved runs saved the player's facing on their first point ("Unrecognized key: facing"); fixed, and lessons saved with it are repaired when opened

## M4.9 — Vision cones and body shape ✅
- [x] Vision cone with an eye for our outfield players (`scene.vision`: attackers / child / none), live during playback
- [x] Shoulders and hands on every token
- [x] `lead_pass` rule (into space, not to feet); calmer race chases; 5-stage story fixture `open-the-half-space`
- [ ] Scanning and timing challenges (hidden information outside the cone, a scan action, decide before the ball arrives) → next

## M5 — Library + storage
- [ ] Library view (filter by topic/level/status, duplicate, make a variant), status workflow, pack export, Supabase adapter
- [x] Local adapter (done in M4)

## M6 — AI intake
- [x] Claude Project kit in `ai/`: instructions (modes lesson / curriculum / next / fix / variant; simple or story), format reference, pitch guide with Georgian words, cinematic guide, 7 checked examples
- [ ] Generate 10–20 lessons with it; list the checker errors that repeat
- [ ] Compiler with auto-repair, review queue, `PROMPT.md`
- [ ] Gate: 50-lesson batch on any topic compiles and is reviewable
