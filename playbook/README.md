# The playbook

One page per topic, `<concept>.md`, named by the concept id in `vendor/steadyball/docs/taxonomy.md`
(e.g. `cover-shadow.md`). Every player movement in a reel, and every challenge, comes from a page
here. A play no page describes is not allowed (`docs/reel-team.md`).

The Playbook writer writes a page the first time a topic is used. Ricco approves it by changing its
status to `approved`. After that, pages are reused and changed only when Ricco asks.

## Template

```markdown
# <Topic name>

Status: draft | approved
Concept: <concept id>
Playbook: core | <system: 4-4-2, positional play, …>

## Trigger
When the principle applies.

## Jobs by number
- **9:** position, run (straight or curved, and why), body shape, what he blocks or opens.
- **…**

## Measurable rules
Pitch coordinates: x 0–100 across (68 m), y 0–100 along (105 m), our team attacks towards y = 100
(`ai/PITCH_GUIDE.md`). Each rule must be something the engine or a script can measure.
- e.g. "At the press, the 9 is on the line between the GK and the far CB, within 2 m."

## Never
- Moves that break the principle, e.g. "The 9 runs to the goal while we press."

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
