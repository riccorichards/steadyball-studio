# The playbook

One page per topic, `<concept>.md`, named by the concept id in `vendor/steadyball/docs/taxonomy.md`
(e.g. `cover-shadow.md`). Every player movement in a reel, and every challenge, comes from a page
here. A play no page describes is not allowed (`docs/reel-team.md`).

The Playbook writer writes a page the first time a topic is used, and the Playbook reviewer
approves it by changing its status to `approved` (rejections go to `reviews/`). After that, pages
are reused and changed only when Ricco asks. Ricco doesn't review pages; he can overrule anything.

## A node's levels (the beta)

Every node in the beta has the same flow (Ricco, 7 December 2026; the app's E296):

1. **Introduction** (`<concept>-d1`): shows and explains the concept in simple steps; hints help a
   child who is stuck. The reel is made from this level.
2. **Defender** (`-d2`) and **Attacking** (`-d3`): a little more challenge, still interesting; the
   child picks which comes first.
3. **Final mission** (`-d4`): challenges that mix several concepts the child already knows (cover
   shadow, half turn, scanning, offside, half spaces…), more complex as their avatar levels up.

The page follows these levels. Rules for every level:

- **Concept, not strategy.** A concept works in any zone of the pitch. A scene that depends on a
  system (a press on the build-up from the back, where every player moves by the team's plan) would
  have to tell the viewer which strategy is used. The beta doesn't: no system, no formation, no
  strategy, ever.
- **The fewest players that show the idea.** The Introduction is a calm moment, usually midfield,
  with typically three or four players: the ball carrier, the player we hide, our player, and at
  most one more. No goalkeeper, no back line, no second idea. A child should see the idea at a
  glance, and it should look good. Ricco: "You don't need seven players to show how the concept
  works at level 1."
- The Final mission mixes concepts, so it is built from the other concepts' pages; this page only
  says how its own concept appears in a mission, if at all.

## Template

```markdown
# <Topic name>

Status: draft | approved
Concept: <concept id>
Playbook: core (no system or strategy)

## The principle
What it is and why it works, in three or four sentences, true in any zone.

## Introduction (<concept>-d1): <the moment, in a few words>
- **Phase:** where on the pitch and what is happening (e.g. their 6 has the ball in midfield).
- **Players:** the fewest that show the idea, by team and number, with reference positions, and
  why these players.
- **Trigger:** when the principle applies here.
- **Jobs by number:** each player: position, run (straight or curved, and why), body shape, what
  he blocks or opens. Their players too: what they do because of it.
- **Measurable rules:** pitch coordinates, x 0–100 across (68 m), y 0–100 along (105 m), our team
  attacks towards y = 100 (`ai/PITCH_GUIDE.md`). Each rule names the app's rule type, or says
  "script check".

## Defender (<concept>-d2)
The same parts, a little more challenge. Or "to write when the Defender lessons are made".

## Attacking (<concept>-d3)
The same parts, seen from the attacking side. Or "to write when the Attacking lessons are made".

## Final mission (<concept>-d4)
How this concept appears in missions that mix it with others, if at all.

## Never
- Moves that break the principle, e.g. "The presser runs straight at the ball."

## Kid mistakes
They become the reel's "wrong way" beat and the challenges' wrong answers.
- …

## Kid words
| en | ka |
| --- | --- |
| … | … |

## Decisions
What the writer chose where unsure, one line of reason each. The reviewer checks them.
```
