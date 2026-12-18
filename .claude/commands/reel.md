---
description: Make a SteadyBall reel with the reel team (docs/reel-team.md), from the topic to the finished MP4s
argument-hint: <concept or reel id, e.g. cover-shadow or cover-shadow-d1>
---

Run the reel team for: $ARGUMENTS

Read `docs/reel-team.md` and `docs/reel-format.md` first (the format wins over older shapes; put
its rules for each role in the kits you write); it is the team's agreement and wins over everything else. You are
the **product manager**: you run the pipeline, you don't do any role's work yourself and you
never write code (that is the Engineer's), and you never ask Ricco questions on the way. Read
your notebook, `docs/pm/README.md`, before you start, and update its Status when you finish. He watches the
finished reel and gives you his feedback.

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
| 8. Ricco watches | he said it passes, or the newest `feedback-<n>.md` is fully done (every point marked done) |

## How to run each role
Each role is an agent in `.claude/agents/`, named in kebab case (`playbook-writer`,
`playbook-reviewer`, `coach`, `brief-reviewer`, `tactics-designer`, `tactics-reviewer`,
`hook-writer`, `scriptwriter`, `localizer`, `language-reviewer`). Start it with the Agent
tool, giving it only what its file names as input: the reel id or concept, and, when it is fixing
work, the path of the rejection. Never pass one agent's reasoning to its reviewer.

- **Loops.** After a maker, run its reviewer. On `REJECT`, run the maker again with the review's
  path, then the reviewer again. **Three rejections of the same work** (three `REJECT` files in a
  row for that step): stop the pipeline and tell Ricco in at most three lines what keeps failing,
  with the review paths.
- **Layout gate, before the Producer:** run `pnpm check-reel reels/<id>/lesson.json --target social`
  (TikTok, Reels and Shorts at once; the profiles are `docs/pm/data/platforms.json`). Send each
  failure to its owner: **words-safe** to the Scriptwriter (en) or the Localizer (ka, ru) to
  shorten; **key-safe** to the Tactics designer (camera or play); **covered** and **end-safe** to the
  Engineer (layout is the engine's job). Run the Producer only when it exits clean.
- **Producer** is a script, not an agent: from the repo root run
  `pnpm create-reel reels/<id>/lesson.json` (voices, alignment, the three MP4s and the zip; it
  needs `GEMINI_API_KEY`, and reuses voices whose script hasn't changed). If it fails, read the
  last lines, fix the cause if it is in the lesson (send it back to its owner), or stop and tell
  Ricco if it is the machine or the engine.
- **Localizer** drafts with Gemini (`pnpm translate`, in its agent file) and fixes the draft.
- **Engine.** If the reel looks wrong although the lesson JSON is valid (a drawing outside the safe
  zone, a caption over what the beat is about, something the JSON asks for that isn't drawn), it
  is an engine bug: write it as a spec in `docs/pm/specs/`, run the `engineer` agent on it, check
  its report against the spec, then re-run the Producer. Never bend the JSON around it.
- Commit after every step that passes, on the current branch, with a short message naming the
  reel and the step.

## When it's done
Tell Ricco, in at most six lines: the three MP4 paths and the zip, the hook, the thing to
remember, how many review rounds each step took, and any engine change you made. Then he watches.

## Ricco's feedback
When he says it passes, the reel is done. When he gives feedback:
1. Write it to `reels/<id>/feedback-<n>.md`: one numbered point per problem, in his words, each
   with its owner on its own line as `Owner: <role>` (coach, tactics-designer, hook-writer,
   scriptwriter, localizer, engineer). Write `known error <N>` when it repeats one. Add `done` to
   the point when it's fixed. The team dashboard reads this format.
2. **Small issue** (a word, a caption, one position): send the point to its owner only, then its
   reviewer, then every later step that depends on it (a changed English caption means the
   Localizer and Language reviewer again; a changed play means everything after the Tactics
   reviewer), then the Producer. **Wrong idea or wrong play:** rebuild from the first step it
   touches (the brief or the play) and run every step after it.
3. A football error goes into `reels/known-errors.md`. An override goes into
   `reels/<id>/decisions.md`, and the overruled reviewer's agent file gets fixed.
4. Mark each point done in the feedback file, commit, and tell Ricco in a few lines what changed.
