# Pitch Scenario Studio

Author tactical football micro-lessons on a 2D pitch and export them as validated lesson JSON.

## Setup

Needs Node 20+ and pnpm 9 (`npm install -g pnpm@9`).

```
pnpm install
pnpm verify      # type-check, layer rules, all tests
```

Check any lesson file (or a whole folder) with the full checker:

```
pnpm check:lesson fixtures
pnpm check:lesson path\to\my-lesson.json
```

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
| `apps/player-demo` | Player preview app with live layout checks |
| `fixtures/` | The five reference lessons used as build tests |
| `templates/` | Example templates |
| `docs/decisions.md` | Decisions that refine the build brief |
| `TODO.md` | Progress by milestone |
