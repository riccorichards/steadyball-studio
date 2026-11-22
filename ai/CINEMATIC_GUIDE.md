# Cinematic guide: stages, director, hints, finale

A story lesson feels like a match moment. The camera follows the play, the key area lights up, the child decides, the play continues, the child decides again, and the goal comes in slow motion. Use it when the coach asks for `STYLE: story`. Simple lessons can use a little of it too (a spotlight, a pulse), but keep it light.

## Director steps (in any script: intro, endings, finale)

None of them move players.

| step | fields | effect |
|---|---|---|
| `camera` | `to`: a rect `{x0,x1,y0,y1}` · `{ "preset": "pitch" }` (whole pitch) · `{ "preset": "focus" }` (the stage's task camera) · `{ "follow": "h9", "widthM": 30 }`; `ms` | eases the camera there over `ms`; `ms: 0` cuts instantly |
| `spotlight` | `on`: `{ "zone": rect or landmark }` · `{ "players": ["h8", "a6"] }` · `null` (off); `dim` 0–0.9 (default 0.5); `ms` (fade) | darkens everything except the area or players; **stays on, into the task**, until another spotlight changes it |
| `pulse` | `who`: players; `ms` | glowing rings around them while it runs |
| `reveal` | `zone`; `ms` (fade in) | outlines an area that **stays for the task** (good for younger children, but it gives a strong clue) |
| `slowmo` | `factor` 0.1–1; `ms` | slows the play down while it runs |
| `caption` | `text` `{ka, en}`, at most about 20 characters; `ms` | a big word on screen ("#9 is in behind!") |

**Timing:**
- `camera` and `caption` take their time: the next step in a sequential script waits for them.
- `spotlight`, `pulse`, `reveal` and `slowmo` run **alongside** the next step.
- A script lasts until its last effect has finished.
- At the freeze the camera always eases to the stage's `camera.focus` over 0.5 s, so an intro may end wide and the task will still zoom in.

## Shape of a story lesson

1. **Intro (3–5 s).**
   - Open wide: `camera` to a big rect, or `{ "preset": "pitch" }`, with `ms: 0`.
   - Show 1–3 actions that create the moment (passes, a run, a press).
   - Zoom to the focus with `camera` to `{ "preset": "focus" }` over 700–900 ms.
   - Light the decision area with `spotlight` (dim 0.4–0.6).
   - Draw attention with `pulse` on the key players for 900–1200 ms.
2. **Stage 1 task:** one clear decision.
3. **Stage 1 success ending:** what the good decision makes possible.
   - The pass arrives.
   - The camera widens (`camera` to a rect showing the next action).
   - The play continues: a teammate's run (`run_path`), with a defender following via a `follow` behaviour with lower `speedMps` so our player wins.
4. **Stage 2 intro (1.5–3 s):**
   - `camera` to `{ "preset": "focus" }`;
   - `pulse` on the new key player;
   - optionally a `caption`.
5. **Stage 2 task:** the next decision (often a `pass_sequence`, or a `drag` to support).
6. **Stage 2 success:** usually `play_answer`, then a `wait` of 300 ms.
7. **Finale (2–4 s):**
   - `slowmo` 0.4 for about 1500 ms;
   - a close `camera` near the goal;
   - `shoot` … `result: "goal"`.

   The victory card follows.

Keep 2–3 stages. Each stage teaches a step of **the same idea** (receive, then turn, then play forward; or open the lane, then find the runner).

### Positions carry over: plan them

A stage starts where the previous **success** ending finished, played from the stored solution.

**Before writing stage 2:** work out where everyone ends.
- The dragged player is at its solution spot.
- A `move` ends at its `to`, and a `run_path` at its last point.
- A `pass` gives the ball to its receiver.
- Players with `follow` or `press` behaviours have moved too. A follower ends about `gapM` behind its target if fast enough, and further behind if slower. Keep the stage 2 rules independent of exactly where a follower ends.

**Stage 2's camera** must contain those end positions.

## Hint ladder (every stage of a story; optional for simple lessons)

A good ladder gets more concrete step by step.

| level | afterWrong | shows |
|---|---|---|
| 1 | 1 | a `text` naming the idea in football words ("Get out of #6's shadow") |
| 2 | 3 | `showZones: true` plus `pulse` on the key players, or a `spotlight` on the decision area |
| 3 | 5 | `ghost: true` (the answer plays as a ghost) and a short `text` |

For ages 9–10, start earlier: 1, 2 and 4 mistakes. For `game-speed` lessons use at most 2 levels.

## Five story patterns

1. **Get open, then find the runner** (see `examples/story-run-behind.lesson.json`).
   - Stage 1: the child drags the 8 out of the DM's cover shadow.
   - The ball arrives; the 9 runs in behind; the CB follows, slower.
   - Stage 2: the child passes to the 9.
   - Finale: the 9 scores in slow motion.
2. **Third man.**
   - Stage 1: the direct pass is blocked, so the child chooses the bounce pass: 4 → 9 → 8 (`pass_sequence`).
   - The 8 turns into zone 14.
   - Stage 2: the child drags the 10 into the half-space so the 8 can play him.
   - Finale: the shot.
3. **Overload and switch.**
   - Intro: we draw their block to one side with short passes.
   - Stage 1: the child taps the far-side full-back (`tap_target`) who is free.
   - The switch arrives.
   - Stage 2: the child draws the full-back's run down the line (`path`, onside).
   - Finale: cross and header (`pass` lofted to a striker, then `shoot`).
4. **Press trigger (defending: `level: defend`).**
   - Intro: their CB receives with his back to play.
   - Stage 1: the child drags our 9 to curve his run so the CB's pass to the other CB is in his shadow (`in_shadow`).
   - Their pass goes to the full-back.
   - Stage 2: the child drags our 7 to cut the line to their winger (`in_shadow` / `min_distance`).
   - Finale: our team wins the ball and scores.
5. **Cut-back.**
   - Stage 1: the winger dribbles to the byline; the child drags the 9 back out of the crowd into the cut-back zone.
   - Stage 2: the child chooses between three spots (`choose`) for the late runner.
   - Finale: the first-time finish in slow motion.

## Simple lessons can still feel alive

- One `pulse` on the child's player at the end of the intro (800–1000 ms).
- A `spotlight` on the key area in the intro, if the scene is busy.
- A success ending that **finishes the move** (pass, then shot), not just a pass.
- A fail ending that **shows** the mistake: the pass is intercepted, the flag goes up, the defender steps in.

## Passing into space in a story

A `pass_space` stage fits naturally after a run: stage 1 the child gets #9 in behind (drag or path), stage 2 the child plays the ball into the space in front of him (`pass_space`), the finale is the finish. The success ending plays the pass and the runner collects it on his own; you don't need to write that pass.

## Puzzles stay quiet

With `assist: "none"` don't spotlight or pulse the player the child should move, in the intro or in hints before the last level: that gives the answer away. Show the whole area instead (`spotlight` on a zone covering the play, or no spotlight).

## Dribbles in a story

A `dribble` stage fits after a pass in: stage 1 the child finds #10 between the lines, stage 2 #10 carries at the last defender and releases #9 (a 2v1), the finale is #9's finish. The carry, any tackle and the release play by themselves; the success ending only needs `play_answer` and the next action.
