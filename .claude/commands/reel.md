---
description: Make a SteadyBall reel with the reel team (docs/reel-team.md), from the topic to the finished MP4s
argument-hint: <concept or reel id, e.g. cover-shadow or cover-shadow-d1>
---

Run the reel team for: $ARGUMENTS

Read `docs/reel-team.md` first; it is the team's agreement and wins over everything else. You are
the director's assistant: you run the pipeline, you don't do any role's work yourself, and you
never ask Ricco questions on the way. He watches the finished reel.

## The reel
- If the argument is a concept (e.g. `cover-shadow`), the reel is its Introduction:
  `<concept>-d1`. If it is a reel id (`<concept>-d<n>`), use it.
- Everything for the reel lives in `reels/<id>/`; the playbook page is `playbook/<concept>.md`.

## Resume where the files say
Look at what exists and start at the first step that isn't done:

| Step | Done when |
| --- | --- |
| 1. Playbook writer → Playbook reviewer | `playbook/<concept>.md` has `Status: approved` |
| 2. Coach → Brief reviewer | `reels/<id>/brief.md` has `Status: approved` |
| 3. Tactics designer → Tactics reviewer | the newest `reels/<id>/reviews/tactics-<n>.md` starts with `PASS`, and `lesson.json` hasn't changed since |
| 4. Hook writer | `reels/<id>/hooks.md` has a `Chosen:` line |
| 5. Scriptwriter | no `[draft]` left in `lesson.json` |
| 6. Localizer → Language reviewer | the newest `language-<n>.md` starts with `PASS` |
| 7. Producer | `out/<id>/<id>.{ka,en,ru}.mp4` and `out/<id>/<id>.zip` are newer than `lesson.json` |
| 8. Critic | the newest `critic-<n>.md` starts with `PASS` |

## How to run each role
Each role is an agent in `.claude/agents/`, named in kebab case (`playbook-writer`,
`playbook-reviewer`, `coach`, `brief-reviewer`, `tactics-designer`, `tactics-reviewer`,
`hook-writer`, `scriptwriter`, `localizer`, `language-reviewer`, `critic`). Start it with the Agent
tool, giving it only what its file names as input: the reel id or concept, and, when it is fixing
work, the path of the rejection. Never pass one agent's reasoning to its reviewer.

- **Loops.** After a maker, run its reviewer. On `REJECT`, run the maker again with the review's
  path, then the reviewer again. **Three rejections of the same work** (three `REJECT` files in a
  row for that step): stop the pipeline and tell Ricco in at most three lines what keeps failing,
  with the review paths.
- **Producer** is a script, not an agent: from the repo root run
  `pnpm create-reel reels/<id>/lesson.json` (voices, alignment, the three MP4s and the zip; it
  needs `GEMINI_API_KEY`, and reuses voices whose script hasn't changed). If it fails, read the
  last lines, fix the cause if it is in the lesson (send it back to its owner), or stop and tell
  Ricco if it is the machine or the engine.
- **Critic.** On `REJECT`, send each problem to its owner: the Tactics designer (then the Tactics
  reviewer again, and every later step re-runs), the Hook writer, the Scriptwriter, or the
  Localizer (then the Language reviewer). Then the Producer and the Critic again. A problem owned
  by the **engine** can't be fixed in the lesson: finish the rest and report it to Ricco.
- Commit after every step that passes, on the current branch, with a short message naming the
  reel and the step.

## When it's done
Tell Ricco, in at most six lines: the three MP4 paths and the zip, the hook, the thing to
remember, how many review rounds each step took, and anything owned by the engine. He watches the
reel and can overrule any agent: his overrides go in `reels/<id>/decisions.md`, and a reviewer he
overrules gets its agent file fixed so it doesn't happen again.
