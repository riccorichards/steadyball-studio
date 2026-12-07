# The playbook

One page per topic, `<concept>.md`, named by the concept id in `vendor/steadyball/docs/taxonomy.md`
(e.g. `cover-shadow.md`). Every player movement in a reel, and every challenge, comes from a page
here. A play no page describes is not allowed (`docs/reel-team.md`).

The Playbook writer writes a page the first time a topic is used. Ricco approves it by changing its
status to `approved`. After that, pages are reused and changed only when Ricco asks.

## One topic, many situations

A topic is taught at many depths (`vendor/steadyball/docs/taxonomy.md`, "Depth ladder"), so a page
holds the principle once and then **situations**, from simple to complex. Each situation says which
depths use it.

- **Depth 1–2: the simplest picture that shows the idea.** A calm phase of play (usually midfield),
  and only the players the idea needs: typically the ball carrier, the player we hide, our presser,
  and at most one or two more so the picture makes sense. No goalkeeper, no full back line, no
  second idea. A child should see the idea at a glance, and it should look good.
- **Higher depths** add players, movement, pressure, other zones and systems: for example a press
  on the build-up from the back, with the goalkeeper and both centre-backs. Those scenes have many
  variations, so each variation is its own situation.

Ricco's rule (7 December 2026): don't put seven players on the pitch to show how a concept works at
level 1. Level 1 must be simple, especially for a child.

## Template

```markdown
# <Topic name>

Status: draft | approved
Concept: <concept id>
Playbook: core | <system: 4-4-2, positional play, …>

## The principle
What it is and why it works, in three or four sentences, true in every situation below.

## Situation A: <name> (depth 1–2)
- **Phase:** where on the pitch and what is happening (e.g. their 6 has the ball in midfield).
- **Players:** the fewest that show the idea, by team and number, with reference positions.
- **Trigger:** when the principle applies here.
- **Jobs by number:** each player: position, run (straight or curved, and why), body shape, what
  he blocks or opens. Their players too: what they do because of it.
- **Measurable rules:** pitch coordinates, x 0–100 across (68 m), y 0–100 along (105 m), our team
  attacks towards y = 100 (`ai/PITCH_GUIDE.md`). Each rule names the app's rule type, or says
  "script check".

## Situation B: <name> (depth 3–4)
…the same parts…

## Never
- Moves that break the principle in any situation, e.g. "The presser runs straight at the ball."

## Kid mistakes
They become the reel's "wrong way" beat and the challenges' wrong answers.
- …

## Kid words
| en | ka |
| --- | --- |
| … | … |

## Open questions
What the writer wasn't sure about, for Ricco. Empty once the page is approved.
```
