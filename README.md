# Pitch Scenario Studio

Author tactical football micro-lessons on a 2D pitch and export them as validated lesson JSON.

## Setup

Needs Node 20+ and pnpm 9 (`npm install -g pnpm@9`).

```
git submodule update --init    # the app's code, which the Play-test runs
pnpm install
pnpm verify      # type-check, layer rules, all tests
```

Check any lesson file (or a whole folder) with the full checker:

```
pnpm check:lesson fixtures
pnpm check:lesson path\to\my-lesson.json
```

Open the Studio (the coach's editor) on a laptop:

```
pnpm studio
```

`docs/studio-guide.md` walks through building a lesson. The Play-test runs the app's own puzzle
screen from `vendor/steadyball` (D24).

Get the latest Studio, with the app version it was tested with: `pnpm studio:update`. When the app
itself has changed since then: `pnpm vendor:update`, then `pnpm verify`.

Play the lessons in the player preview:

```
pnpm demo
```

Open the `Local` address on your computer. To test on a phone, connect it to the same Wi-Fi
and open the `Network` address Vite prints; on a phone the player fills the screen.

Render PNG previews of each lesson (no browser needed): `pnpm snapshot`.

Other commands: `pnpm test`, `pnpm build`, `pnpm --filter @pss/schema json-schema`
(regenerates the JSON Schema files after a schema change).

## Layout

| Path | What |
|---|---|
| `packages/geometry` | Pitch maths in metres: landmarks, dynamic areas, paths |
| `packages/schema` | The lesson JSON contract (zod) + JSON Schema files in `json/` |
| `packages/sim` | Deterministic 60 Hz simulation of intros, endings and opponent behaviours |
| `packages/rules` | Rule evaluators and the correct / almost / wrong judge |
| `packages/checker` | The lesson checker: blocks export on errors, heatmaps, suggested fixes |
| `packages/checker-render` | Layout checks on a rendered player: overlapping text, hidden players, touch sizes |
| `packages/player` | The child's phone player (React): pitch, interactions, sounds, celebrations |
| `packages/studio` | The coach's editor (React): `<Studio adapters={…} />` |
| `packages/adapter-local` | Default storage: lessons in the browser |
| `apps/studio` | The Studio as its own app (`pnpm studio`) |
| `apps/player-demo` | Player preview app with live layout checks |
| `fixtures/` | The reference lessons used as build tests (five single-task lessons and one story lesson) |
| `templates/` | Example templates |
| `docs/decisions.md` | Decisions that refine the build brief |
| `TODO.md` | Progress by milestone |

## Reels (E280)

Lesson stories become 9:16 reels, one MP4 per language, played with **the app's own code**: the
app repo sits in `vendor/steadyball` as a git submodule at a fixed commit, and the reels use its
`@steadyball/playback` (beats, timeline, drawings, sound timing) and `@steadyball/visuals`
(stadium, players, ball, arrows, zones), painted as SVG. A reel looks like the app because it is
the same numbers.

```bash
git submodule update --init                     # first time, after cloning
pnpm install
pnpm reel path/to/lesson.json --lang ka,en,ru   # → out/<lesson-id>.<lang>.mp4
pnpm reel path/to/lesson.json --voice ./voices  # with the lesson's voice files
pnpm vendor:update                              # move to the app's latest main
```

Where the app waits for a tap, the reel holds long enough to read the caption (or hear the
voice); a question shows its answers, then lights the right one. The sounds are the app's
(`apps/mobile/assets/sfx`). Remotion is free for teams of up to three people.
