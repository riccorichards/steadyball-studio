# Kit: `half-space-01-sweet-spot`, the half-space, part 1 (attacking)

PM, 10 Dec 2026. **Half-space series** (attacking), reel 1 of 5. 40–50 s, ka / en / ru.
**Template:** `reels/pitch-map-03-lanes-attack/`, for the shape of `copy.json` and `cinematic.json`
(same scene, look and brand).

## The one point
The half-space is the best way into the box: closer to goal than the wing, less crowded than the
centre. (Sources: FourFourTwo, Coaches' Voice. We never say "the most dangerous zone": the
sources give that title to the centre, which is too crowded.)

## Look
- Only the half-spaces are filled, in violet.
- The wing and the centre are outlined white only when their route is tried.
- No thirds anywhere. Red only for a route that fails, and the green tick for the half-space.

## Beats and copy keys
| # | key | ~s | on screen | words |
|---|---|---|---|---|
| 1 | `hook` | 4 | brand hook, camera moving from frame 1, the two half-spaces glowing violet | `label` "Half-space · Part 1", `l1`/`l2`, `voice`, `sub` |
| 2 | `where` | 6 | push-in on the left half-space: between the wing and the centre, from the box's side line to the six-yard box's side line | `label`, `voice`, `screen` |
| 3 | `wing` | 7 | route 1 (movement W): the ball goes wide, the cross from far out, cleared. Red ring | `label` "Wing", `voice` ("too far"), `screen` |
| 4 | `centre` | 7 | rewind, then route 2 (movement C): straight through the middle, a wall of defenders, blocked. Red ring | `label` "Centre", `voice` ("too crowded"), `screen` |
| 5 | `half` | 9 | rewind, then route 3 (movement H): into the half-space and into the box. Slow motion, push-in, green tick | `label` "Half-space", `voice` ("just right"), `screen` |
| 6 | `rule` | 5 | top-down hold: wing "FAR", centre "BUSY", half-space "OPEN" (your choice, one short word each) | `label`, `voice`, `screen`, `ground.rule[]` (5 words, wing / half / centre / half / wing) |
| 7 | `ask` | 5 | "Where do you get the ball most? 👇" (or better), then the next part | `label`, `l1`/`l2`, `voice`, `sub`, `next.l1` "Part 2:", `next.l2` "the defender can't win", `next.sub` |
| – | `end` | | | `slogan` and `cta`, as reel 3 |

## Hook angle (for the words writer)
Every attack picks a road to goal: the wing, the middle, or the one in between that kids never
hear about. Never open on the word "half-space". Spoken in about 3 s. Don't claim "most
dangerous".

## Kid words (from the page)
- en: The half-space: between the wing and the centre.
- ka: ნახევარსივრცე: ფლანგსა და ცენტრს შორის.

## Movements (for the shot-list writer)
Copied from `playbook/pitch-map.md`, zone 3, approved in review 11. Pitch 68 x 105 m; mx runs from the left
touchline, my from our goal line; we attack up. Lanes: wings 0-13.84 / 54.16-68, half-spaces
13.84-24.84 / 43.16-54.16, centre 24.84-43.16.

