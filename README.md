# Pitch Scenario Studio

Author tactical football micro-lessons on a 2D pitch and export them as validated lesson JSON.

## Setup

Needs Node 20+ and pnpm 9 (`npm install -g pnpm@9`).

```
pnpm install
pnpm verify      # type-check, layer rules, all tests
```

Other commands: `pnpm test`, `pnpm build`, `pnpm --filter @pss/schema json-schema`
(regenerates the JSON Schema files after a schema change).

## Layout

| Path | What |
|---|---|
| `packages/geometry` | Pitch maths in metres: landmarks, dynamic areas, paths |
| `packages/schema` | The lesson JSON contract (zod) + JSON Schema files in `json/` |
| `fixtures/` | The five reference lessons used as build tests |
| `templates/` | Example templates |
| `docs/decisions.md` | Decisions that refine the build brief |
| `TODO.md` | Progress by milestone |
