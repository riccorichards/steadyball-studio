# Lesson format (schemaVersion 1)

A lesson is one JSON object. Every object is **strict**: a key that is not listed here is an error. Optional fields can simply be left out (never write `null` unless it says so).

```jsonc
{
  "schemaVersion": 1,
  "id": "third-man-switch",          // slug: lowercase letters, digits, dashes; 2–64 chars; unique
  "meta": { … },
  "scene": { … },                     // players, ball, task camera
  "intro": Script,                    // plays before the freeze
  "interaction": { … },               // what the child does
  "rules": [ Rule, … ],               // how the answer is judged (at least 1)
  "solution": { … },                  // the ideal answer (must pass every rule)
  "outcomes": { "success": Script, "fail": Script | { "<failKey>": Script, "default": Script } },
  "text": { … },                      // what the child reads
  "rewards": { "xp": 25 },
  "hints": [ Hint, … ],               // optional: help after mistakes (stage 1)
  "stages": [ Stage, … ],             // optional: stages 2, 3… (story lessons)
  "finale": Script,                   // optional: cinematic ending after the last stage
  "timing": { "timeLimitMs": 15000 }  // optional
}
```

## meta

| field | value |
|---|---|
| `title` | `{ "ka": "…", "en": "…" }` short title |
| `topic` | slug, e.g. `third-man`, `cover-shadow`, `runs-in-behind`, `cut-back`, `pressing` |
| `level` | `recognize` (spot it) · `decide` (choose) · `execute` (do it precisely) · `defend` · `game-speed` |
| `difficulty` | 1–50 (rough guide: recognize 5–15, decide 10–25, execute 20–35, game-speed 30–50) |
| `ageBand` | `"9-10"` or `"11-13"` |
| `positions` | optional, e.g. `["MID", "ATT"]` (GK, DEF, MID, ATT) |
| `tags` | optional list of words |
| `status` | `"draft"` (AI lessons) |
| `source` | `"ai"` |

Typical player counts per level (more or fewer gives a warning): recognize 2–6, decide 3–8, execute 4–10, defend 4–10, game-speed 6–14. Ages 9–10 should use tap interactions (`pass_sequence`, `choose`, `tap_target`): dragging is fiddly for them.

## scene

```json
"scene": {
  "camera": { "focus": { "x0": 34, "x1": 84, "y0": 24, "y1": 66 } },
  "players": [
    { "id": "h4", "team": "home", "number": 4, "role": "CB", "at": { "x": 40, "y": 30 }, "facing": 20 },
    { "id": "h8", "team": "home", "number": 8, "role": "CM", "at": { "x": 56, "y": 60 }, "facing": 180, "highlight": true },
    { "id": "a6", "team": "away", "number": 6, "role": "DM", "at": { "x": 52, "y": 52 }, "facing": -170 },
    { "id": "a1", "team": "away", "number": 1, "role": "GK", "at": { "x": 50, "y": 97 }, "facing": 180, "isGK": true }
  ],
  "ball": { "holder": "h4" },
  "overlays": [ { "landmark": "offsideLine.away", "style": "line" } ]
}
```

