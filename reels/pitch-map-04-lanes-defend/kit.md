# Kit: `pitch-map-04-lanes-defend`, the 5 lanes (defending)

PM, 10 Dec 2026. Pitch Map, reel 4 of 10. 35–45 s, ka / en / ru.
**Template:** `reels/pitch-map-03-lanes-attack/`, for the shape of `copy.json` and `cinematic.json`.
Same look as reel 3: lanes white, half-spaces violet, **no thirds filled**, red only for the wrong
way. They attack **down**, towards our goal.

## One thing to remember
Close the centre first. Let them have the wing.

## Hook angle (for the words writer)
Kids think defending means running at the ball. The hook flips it: sometimes you **let** them
have the ball out wide, on purpose. Never open on the word "lane". Spoken in about 3 s.

## Beats and copy keys
| # | key | ~s | what's on screen | words |
|---|---|---|---|---|
| 1 | `hook` | 4 | brand hook, the camera moving from frame 1 | `label` "Pitch Map · Part 4", `l1`/`l2` card, `voice`, `sub` |
| 2 | `lanes` | 5 | the 5 lanes again, seen from behind our goal, as they attack down | `label`, `voice` (a quick recap: "same 5 lanes, now we defend"), `screen` |
| 3 | `wrong` | 8 | movement (c): everyone runs to the wing, the centre opens, the pass goes inside, red ring | `label` "Centre", `voice`, `screen` |
| 4 | `right` | 8 | rewind, then movement (d): we shift together, the centre stays closed, they play back, green tick | `label` "Wing", `voice` (starts with the glossary's "Rewind."), `screen` |
| 5 | `rule` | 5 | top-down: rule word on the centre, rule word on the wings, half-spaces "?" | `label`, `voice`, `screen`, `tease` ("Half-spaces? Part 5") |
| 6 | `ask` | 5 | "Which lane do you defend? 👇", then the next part | `label`, `l1`/`l2`, `voice`, `sub`, `next.l1` "Part 5:", `next.l2` "the half-space", `next.sub` |
| – | `ground` | | painted on the grass | `lanes[]` (from the glossary), `rule[]` = 5 words: wing / ? / centre / ? / wing (e.g. LET / ? / CLOSE / ? / LET; your choice, one short word each, which works in ka and ru) |
| – | `end` | | | `slogan` and `cta`, the same as reel 3 |

Drop reel 3's `widths` beat. The kid has already seen it.

## Zone kid words (from the page)
- en: Defending: we close the centre first, then the half-spaces. The wing is the lane we let them
  have, because it's the furthest from our goal.
- ka: დაცვისას ჯერ ცენტრს ვკეტავთ, ფლანგს კი მეტოქეს ვუთმობთ.
- Kid mistake: everyone runs to the ball on the wing, and the middle opens.

## Movements (for the shot-list writer)
Copied from `playbook/pitch-map.md`, zone 2, approved in review 10. The page's pitch: 68 x 105 m; mx runs
from the left touchline, my from our goal line. Lanes: wings 0-13.84 / 54.16-68, half-spaces
13.84-24.84 / 43.16-54.16, centre 24.84-43.16.

  - **Movements (lanes reel `pitch-map-04-lanes-defend` only).** One wrong way and one right way.
    We defend our goal at `my` = 0. They (`away`) attack down, facing our goal (facing 180); we
    (`home`) face up the pitch (facing 0) at the start and turn to the ball. Bearings are
    `atan2(dx, dy)`, 0 = up the pitch, as in reel 3. Nine players, nobody else, stop where written.
    Camera for both: behind our goal and high, about 45 degrees up (not lower than 40), about 100 m
    from (40, 30), centred on mx 40.5, field of view chosen so the 9:16 frame is at least 55 m wide
    at the ball (mx 13 to 68 all inside the safe area, vertical field of view about 51 degrees), so
    our 3 on the far side, the whole back line moving across and the ball on the right wing all
    read. The Engineer checks this width in the render.
    - **Start (the same for (c) and (d)):**
      - Their 11 with the ball on our right wing at (62, 33), normalized (91.18, 31.43), facing
        220: he looks inside. He holds the ball until the strike.
      - Their 10, centre lane, between our lines at (38, 27), normalized (55.88, 25.71), facing
        130 (side-on: he sees the ball at bearing 76 and our goal at 180).
      - Their 8, behind the ball at (56, 44), normalized (82.35, 41.90), facing 150. He does not
        move in (c); in (d) he receives the back-pass.
      - Our back four, 11.0 m or so apart, my 22-24: our 2 (right-back) at (50, 24), normalized
        (73.53, 22.86); our 4 (near centre-back) at (41, 22), normalized (60.29, 20.95); our 5 at
        (30, 22), normalized (44.12, 20.95); our 3 (left-back) at (19, 24), normalized
        (27.94, 22.86).
      - Our midfield: our 8 at (50, 34), normalized (73.53, 32.38); our 6 at (34, 35), normalized
        (50, 33.33).
      - At the start the pass from their 11 to their 10 is open (`lane_open`, 2.5 m): our 8 is 3.9 m
        from the line.
    - **(c) WRONG way: three of ours run out to the wing, the centre opens, the pass inside
      finds a free man.**
      - At 0 s three run at the ball, straight, at about 5 m/s. Our 8 from (50, 34) to (57, 35),
        normalized (83.82, 33.33): 7.1 m, about 1.6 s. Our 2 from (50, 24) to (60, 29), normalized
        (88.24, 27.62): 11.2 m, about 2.2 s; he ends 4.5 m from their 11, goal-side. Our 4 from
        (41, 22) to (55, 25), normalized (80.88, 23.81): 14.3 m, about 2.9 s.
      - Our 6, 5 and 3 do not run. Our 6 and 5 each take one small step towards their 10, he is
        far from both: our 6 to (34.5, 33.8), normalized (50.74, 32.19), our 5 to (31, 23),
        normalized (45.59, 21.90). Our 3 stays at (19, 24). Their 10 and 8 do not move.
      - At about 3.0 s (the strike) all three are in the right wing (mx 54.16-68), the right
        half-space is empty, and only our 5 and 6 are in the centre lane.
      - At 3.0 s their 11 passes along the grass inside to their 10: aimed at (38, 27), 24.7 m,
        ball about 12 m/s, about 2.1 s. The line stays at least 3.1 m from every one of ours
        (`lane_open`, 2.5 m): our 2 is 3.4 m, our 8 3.15 m, our 4 6.1 m from it.
      - Their 10 receives at about 5.1 s (slow motion, red ring, red flash), half-turned, facing
        130, 7.6 m from our 6 and 8.1 m from our 5: free, in the centre, 10.5 m in front of our box.
      - It ends when he receives. No touch, shot or dribble after it.
    - **(d) RIGHT way: the same start, the line shifts across as one, the pass inside is shut, he
      plays it back.**
      - At 0 s the line and midfield shift towards the ball together, straight, at about 4 m/s.
        Our 4 from (41, 22) to (47, 23), normalized (69.12, 21.90); our 5 from (30, 22) to (36, 23),
        normalized (52.94, 21.90); our 6 from (34, 35) to (40, 34), normalized (58.82, 32.38). Each
        6.1 m, about 1.5 s. Our 3 from (19, 24) to (26, 25), normalized (38.24, 23.81): 7.1 m,
        about 1.8 s. Our 8 from (50, 34) to (53, 33), normalized (77.94, 31.43): 3.2 m, about
        0.8 s. Both end at least 1.1 m inside their lane.
      - Our 2 does not dive in. He drops goal-side from (50, 24) to (58, 27), normalized (85.29,
        25.71): 8.5 m, about 2.0 s. He stands side-on, knees bent, facing the ball (bearing about
        30), and stays 7.2 m from their 11. He is never closer than 6 m.
      - Their 10 and 8 stay put. Their 10 is now 4.5 m from our 5 and 7.3 m from our 6.
      - The line holds its shape: neighbours 10.2-11.7 m apart (our 3 to 5 10.2 m, 5 to 4 11.0 m,
        4 to 2 11.7 m).
      - At about 2.5 s their 11 has looked inside and sees no pass: his line to their 10 passes
        2.2 m from our 8 (our 8 stands in it). He plays it back along the grass to their 8
        at (56, 44): 12.5 m, ball about 10 m/s, about 1.25 s. Our 8 is 7.9 m and our 2 7.2 m from
        that line, and 11.4 m and 17.1 m from their 8, so the back-pass is simply free, not a trap.
      - It ends when their 8 receives, at about 3.75 s (slow motion). No touch after it.
    - **Measurable rules** (band my 14-42 = y 13.33-40 for every zone below):
      - (c) The wing is crowded: `count_in_zone` {x0 79.65, x1 100, y0 13.33, y1 40}, team `home`,
        min 3, at the strike.
      - (c) The half-space is empty: `count_in_zone` {x0 63.47, x1 79.65, y0 13.33, y1 40}, team
        `home`, max 0, at the strike.
      - (c) The centre is thin: `count_in_zone` {x0 36.53, x1 63.47, y0 13.33, y1 40}, team `home`,
        max 2, at the strike.
      - (c) The line is broken: `gap_width` our 5 and our 4, m 20 (measured 24.1).
      - (c) The pass is on: `lane_open` their 11 to their 10, 2.5 m. At receipt `min_distance`
        their 10 from `{team: home}`, 7 m.
      - (d) The near half-space is held: `count_in_zone` {x0 63.47, x1 79.65, y0 13.33, y1 40},
        team `home`, min 2 (our 4 and 8); the centre: {x0 36.53, x1 63.47, y0 13.33, y1 40},
        team `home`, min 3 (our 3, 5, 6).
      - (d) The full-back does not dive in: `min_distance` our 2 from their 11, 6 m, all through
        (d).
      - (d) The pass inside is shut: `in_shadow` presser our 8, target their 10, lengthM 20,
        halfAngle 30 (the ball is with their 11; our 8 is 16.2 m behind it on the far side, 21.8
        degrees off the ball-to-8 line, which is why halfAngle must be 30, not the default 20).
        `lane_open` their 11 to their 10, 2.5 m, is only for the start and for (c), where it must pass.
      - (d) The line holds its shape: `max_distance` our 3 to our 5, 12 m; our 5 to our 4, 12 m; our
        4 to our 2, 12 m (measured 10.2, 11.0, 11.7).
      - (d) The back-pass is free: `lane_open` their 11 to their 8, 2.5 m; `min_distance` their 8
        from `{team: home}`, 8 m, at receipt.
    - **Kid words:** "Close the middle, give them the wing." / ka: ცენტრი დავხუროთ, ფლანგი დავუთმოთ.
      "Stay goal-side, don't dive in." / ka: კართან ახლოს დადექი, ბურთზე ნუ გადაეშვები.
    - **Kid mistake (shown in (c)):** everyone runs to the ball on the wing and leaves the centre
      open (`wrong_concept`).
