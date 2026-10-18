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

## M5 — Library + storage
- [ ] Library view (filter by topic/level/status, duplicate, make a variant), status workflow, pack export, Supabase adapter
- [x] Local adapter (done in M4)

## M6 — AI intake
- [ ] Compiler with auto-repair, review queue, `PROMPT.md`
- [ ] Gate: 50-lesson batch on any topic compiles and is reviewable