- **Players:** 1–22. `id` is short lowercase: use `h<number>` for our team (`team: "home"`) and `a<number>` for opponents (`"away"`). `number` is 1–99, `role` is at most 12 characters (CB, RB, DM, CM, AM, LW, ST, GK…).
- **The child's player** has `"highlight": true` and is drawn in yellow. Use it on exactly one home player, normally the one the child moves or decides for.
- **Facing** is in degrees: `0` faces the opponent goal (up the screen), `90` faces the right touchline, `180` faces our own goal, `-90` faces the left touchline.
- **Ball:** `{ "holder": "h4" }` (at a player's feet) or `{ "at": { "x": 50, "y": 50 } }` (loose).
- **Camera:** `camera.focus` is the rectangle that must stay visible during the task. See the camera rules in `PITCH_GUIDE.md`.
- **Overlays** (optional) are drawn during the task.
  - Styles: `"hint"` (outline), `"zone"` (filled), `"line"`.
  - Use them to teach a concept, such as `offsideLine.away` or `coverShadow(a6)`. Do not use them to give away the answer zone.

`scene.vision` (optional): `"attackers"` (default: a vision cone for every outfield player of ours), `"child"` (only the child's player) or `"none"`. Use `"child"` when the scene is crowded or the lesson is about one player's view.

### Opponent behaviours (optional, on a player)

These run in the **endings** (after Check). Add `"when": "always"` to make them run in the intro too.

| behaviour | fields | what it does |
|---|---|---|
| `{ "kind": "follow", "target": "h9", "gapM": 2, "speedMps": 4.5 }` | `speedMps` optional, default 7 | chases a player, staying `gapM` away; slower than the runner means the runner wins the race |
| `{ "kind": "press", "target": "h8", "speedMps": 5 }` | | runs at the player |
| `{ "kind": "holdLine", "withIds": ["a4", "a5"] }` | | keeps the defensive line together |
| `{ "kind": "cover", "zone": "zones.14" }` | | moves to protect an area |
| `{ "kind": "engage", "target": "h10", "mark": "h9", "engageM": 7, "speedMps": 5 }` | `mark`, `engageM` (7), `speedMps` (5) optional | 1v1 / 2v1 defending: covers the pass to `mark` until the ball carrier `target` comes within `engageM`, then steps out, takes up a spot goal-side of him at arm's length (1.8 m) and backs off slower than he comes on. A carrier who keeps driving at him gets tackled |

Don't also give that player `move` or `rush` steps in the same ending: the step wins while it runs (you get a warning).

## interaction: what the child does

| type | `who` | the child… | solution | rules that fit |
|---|---|---|---|---|
| `drag` | players the child can move | drags a player to a spot (and turns them if `allowRotate: true`) | `"moves": { "h8": { "at": {x,y}, "facing": 30? } }` | `in_zone`, `out_of_shadow`, `in_shadow`, `lane_open`, `sees`, `min_distance`, `max_distance`, `diagonal_behind`, `count_in_zone`, `gap_width`, `breaks_line` (with `to`) |
| `path` | the runner (one) | draws a run with a finger | `"moves": { "h11": { "path": [start, …, end] } }`: the first point is the runner's position | `onside_at_pass`, `path_clear`, `in_zone` (end of the run), `diagonal_behind`, `min_distance` |
| `pass_space` | teammates who may run onto the ball (add `lead_pass` so a pass to feet fails) | drags from the ball carrier to an empty spot: the pass goes into space and the fastest player gets there | `"passTo": {x,y}` | `pass_clear`, `reaches_first`, `breaks_line`, `onside_at_pass` |
| `dribble` | the ball carrier (exactly one) | draws a carry from the player on the ball; opponents react and can tackle; then (optionally) taps a teammate or a spot for the pass | `"moves": { "h10": { "path": [start, …, end] } }` (first point = the carrier) plus `"release": "h9"` or `{x,y}` | `keeps_ball`, `commits`, `pass_clear`, `in_zone`, `lane_open`, `min_distance`, `max_distance`, `breaks_line` |
| `pass_sequence` | players who can receive | taps players in order to pass; the ball holder is always first | `"sequence": ["h4", "h9", "h8"]` (holder first) | `sequence` |
| `choose` | `[]` | picks one of 2–4 marked spots | `"pick": "b"` (option id) | `picks` |
| `tap_target` | `[]` | taps a player (or a spot) | `"pick": "h8"` (or `{x,y}`) | `picks` |

Extra interaction fields:
- **drag:** `allowRotate` (true/false); `bounds` is where a drop is allowed, as a rect `{x0,x1,y0,y1}` or `{ "landmark": "box.opp" }`. Dropping outside snaps back and doesn't count as a try.
- **path:** `"path": { "maxLengthM": 35, "runSpeedMps": 7, "passAfterM": 12 }`. The pass is played after the runner has run `passAfterM` metres.
- **choose:** `"options": [ { "id": "a", "at": {x,y} }, { "id": "b", "at": {x,y} } ]`, 2–4 of them, at least 6 units apart.
- **drag, puzzles:** `maxMoves` (1–11, at most the number of players in `who`): the child may move only this many of them. A third drag is refused; dropping a player back on his start spot frees the move again. The solution must use at most `maxMoves` moves.
- **pass_space:** `"pass": { "lofted": false, "speedMps": 20, "maxLengthM": 45 }`, all optional. A ground ball travels at 20 m/s and can be cut out anywhere along its line; a lofted ball (`lofted: true`) travels at 13 m/s and can only be cut out in its first 3 m. `maxLengthM` limits how far the child can aim.
- **dribble:** `"dribble": { "release": "none" | "player" | "space", "to": ["h9"], "maxLengthM": 25, "speedMps": 5 }`. `release` none (default): the carry is the whole answer. `player`: after the carry the child taps one of the teammates in `to`. `space`: the child aims a pass into space from the end of the carry (the race below decides it). `maxLengthM` limits the carry (default 25 m); `speedMps` is the speed with the ball (default 5, slower than a run).
- **tap_target:** `tapRadiusM` (optional) is the radius of a correct tap on empty space.

`solution.tolerance` is required: `{ "radiusM": 1.5 }`, from 1 to 3. This is the forgiveness around the solution spot. Add `"facingDeg": 20` for turn tasks; at `recognize` and `decide` levels it must not go below 15.

## rules: how the answer is judged

Each rule is `{ "type": …, "failKey": "shadow", "weight": "must" | "soft" (optional), "params": { … } }`.

- All `must` rules passing means **correct**. A `soft` rule failing alone gives **almost**, which still counts as solved and shows `text.almost`.
- The **first** failing must rule, in array order, picks the fail text and the fail ending. So put the most important rule first.
- `failKey` uses letters, digits and `_` only. Several rules may share one key.

| type | params | passes when… |
|---|---|---|
| `in_zone` | `who`, `zone` (landmark id or rect), `toleranceM?` | the player ends inside the zone |
| `lane_open` | `from`, `to`, `clearanceM?` (default 2.5) | no opponent within 2.5 m of the straight pass line between them |
| `out_of_shadow` | `who`, `presser`, `lengthM?` (15), `halfAngle?` (20) | `who` is NOT in the presser's cover shadow: the cone behind the presser as seen from the ball, 20° each side and 15 m long |
| `in_shadow` | `presser`, `target`, `lengthM?`, `halfAngle?` | the target IS in the presser's shadow (defending: the child's player blocks a pass to the target) |
| `sees` | `who`, `targets` (players, `"ball"`, landmark ids or points), `halfAngle?` (95) | every target is within the player's field of view, judged by `facing` |
| `diagonal_behind` | `who`, `defender`, `minDeg`, `maxDeg` | the runner is behind the defender at an angle between min and max (0° = straight behind, towards the goal the defender protects) |
| `onside_at_pass` | `who`, `passAfterM` | at the moment of the pass the runner is not beyond the second-last defender (level is onside); use the same `passAfterM` as the interaction |
| `path_clear` | `who`, `minM?` (1) | the drawn run never comes closer than `minM` to an opponent |
| `sequence` | `order` (holder first) or `anyOf` (list of orders) | the passes are tapped in exactly this order |
| `min_distance` | `who`, `from` (id, list or `{ "team": "away" }`), `m` | the player is at least `m` metres from all of them |
| `max_distance` | `who`, `to` (id, `"ball"`, landmark or point), `m` | the player is within `m` metres |
| `reaches_first` | `who`, `marginM?` (1) | `pass_space`: `who` gets to the ball first, at least `marginM` metres ahead of the fastest opponent (the goalkeeper only counts inside his own box) |
| `pass_clear` | `clearanceM?` (0.5) | `pass_space` or a `dribble` release: no opponent can reach the line of the pass before the ball does |
| `breaks_line` | `line` (2+ defenders), `to?` | the pass target (the `pass_space` spot, or player `to`) ends beyond the line those defenders form |
| `count_in_zone` | `zone`, `team` (`home`/`away`), `min?`, `max?` | the number of that team's players inside the zone is within min–max (overloads: "3 of ours in the half-space") |
| `gap_width` | `a`, `b`, `m` | players `a` and `b` (usually two defenders) end at least `m` metres apart: a gap has opened |
| `lead_pass` | `who`, `minM?` (2), `maxM?` (12) | `pass_space` or a `dribble` release: the ball goes between minM and maxM metres **in front of** `who` (towards the goal he attacks), not to his feet. Use two of them with different failKeys to tell "to his feet" from "too far" |
| `keeps_ball` | `marginM?` (0) | `dribble`: nobody tackles the carrier during the carry (an opponent within 1.2 m wins the ball) |
| `commits` | `who` (a defender), `m?` (5) | `dribble`: when the ball is released, that defender is within `m` metres of the carrier, so he has committed to the ball |
| `picks` | `correct` (option id / player id / landmark, or a list) | `choose` / `tap_target` answer is one of them |

The checker also requires:
- **Doing nothing must fail.** The start position fails at least one must rule.
- **The solution must pass.** It passes every rule, even when moved 1 m in any direction.
- **The correct region is not tiny.** It is at least 1.5 m in radius on the phone.
- **Zones are honest.** A target zone must not be mostly wrong: if most of a zone fails the other rules, shrink it.

## Scripts: intro, endings, finale

```json
{ "mode": "sequential", "steps": [ Step, … ] }      // one after another
{ "mode": "parallel",   "steps": [ Step, … ] }      // all at once
```
Nest with `{ "kind": "group", "script": { "mode": "parallel", "steps": [ … ] } }`.

**Action steps:**

| step | fields |
|---|---|
| `move` | `who`, `to` (`{x,y}` or `{ "landmark": "zones.14" }`), `ms`, `face?` (degrees or `"ball"`) |
| `run_path` | `who`, `path` (points, first = where they are), `ms` |
| `pass` | `from`, `to` (player id or `{x,y}`), `ms` (600–900), `lofted?`, `interceptedBy?` (an opponent cuts it out: fail endings) |
| `shoot` | `from`, `target` (`"goal"` or `{x,y}`), `ms`, `result` (`"goal"`, `"save"`, `"wide"`) |
| `rush` | `who`, `at` (player), `ms`: an opponent closes someone down |
| `flag` | `reason: "offside"`: the referee's flag |
| `wait` | `ms` |
| `play_answer` | replays the child's answer: their run with its timed pass, or their pass sequence (drag answers are already in place) |

**Director steps** never move players; see `CINEMATIC_GUIDE.md`: `camera`, `spotlight`, `pulse`, `reveal`, `slowmo`, `caption`.

Timing:
- `ms` is 0–30000.
- Players run at most 7 m/s, so a 14 m run needs at least 2000 ms. One unit across is 0.68 m and one unit up the pitch is 1.05 m.
- Keep simple intros at 1–2.5 s and story intros at 3–5 s.

**Endings:**
- `outcomes.success` plays after a correct answer, starting from the solution. Typical content: the pass arrives, the run, the shot or goal.
- `outcomes.fail` is either one script, or one script per `failKey` plus `"default"`. Show the consequence:
  - `pass` … `interceptedBy`;
  - `flag`;
  - `rush`;
  - `play_answer` followed by what goes wrong.

## text

```json
"text": {
  "banner":  { "ka": "…", "en": "…" },               // the task, ≤ 60 characters
  "hint":    { "ka": "…", "en": "…" },               // optional, behind the "?" button
  "fail":    { "shadow": { "ka": "…", "en": "…" } }, // one per failKey, ≤ 90 characters
  "almost":  { "ka": "…", "en": "…" },               // optional, for soft rules
  "success": { "ka": "…", "en": "…" },
  "lessonLine": { "ka": "…", "en": "…" }             // the takeaway (stage 1 / whole lesson)
}
```
A fail text with two sentences shows the first as the toast title: "The lane is closed! Step out of #6's shadow."

## rewards

`{ "xp": 20 }`. As a guide, use 15–25 for simple lessons and 40–60 for stories. `speedBonus: { "underSeconds": 8, "xp": 5 }` is for `recognize` level only.

## Passing into space: how the race is decided

The engine plays a simple race that a coach can predict:
- **Ball:** a straight line at 20 m/s on the ground (13 m/s lofted).
- **Reaction:** attackers react in 0.15 s plus up to 0.35 s if they must turn round; defenders need 0.5 s plus up to 0.3 s to read the pass.
- **Running:** the first 5 m from a standstill at about 5.5 m/s, then 7 m/s (or the behaviour's `speedMps`, if slower). An attacker already facing the right way (within 45°) is at full speed at once. A player reaches the ball 1 m away.
- **Goalkeeper:** comes only for balls inside his own box.
- **Cut out:** a ground pass is cut out when an opponent can reach any point of its line before the ball; a lofted pass only in its first 3 m.

So a good through ball goes **beyond the defensive line, into the space in front of the runner and away from the defenders and the keeper's box**. To feet means a defender steps in; too long means the keeper wins. Make the correct window at least 4 m across. In the Studio, the race readout shows who gets there and by how much.

## Dribbling: how the carry plays

- The carrier runs the drawn path with the ball at `speedMps` (default 5 m/s). The carry is cut at `maxLengthM`.
- **During the carry, opponents with a behaviour react** (`engage`, `press`, `follow`…). Opponents without one stand still, but they still tackle if the carrier passes within 1.2 m of them.
- **Tackle:** the moment any opponent is within 1.2 m of the carrier, he wins the ball. The carry stops; the tackler breaks away with the ball.
- **The rules judge the moment of the release** (the end of the carry): where everyone is then. `lane_open`, `min_distance`, `in_zone` and the rest work as usual on that picture.
- The release pass is played by the success ending's `play_answer` (and by fail endings that have it). A release to a teammate that a defender can reach is cut out.
- The carry and the tackle always play before the ending, so you don't write them.

**2v1 recipe** (see `examples/two-v-one.lesson.json`): the carrier about 13 m from one defender; the partner wide and a little ahead; the defender has `engage` with `mark` on the partner. Rules in this order: `keeps_ball` ("tackled"), `commits` on the defender ("early"), `pass_clear` ("lane"). Right answer: drive at the defender until he steps out, then pass. Too early: he still covers the pass. Too late: tackled.

**1v2 recipe** (see `examples/escape-the-press.lesson.json`): two pressers with `press` on the carrier at 4.5 m/s (slower than the carry), `release: "none"`, rules `keeps_ball` and `in_zone` on the free side.

## Puzzles: less help, more thinking

A puzzle is a harder task for children who have already done the guided lessons on an idea. Three fields (on the lesson, or on one stage) control the help:

- `"assist": "full" | "some" | "none"` (default `full`):
  - `full`: everything shows (the child's player glows, lanes and halos light up, the spotlight from the intro stays);
  - `some`: no halos, no lane glow, the intro's spotlight switches off at the task;
  - `none`: also no yellow child's player and no hint button. The child has to read the whole picture.
- `"reaction": { "ms": 2000 }` (200–4000, drag tasks only): after Check, the moved players run to their spots over this time while the opponents' behaviours react (a `follow` defender tracks his man). **The rules judge the picture after the reaction.** Use it for "drag the 9 away so his marker follows and frees the 10".
- `interaction.maxMoves` (above): limits how many players the child may move.

Typical puzzle: `assist: "none"`, a drag with 3–4 movable players and `maxMoves: 2`, one decoy run that pulls a defender (`follow` behaviour + `reaction`), and rules on the result (`in_zone`, `lane_open`, `min_distance`, `gap_width`, `count_in_zone`). Hints, if any, start late (after 2+ mistakes). The checker warns when a ghost hint comes too early in a puzzle.

## Hints (per stage)

```json
"hints": [
  { "afterWrong": 1, "text": { "ka": "…", "en": "…" } },
  { "afterWrong": 3, "showZones": true, "pulse": ["h8", "a6"], "spotlight": { "zone": { "x0": 52, "x1": 82, "y0": 40, "y1": 64 } } },
  { "afterWrong": 5, "ghost": true, "text": { "ka": "…", "en": "…" } }
]
```
- Up to 5 levels, with `afterWrong` rising (1–10). Every level must show something.
- The fields are:
  - `text`;
  - `showZones` (outlines the `in_zone` zones);
  - `reveal` (a list of zones);
  - `pulse` (players);
  - `spotlight` (`{ "zone": … }` or `{ "players": [...] }`);
  - `ghost` (plays the answer).
- Levels add up as mistakes grow. Each level used costs 25% of the XP, never going below 25%.

## Stages (story lessons)

The top-level task is stage 1, and `stages` holds stages 2 and 3, at most 4 extra stages. Each stage:
```json
{
  "id": "find-the-runner",
  "camera": { "focus": { … } },
  "overlays": [ … ],          // optional
  "intro": Script,
  "interaction": { … },
  "rules": [ … ],
  "solution": { … },
  "outcomes": { … },
  "text": { "banner": …, "fail": …, "success": … },   // no lessonLine here
  "hints": [ … ]              // optional
}
```
- **Players are not repeated.** A stage starts where the previous stage's success ending finished, played from the stored solution. So write the previous success ending so it **sets up** the next stage: the pass arrives, the runner gets in behind.
- **Ball:** whoever had the ball at the end of the previous success ending has it now.
- The stage's camera, interaction, rules and solution use those new positions. Work them out from the previous ending: a `move` ends at its `to`, a `run_path` at its last point, a `pass` gives the ball to its receiver.
- The `finale` plays after the last stage is solved, starting where its success ending finished.

## Common mistakes
- A dribble without a defender who reacts (`engage` or `press` on the carrier): the child just runs round a statue.
- A dribble whose carrier doesn't have the ball when the intro ends, or whose solution path doesn't start at him.
- A `pass_space` target to the runner's feet or next to a defender (it is cut out), or into the keeper's box (the keeper wins).
- A puzzle whose rules don't account for the `reaction`: the defender with a `follow` behaviour has moved when the rules judge.
- Inventing fields (`description`, `name`, `color`…). Every object is strict.
- A `pass_sequence` solution that doesn't start with the ball holder.
- A `path` solution whose first point isn't the runner's position.
- A cover shadow computed from the wrong side: the shadow is **behind the presser as seen from the ball**, not behind the receiver.
- A camera that crops the ball holder, the solution or the zone.
- Two players closer than 2 m.
- A fail text for a `failKey` that no rule uses, or a rule `failKey` without a fail text.
- English-only texts.