- **Movements W, C, H (half-space reel `half-space-01-sweet-spot` only).** One start, three
  routes into the box: W the wing, C the centre, H the half-space. Ten players, nobody else. We
  attack up (facing 0). Each route plays from the same start and stops where written. Spots are
  `(mx, my)` in metres, then normalized `(x, y)`. Speeds: runs at most 5 m/s, passes 10–12 m/s.
  Every spot is at least 1 m inside its lane (right wing mx 55.16–67, right half-space
  44.16–53.16, centre 25.84–42.16, left wing 1–12.84).
  - **Start (the same for W, C and H), middle third into the finishing third:**
    - Our 8 with the ball, centre lane, (36, 56), normalized (52.94, 53.33), facing 0.
    - Our 9, centre lane, (36, 73), normalized (52.94, 69.52), 5.8 m or more from every defender.
    - Our 10, right half-space, (48, 68), normalized (70.59, 64.76).
    - Our 7, right wing, (64, 64), normalized (94.12, 60.95).
    - Their 6, centre lane, (35, 66.5), normalized (51.47, 63.33). Their 8, centre lane, (37, 66.5), normalized (54.41, 63.33): a pair 2 m apart in front of our 9, 6.6 m from him each.
    - Their back four, my 77–78: 2 (left wing) (10, 77), normalized (14.71, 73.33); 5 (centre-back)
      (30, 78), normalized (44.12, 74.29); 4 (centre-back) (39, 78), normalized (57.35, 74.29); 3
      (right wing, our right) (58, 77), normalized (85.29, 73.33). Between their 4 and their 3 the
      right half-space is open: 19.0 m (`gap_width`). Our 10 stands in it, 10 m in front of the line.
    - Their 2, 5 and 6 and our 9 do not move in any route, except where written below.
  - **W, the wing route: out wide, a long cross, cleared.**
    - At 0.3 s our 8 passes along the grass out to the 7, aimed at (64, 68), normalized (94.12,
      64.76): 30.5 m, ball 12 m/s, arrives at 2.84 s. The line is at least 9.3 m from every
      defender (`lane_open`). Our 7 steps up from (64, 64) to (64, 68) at 4 m/s (0.3 s to 1.3 s)
      and waits, facing 0.
    - Their 3 sets off at 2.0 s, from (58, 77) to (60, 73): 4.5 m, 4 m/s, there at 3.1 s, 6.4 m
      from our 7. He does not close him down.
    - At 3.3 s our 7 crosses from (64, 68), 37 m from the goal line, aimed at (40, 90), normalized
      (58.82, 85.71): 32.6 m, ball 12 m/s, lands at 6.0 s.
    - Our 9 sets off at 2.8 s from (36, 73), runs straight to (38, 89), normalized (55.88, 84.76):
      16.1 m at 5 m/s, there at 6.0 s. Our 10 stays: the cross does not use him.
    - Their 4 sets off at 3.3 s, as the cross is struck, from (39, 78) to (40, 90): 12.0 m at 5
      m/s, there at 5.7 s, ahead of our 9 (2.2 m away). He heads it clear at 6.0 s, up and back to
      about (52, 74).
    - It ends at the clearance. No second ball, no shot.
    - Rules: `in_zone` our 7 {x0 81.1, x1 98.5, y0 52.38, y1 71.43} at the cross (wing lane, my 55
      to 75, so 30 m or more from goal); `min_distance` our 7 from their 3, 5 m, at the cross.
      Plain (no rule type): the cross starts at my 68 or less (30 m or more from the goal line)
      and ends with their 4 first to the ball.
    - Camera (9:16): behind our goal, high, about 45 degrees down, centred on mx 48, aimed at
      (48, 76), at least 46 m wide at my 70 (mx 25 to 71 inside the safe area), so the long pass,
      the cross and the header all read.
  - **C, the centre route: straight through the middle, blocked.**
    - At 0.3 s our 8 passes straight up the grass to the 9, aimed at (36, 73): 17 m, ball 11 m/s.
      Their 6 and their 8 each stand 1.0 m from the line: the lane is not open (`lane_open`,
      2.5 m, fails). Our 9 stands in the cover shadow of both (`in_shadow`).
    - Their 6 sets off as the ball is struck, steps across 1.0 m to (36, 66.5), normalized (52.94,
      63.33), 4 m/s, there at 0.55 s. The ball reaches him at about 1.25 s, 10.5 m from our 8,
      and stops at his feet (slow motion, red ring, red flash).
    - It ends at the block. Nobody else moves: our 7 and 10 are free but unused, their 5, 4
      and 8 hold the wall.
    - Rules: `count_in_zone` {x0 36.53, x1 63.47, y0 57.14, y1 76.19} (centre lane, my 60 to 80),
      team `away`, min 4, and team `home`, max 1, at the strike; `lane_open` from our 8 to our 9,
      2.5 m, fails; two `in_shadow` rules, our 9 as target, presser their 6 and presser their 8, seen from our 8 (each 6.6 m behind, 14.2 degrees: inside 15 m and 20 degrees).
    - Camera (9:16): behind our goal, high, about 45 degrees down, centred on mx 36, at least 26
      m wide at my 66 (mx 23 to 49 in the safe area), so our 8, the wall of four and the stopped
      ball read; our 7 and 10 may fall outside.
  - **H, the half-space route: into the gap, into the box.**
    - At 0.3 s our 8 passes along the grass, forwards and to the right, to the 10, aimed at (48,
      76), normalized (70.59, 72.38): 23.3 m, ball 11 m/s, arrives at 2.42 s. The line is 4.5
      m or more from every defender (`lane_open`). Our 10 steps from (48, 68) to (48, 76)
      (0.3 s to 2.3 s, 4 m/s), in the gap between their 4 (9.2 m) and their 3 (10.0 m), 1 to 2 m
      in front of their line, and receives facing 0.
    - From 2.42 s our 10 takes one touch and carries the ball straight up the half-space from
      (48, 76) to (49, 90), normalized (72.06, 85.71): 14.0 m at 4.5 m/s, in the box at about 5.2 s
      (box line my 88.5), done at about 5.54 s. He ends with the ball at his feet, 1.5 m inside
      the box.
    - Nobody takes him. From 2.42 s their 3 drops from (58, 77) to (54, 84), 8.1 m at 4.5 m/s;
      their 4 shuffles from (39, 78) to (43, 83), 6.4 m at 4.5 m/s; their 8 tracks from (37, 66.5)
      to (45, 79), 14.8 m at 4.5 m/s, always behind our 10. They close but are a stride late:
      nearest 5.4 m (their 3) and 5.5 m (their 4) during the carry, and at the end 7.8 m (their
      3), 9.2 m (their 4), 11.7 m (their 8).
    - It ends when he is in the box with the ball. No shot, no goal. Our 9 and 7 do not move: the
      9 keeps their centre-backs at home.
    - Rules: `lane_open` from our 8 to our 10, 2.5 m; `gap_width` their 4 and their 3, m 18, at
      the strike; our 10 `in_zone` {x0 64.94, x1 78.18, y0 60.95, y1 100} all through;
      `min_distance` our 10 from `{team: away}`, 4 m, from the receive to the end; at the end our
      10 `in_zone` {x0 20.35, x1 79.65, y0 84.29, y1 100} (the box).
    - Camera (9:16): behind our goal, high, about 45 degrees down, centred on mx 46, aimed at
      (46, 78), at least 30 m wide at my 76 (mx 31 to 61 in the safe area), so the gap between
      their 4 and 3 and the run through it read.
