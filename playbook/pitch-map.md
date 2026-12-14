# Pitch Map: the zones of the pitch

Status: approved
Half-space movements W/C/H for reel half-space-01 added 10 Dec 2026: approved (review 11; its exact fixes applied).
Lanes movements (c)/(d) for reel 4 added 10 Dec 2026: approved (review 10; its four exact fixes applied by the PM, as the review allows).
Zone 2's two lanes movements for reel 3, (a) and (b), added 10 Dec 2026 at Ricco's request:
approved (review 9, 10 Dec 2026).
Concept: pitch-map (one page for taxonomy 1.1.1, 1.1.2, 1.1.3, 1.2.1, 1.3.3, 1.3.1, 1.2.2)
Playbook: core (no system or strategy)

## The principle
The pitch has a map. Lines across it split it into three thirds, lines along it split it into five
lanes, and a few smaller zones inside them are where goals are made. Most edges come from the
markings every pitch has (the box and the six-yard box), so a child can find them in any game.
Two zones, the pocket and the gap, are not painted on the grass: they move with the opponent's
players. Knowing the map tells a player what his job is where he stands.

## This page is different
- **No play.** The Pitch Map series (10 cinematic reels, made in HyperFrames) shows zones, not a
  move. There is no wrong way or right way to stage, so the template's levels, Jobs by number and
  Measurable rules are replaced by **Zones** below.
- **What a reel may show:** the pitch, its markings, the zones, labels, the players a zone
  needs, and, by Ricco's override of 9 Dec 2026, **one short illustrative movement** for four
  zones: the half-space, the pocket, the gap and the golden zone (each zone's **Movement**
  below). It may play in slow motion. A movement is exactly as written, with its players only;
  nothing before it or after it. The thirds have four movements, for the thirds reel
  (`pitch-map-02-thirds`) only: one wrong way and one right way in the build-up third, and one
  each in the middle and finishing thirds (zone 1, **Movements**). The lanes have two movements,
  for the lanes reel (`pitch-map-03-lanes-attack`) only: one wrong way and one right way (zone 2,
  **Movements**). Zone 14 has no movement.
- **Every zone size here is final** for the series and, later, for the app. A reel never redraws
  a zone by eye.

## Pitch and coordinates
- **Pitch:** 105 m long, 68 m wide (`packages/geometry/src/constants.ts`). Markings by the Laws:
  box 40.32 × 16.5 m, six-yard box 18.32 × 5.5 m, penalty spot 11 m out, goal 7.32 m, centre
  circle and penalty arc radius 9.15 m.
- **Metres (used on this page):** `mx` 0–68 across, from the left touchline; `my` 0–105 along,
  from **our** goal line. Our team attacks upwards, towards `my` = 105. Left and right are as our
  team sees them, attacking up.
- **Lesson format (normalized):** x = mx / 0.68, y = my / 1.05, both 0–100 (`ai/PITCH_GUIDE.md`).
  Every zone also gives this rectangle as `{x0, x1, y0, y1}`, the form an `in_zone` or
  `count_in_zone` rule takes. Values are rounded to 2 decimals.
- **View metres** (the app's drawing space and `packages/visuals`): vx = mx, vy = 105 − my
  (their goal line at the top, vy = 0).
- **Key lines in `my`:** our six-yard line 5.5, our penalty spot 11, our box line 16.5, halfway
  52.5, their box line 88.5, their penalty spot 94, their six-yard line 99.5.
- **Key lines in `mx`:** box sides 13.84 and 54.16; six-yard box sides 24.84 and 43.16; goalposts
  30.34 and 37.66; centre 34.

## Zones

### 1. The 3 thirds: build-up, middle, finishing (1.1.1)
- **Edges:** two lines across the pitch, splitting goal line to goal line into three equal parts:
  35 m from each goal line. No marking draws them. Checks: the halfway line is the middle of the
  middle third, the whole centre circle is inside it, and their box line is 18.5 m inside the
  finishing third.

| zone | metres (mx, my) | normalized | app landmark |
| --- | --- | --- | --- |
| build-up third | 0–68, 0–35 | x 0–100, y 0–33.33 | `thirds.defensive` (same) |
| middle third | 0–68, 35–70 | x 0–100, y 33.33–66.67 | `thirds.middle` (same) |
| finishing third | 0–68, 70–105 | x 0–100, y 66.67–100 | `thirds.final` (same) |

- **Named from the team with the ball:** the build-up third is next to its own goal. In every
  Pitch Map reel our team attacks upwards, so build-up is at the bottom.
- **What a player does there:**
  - Build-up: keep the ball safe and start the attack. / ka: ბურთს ვუფრთხილდებით და შეტევას ვიწყებთ.
  - Middle: move the ball forward and find the free player. / ka: ბურთი წინ წაიღე და თავისუფალი თანაგუნდელი იპოვე.
  - Finishing: make the chance and shoot. / ka: შექმენი საგოლე მომენტი და დაარტყი კარში.
- **Colour role:** one strong colour per third: build-up blue (#2F6BFF), middle lavender
  (#B8AEE8), finishing yellow (#FDE047). All three are filled at the same strength, so no third
  looks weaker than another.
- **Movements (thirds reel `pitch-map-02-thirds` only).** Each shows its third's rule: build-up
  safe, middle forward, finishing brave. Each uses only the players listed, nobody else, and
  stops where written. Their players face our goal (facing 180) unless the text says otherwise.
  - **(a) Build-up, WRONG way: our 4 dribbles near our box and loses the ball.**
    - Players: our 4 with the ball at (24, 20), normalized (35.29, 19.05): 3.5 m outside our box,
      left of centre. Our 3, free, wide left at (6, 30), normalized (8.82, 28.57). Their 9 at
      (31, 28), normalized (45.59, 26.67), 10.6 m from our 4.
    - Our 4 ignores the free 3 and dribbles forwards and inside, towards the middle, to
      (27.5, 22.5), normalized (40.44, 21.43): 4.3 m.
    - Their 9 presses straight at the ball, (31, 28) to (28.3, 23.4), normalized (41.62, 22.29):
      5.3 m. They meet 1.2 m apart (the tackle reach). Their 9 wins the ball and takes it to
      (28, 22), normalized (41.18, 20.95): 5.5 m outside our box, in front of our goal.
    - It ends there, with a red flash. Their 9 does not shoot. Our 3 does not move.
  - **(b) Build-up, RIGHT way: same start, the safe pass.**
    - Same three players, same start positions as (a).
    - Our 4 plays the pass along the grass at once to our 3 at (6, 30): 20.6 m, away from the
      pressure. Their 9 is 10.6 m from the pass line, so the pass is safe (`lane_open`, 2.5 m).
    - Their 9 starts to press and stops after about 2 m when the ball has gone. Our 3 receives
      side-on, open to the ball and the pitch ahead (facing about 60: the ball 59° off, straight
      up the pitch 60° off). It ends there.
  - **(c) Middle: our 6 receives and plays the ball forward to the free player.** This uses the
    pocket example's positions (zone 5).
    - Players: our 5 at (40, 40), normalized (58.82, 38.10). Our 6 at (30, 50), normalized
      (44.12, 47.62). Our 10, free behind their midfield line, at (34, 69.3), normalized (50, 66),
      still in the middle third. Their 6 at (27.2, 60.9) and their 8 at (40.8, 60.9), normalized
      (40, 58) and (60, 58), standing still. Nobody else.
    - Our 5 passes to our 6: 14.1 m, with no opponent near the line. Our 6 receives half-turned
      (facing about 67, so he sees the ball coming from behind right, bearing 135, and their goal
      at once).
    - His first touch takes the ball forwards to (30.4, 51.4), normalized (44.71, 48.95). With
      his second touch he passes forwards between their 6 and 8 to our 10: 18.3 m. The line is
      5.0 m from their 6 and 8.3 m from their 8, so it is open (`lane_open`). Our 10 is 30° and
      36° off their shadows, so nobody hides him.
    - Our 10 receives half-turned as in the pocket movement (facing about −80). It ends there.
  - **(d) Finishing: our 9 takes on one defender 1v1 and shoots.**
    - Players: our 9 with the ball at (36, 79), normalized (52.94, 75.24). Their 4 at (34, 87),
      normalized (50, 82.86), 8.2 m away, between our 9 and the goal. Their goalkeeper at (35.5, 102.5),
      normalized (52.21, 97.62), facing 180, 2.5 m off his line on the angle's bisector, shading
      his near post. Nobody else.
    - Their 4 steps out to (35, 84.5), normalized (51.47, 80.48), and jockeys there, side-on.
    - Our 9 dribbles straight at him to (36, 82), normalized (52.94, 78.10), so he must stand
      still and commit. Then our 9 changes direction to his right and goes past him to
      (40, 88), normalized (58.82, 83.81). He never comes closer than 2.2 m to their 4, so he
      keeps the ball (`keeps_ball`).
    - Their 4 turns and chases, to (36.5, 87), normalized (53.68, 82.86), about 4.5 m behind our
      9 when he shoots.
    - Our 9 carries on into the box to (40, 90), normalized (58.82, 85.71), and shoots low with
      his right foot across goal to the far post: to (31.3, 105), normalized (46.03, 100), 1 m
      inside the left post. Shot 17.3 m. Their goalkeeper sets his feet as our 9 shoots and dives
      low towards the far post; the ball passes 2.4 m from where he stood, beyond his reach. The
      ball crosses the line and the movement ends: no celebration.

### 2. The 5 lanes (1.1.2, "vertical corridors"; we say "lanes")
- **Edges:** four lines along the whole pitch, goal line to goal line: the two side lines of the
  box and the two side lines of the six-yard box, carried on past the boxes. The lanes are **not**
  equal: wings 13.84 m, half-spaces 11.0 m, centre 18.32 m (13.84 + 11 + 18.32 + 11 + 13.84 = 68).

| lane | metres mx (my 0–105) | normalized x (y 0–100) | edges from markings |
| --- | --- | --- | --- |
| left wing | 0–13.84 | 0–20.35 | left touchline → left box side line |
| left half-space | 13.84–24.84 | 20.35–36.53 | left box side line → left six-yard side line |
| centre | 24.84–43.16 | 36.53–63.47 | the six-yard box's two side lines |
| right half-space | 43.16–54.16 | 63.47–79.65 | right six-yard side line → right box side line |
| right wing | 54.16–68 | 79.65–100 | right box side line → right touchline |

- These are the edges the app's reel drawings already use (`CHANNEL_X` in
  `vendor/steadyball/packages/visuals/src/zones.ts`). The geometry landmarks `channels.*`
  (x 20 / 36 / 64 / 80) are a rounding of them, off by at most 0.36 m; a rule may use them, but a
  reel draws the edges above.
- **Left and right** are our team's, attacking up. Our left wing is the opponent's right wing.
- **What a player does there (attacking, reel 3):**
  - Wings: stay wide and make the pitch big. / ka: იდექი ფართოდ, ხაზთან, და მოედანი დიდი გახადე.
  - Half-spaces: see zone 3.
  - Centre: the shortest way to goal, and the busiest. / ka: კარამდე ყველაზე მოკლე გზაა, მაგრამ აქ ყველაზე მეტი მეტოქეა.
  - **Movements (lanes reel `pitch-map-03-lanes-attack` only).** One wrong way
    and one right way, at the end of the middle third, so the camera behind our goal sees all five
    lanes and both back lines.
    Camera for both movements: behind our goal and high, about 45° up, about 95-100 m from
    (34, 65), so the pass up the centre in (a) does not stack our 8, their 6 and our 7, and both
    wingers stay inside the safe area. Not lower than about 40°.
    They use only the nine players listed, nobody else, and stop where
    written. Their players face our goal (facing 180) unless the text says otherwise.
    - **Start (the same for (a) and (b)):**
      - Our 8 with the ball, centre lane, at (40, 54), normalized (58.82, 51.43), facing 0.
      - Our 9, centre lane, at (34, 73), normalized (50, 69.52): 2 m in front of their back line,
        so onside. He does not move in (a) or (b): he holds their two centre-backs in the centre.
      - Our 7, right wing, at (60, 64), normalized (88.24, 60.95). Our 11, left wing, at (8, 64),
        normalized (11.76, 60.95).
      - Their 6, centre lane, at (38.5, 62), normalized (56.62, 59.05), 8.1 m in front of our 8.
      - Their back four: their 2 (right-back, on our left) in the left half-space at (19, 75),
        normalized (27.94, 71.43); their 5 (centre-back) at (29, 76), normalized (42.65, 72.38);
        their 4 (centre-back) at (39, 76), normalized (57.35, 72.38); their 3 (left-back, on our
        right) in the right half-space at (50, 75), normalized (73.53, 71.43). Both full-backs
        stand narrow, in the half-spaces, as a back four does when the ball is in the centre.
    - **(a) WRONG way: both wingers come inside, the pass into the crowded centre is cut out.**
      - At 0 s both wingers leave the wings and run inside, straight and slightly forwards, at
        about 5 m/s: our 7 from (60, 64) to (41, 67), normalized (60.29, 63.81); our 11 from
        (8, 64) to (27, 67), normalized (39.71, 63.81). Each run 19.2 m, about 3.8 s. Both end inside
        the centre lane (mx 24.84–43.16).
      - Nobody else moves during the runs: their full-backs are already narrow, so nothing pulls
        their back four wide.
      - At about 3.8 s, the centre lane between my 55 and my 80 holds six players (our 7, 9 and 11,
        their 6, 5 and 4) and both wings hold none of ours (`count_in_zone`, below).
      - As our 7 arrives, our 8 passes along the grass straight up the centre to him: aimed at
        (41, 67), 13.0 m, ball about 13 m/s. Their 6 stands 2.1 m from the pass line, so the lane
        is not open (`lane_open`, 2.5 m, fails).
      - Their 6 sets off as the ball is struck and steps across 2.2 m to (40.6, 61.5), normalized
        (59.71, 58.57). He meets the ball there, 7.5 m from our 8, about 0.6 s after the strike,
        and stops it at his feet (slow motion, red ring, red flash).
      - It ends there. Their 6 does not dribble, pass or counter. Our 7 never touches the ball.
    - **(b) RIGHT way: the same start, our 7 stays wide, their 3 must go out, the pass goes to
      him.**
      - At 0 s our 7 does not come inside. He steps out to the touchline and stays there: (60, 64)
        to (65, 66), normalized (95.59, 62.86), 3 m from the touchline. Run 5.4 m, about 4 m/s,
        done at about 1.4 s. Our 11 stays wide at (8, 64) and does not move.
      - As the pass is struck, at about 0.5 s, their 3 has to go out to the free winger. He runs
        straight, out and forwards, from (50, 75) to (58, 71), normalized (85.29, 67.62): 8.9 m at
        about 4 m/s, arriving at about 2.7 s. He ends in the right wing (mx 54.16–68).
      - The space opens: the distance between their 4 and their 3 grows from 11.0 m to 19.6 m
        (`gap_width`). Nobody runs into it; the reel only shows it open.
      - At about 0.5 s, and their 3 sets off as the ball is struck, our 8 passes along the grass
        out to where our 7 is going, (65, 66): 27.7 m, ball about 12 m/s, about 2.3 s. At the
        strike our 7 is still stepping out, at (61.9, 64.7), and he is in place at about 1.4 s,
        before the ball. The pass line is 7.9 m from their 6 and at least 7.5 m from their 3 on
        his whole run; their 3 never comes closer than 8.2 m to the ball in flight (`lane_open`,
        2.5 m).
      - Our 7 receives at about 2.8 s (slow motion), side-on and open: facing about −55, so he
        sees the ball (bearing about −116, 61° off) and straight up the pitch (55° off) at once.
        Their 3 is still 8.6 m away when he receives: our 7 is free.
      - It ends when he receives: no touch after it, no dribble, no cross. Their 6, 5, 4 and 2 and
        our 9 do not move.
    - **Measurable rules (both at the strike unless said):**
      - (a) Centre lane crowded: `count_in_zone` {x0 36.53, x1 63.47, y0 52.38, y1 76.19}, team
        `home`, min 3; and team `away`, min 3.
      - (a) Wings empty: `count_in_zone` {x0 0, x1 20.35, y0 52.38, y1 76.19} and {x0 79.65,
        x1 100, y0 52.38, y1 76.19}, team `home`, max 0.
      - (a) The pass is not on: `lane_open` from our 8 to our 7, 2.5 m, fails.
      - (b) Wings held: our 7 `in_zone` {x0 79.65, x1 100, y0 52.38, y1 76.19} and our 11
        `in_zone` {x0 0, x1 20.35, y0 52.38, y1 76.19}, all through (b).
      - (b) The pass is on: `lane_open` from our 8 to our 7, 2.5 m.
      - (b) The space opens: `gap_width` their 4 and their 3, m 18, at the end.
      - (b) Our 7 is free when he receives: `min_distance` our 7 from `{team: away}`, 8 m.
- **Defending (reel 4):** the same five lanes. We close the centre first, then the half-spaces.
  The wing is the lane we let them have, because it is the furthest from our goal.
  / ka: დაცვისას ჯერ ცენტრს ვკეტავთ, ფლანგს კი მეტოქეს ვუთმობთ.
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
- **Colour role:** lane colour, white (#FFFFFF). All five shown: lane edges in white, every second
  lane filled white, so five strips read at a glance. If the half-spaces are named, they take the
  half-space colour (violet) and the wings and centre stay white.

### 3. The half-space (1.1.3), two of the 5 lanes
- **Edges:** lanes 2 and 4 above: left half-space mx 13.84–24.84, right half-space mx
  43.16–54.16, my 0–105 (normalized x 20.35–36.53 and 63.47–79.65, y 0–100). Each runs from the
  box side line to the six-yard side line, so at the box it is the strip between the six-yard box
  and the box's corner. It runs the whole length; reels show it in their half, where it matters.
- **App landmark:** `channels.leftHalfSpace`, `channels.rightHalfSpace` (rounded, see zone 2).
- **What a player does there:** get the ball here and all the doors are open: pass, dribble or
  shoot. / ka: ნახევარსივრცეში ბურთის მიღებისას ყველა გზა ღიაა: მიაწოდე, გაიტანე ან დაარტყი.
- **Why it matters (for the Scriptwriter, one idea only):** from the half-space a player sees the
  goal at an angle and the wing at the same time, and the defenders there (full-back or
  centre-back) are not sure who should take him.
- **Movement: a diagonal pass from the half-space into the box** (two of ours, nobody else):
  - Our 8, the passer, stands in the left half-space in the finishing third, outside the box, at
    (19, 80), normalized (27.94, 76.19). He plays a firm pass along the grass, forwards and
    inwards, to (40, 93), normalized (58.82, 88.57): inside the box, 1 m outside the golden zone,
    6 m to the right of the penalty spot. Pass 24.7 m.
  - Our 9, the receiver, starts at (37, 84), normalized (54.41, 80), outside the box, and runs
    straight into the box to meet the ball at (40, 93): 9.5 m. He sets off as the 8 strikes the
    ball, so they arrive together (ball about 15 m/s, 1.6 s; the 9 at about 6 m/s).
  - It ends when the 9 receives. No shot, no goal.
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
- **Colour role:** half-space colour, violet (#A855F7), its own colour, never the lanes' white:
  the two half-spaces filled violet, the other three lanes shown in white.

### 4. Zone 14 (1.2.1)
- **Edges:** the name comes from a grid. Split the pitch into 3 columns across (each 22.67 m) and
  6 rows along (each 17.5 m), and number the 18 cells from our goal line, left to right: cell 1 is
  our end, left; cell 18 is their end, right. Zone 14 is the middle column of the fifth row: the
  centre, just outside their box.
- **Rectangle:** mx 22.67–45.33, my 70–87.5. Normalized x 33.33–66.67, y 66.67–83.33. App
  landmark `zones.14` (same). Size 22.67 × 17.5 m.
- **Checks when drawing:** its back edge is the line into the finishing third (my 70); its front
  edge stops 1 m short of their box line (my 88.5); it is 2.17 m wider on each side than the
  centre lane, so it reaches a little into both half-spaces. Most of the penalty arc (the D), which
  comes out to my 84.85, lies inside it.
- **What a player does there:** get the ball here facing goal, then play the killer pass or shoot.
  / ka: აქ ბურთი კარისკენ პირით მიიღე: გაიტანე გადამწყვეტი პასი ან დაარტყი.
- **Colour role:** Zone 14 colour, orange (#FF9A3C).

### 5. The pocket (1.3.3): moves with their lines
- **Their lines:** a line is their outfield players standing within 5 m of each other along the
  pitch (the app's `teamLines`). Their **defensive line** is the deepest one (nearest their goal),
  their **midfield line** the next one in front of it.
- **Edges (a rectangle, worked out at one moment):**
  - Pick two neighbouring players in their midfield line, M1 and M2, and the two players in their
    defensive line nearest (across the pitch) to the point halfway between M1 and M2: D1 and D2.
  - Across: from M1's mx to M2's mx (the gap between the two midfielders, where the pass comes in).
  - Along: from 1 m in front of their midfield line to 1 m before their defensive line:
    my from mean(M1.my, M2.my) + 1 to mean(D1.my, D2.my) − 1. (1 m = a player's radius, so the
    pocket never covers a player.)
  - It is a pocket only if it is at least 4 m deep and 4 m wide. Smaller, it is closed.
- **Like** the app's reel drawing `pocket(front, back)` in `packages/visuals/src/zones.ts` with M1
  and M2 as the front line, except the app still draws it from 2 m deep (and widens it instead of
  closing it under 4 m wide); this page's 4 × 4 m rule wins (PM to raise with the Engineer). **Not** the geometry `pocket(defA, defB, mid)` triangle; rules for
  the pocket use the rectangle above in an `in_zone` rule, computed from the scene by a script.
- **Example (their mid block, our team attacking up):** their 6 at (27.2, 60.9) and their 8 at
  (40.8, 60.9); their centre-backs at (27.2, 77.7) and (40.8, 77.7). Normalized: 6 (40, 58),
  8 (60, 58), CBs (40, 74) and (60, 74).
  - Pocket: mx 27.2–40.8, my 61.9–76.7 (normalized x 40–60, y 58.95–73.05), 13.6 m wide,
    14.8 m deep.
  - Example position, our 10: (34, 69.3), normalized (50, 66): 10.8 m from each of their four
    players, in the middle of the pocket.
- **Players a reel shows:** those four of theirs, standing still, our 10 in the example
  position, and for the movement our 6 as the passer. Nobody else.
- **Movement: our 10 receives on the half-turn in the pocket:**
  - Our 6 at (30, 50), normalized (44.12, 47.62), passes along the grass to our 10 at
    (34, 69.3). Pass 19.7 m. It goes between their 6 and 8: 4.95 m from their 6 and 8.36 m from
    their 8, so the lane is open (`lane_open`, 2.5 m).
  - Our 10 waits side-on, half-turned: facing about −80 (chest towards the left touchline), so
    he sees the ball coming from behind (bearing about −168) and their goal (bearing 0) at once
    (`sees` with targets the ball carrier and `goal.opp`, 95°).
  - He receives on his back foot (the one further from the ball, his right) and his first
    touch takes the ball forwards to (35, 71), normalized (51.47, 67.62), still in the pocket. He
    ends facing their goal (facing 0). It ends there: no pass after it.
  - Their four players do not move.
- **Where it is:** anywhere their two lines leave room: most often in the centre or a
  half-space, in the middle or finishing third. Never painted at a fixed place.
- **What a player does there:** stand behind their midfielders and in front of their defenders,
  where nobody marks you, and turn. / ka: დადექი მათ ნახევარმცველებს უკან და მცველების წინ, სადაც არავინ გიმეურვებს, და შემობრუნდი.
- **Colour role:** pocket colour, cyan (#45D6FF), the app's "free, go here" colour: an open pocket
  is free space. This is the series' pocket colour; the app's gold pocket drawing should follow
  (PM to raise with the Engineer).

### 6. The gap (1.3.1, CB-FB gap; "the gap" in this series; the channels reel calls it "channel", Ricco 14 Dec 2026)
- **Edges (worked out at one moment):** the space between their centre-back (CB) and the
  full-back (FB) next to him in the same defensive line.
  - Draw the line from the CB to the FB. Start it 1 m from the CB and end it 1 m before the FB
    (each player's radius).
  - The gap is that piece of line widened 5 m to each side (10 m deep along the pitch when the two
    stand level). This is exactly the app's dynamic area `channelBetween(<CB id>, <FB id>)`; the
    code name stays, the word on screen is "the gap".
  - Its width is the distance between the two players, centre to centre; the `gap_width` rule
    measures it. The app's door drawing shows it closed below 4 m.
- **Example (their back line at my 77.7, our team attacking up):** their centre-back at
  (27.2, 77.7) and the full-back on our left side (their right-back) at (14.96, 77.7).
  Normalized: CB (40, 74), FB (22, 74).
  - Gap: mx 15.96–26.2, my 72.7–82.7 (normalized x 23.47–38.53, y 69.24–78.76). Width 12.24 m
    centre to centre (10.24 m of grass between them).
  - Example position, a runner arriving in it: (21.08, 77.7), normalized (31, 74), level with the
    two defenders and halfway between them. It lies in the left half-space, where the gap usually
    is.
  - The other side is the mirror: their other CB and their left-back, on our right.
- **Players a reel shows:** the CB and the FB, standing still, and at most one of ours in the
  example position. Showing the whole back four is allowed only to show which gap is meant.
- **Movement: our 8 runs through the gap** (no ball):
  - Our 8 starts at (24, 70), normalized (35.29, 66.67): 7.7 m in front of their line, so
    onside.
  - He runs straight and diagonally, forwards and slightly outwards, to (20, 85), normalized
    (29.41, 80.95): behind their line, in the left half-space, 3.5 m outside the box. Run 15.5 m,
    at sprint speed (about 7 m/s).
  - He crosses their line at (21.95, 77.7), 5.25 m from the CB and 6.99 m from the FB, inside
    the gap.
  - The CB and the FB only turn their heads towards him. It ends behind their line. No pass and
    no shot are shown.
- **What a player does there:** run into the gap between their centre-back and full-back; neither
  is sure who takes you. / ka: შეიჭერი ღიობში ცენტრალურ და განაპირა მცველს შორის: არცერთმა არ იცის, ვინ უნდა დაგიჭიროს.
- **Colour role:** gap colour, pink (#FF7AC6).

### 7. The golden zone (1.2.2)
- **Edges:** in their box, as wide as the six-yard box, from the six-yard line out to the penalty
  spot. Sides = the six-yard box's side lines carried out; goal side = the six-yard line; far side
  = a line across through the penalty spot, parallel to the goal line. The six-yard box itself is
  not in it.
- **Rectangle:** mx 24.84–43.16, my 94–99.5. Normalized x 36.53–63.47, y 89.52–94.76.
  Size 18.32 × 5.5 m. Exactly the width of the centre lane.
- **App landmark:** none. Not the same as `cutBackZone.opp` (x 36.5–63.5, y 86–94.8), which
  reaches further out. Rules use the rectangle.
- **Our end only:** in Pitch Map reels it is drawn in their box (where we score). The mirror at
  our goal (my 5.5–11) is only drawn if a reel is about defending it.
- **What a player does there:** the best place to score from: get in here when the ball comes
  in. / ka: აქედან გოლის გატანა ყველაზე ადვილია: ჩაწოდებისას აქ შეიჭერი.
- **Movement: a one-touch finish from the golden zone (a cut-back)** (two of ours and their
  goalkeeper, no defenders):
  - Their goalkeeper starts at his near post, covering the 7: (36.8, 104), normalized
    (54.12, 99.05), facing the 7, 1 m off his line and 0.9 m inside the post (37.66).
  - Our 7 is near the byline, inside the box on the right: (48, 102), normalized (70.59, 97.14).
    He plays the cut-back along the grass, back and inwards, to (32, 95.5), normalized
    (47.06, 90.95), inside the golden zone. Pass 17.3 m. The pass line stays 6.1 m from the
    goalkeeper, so he cannot reach it.
  - As the ball travels (about 1 s), the goalkeeper shuffles across towards the middle of his
    goal, (36.8, 104) to (35, 103), normalized (51.47, 98.10): 2.1 m. He is still moving across,
    not set, when the 9 strikes the ball. That is why a cut-back works: it goes back, away from a
    keeper who is still at his near post.
  - Our 9 arrives from (35, 90), normalized (51.47, 85.71), and meets the ball at (32, 95.5):
    6.3 m, timed to arrive with the ball.
  - He shoots first time with the inside of the foot, low, to (31.3, 105), normalized
    (46.03, 100): 1 m inside the left post, the side the goalkeeper has not reached yet. Shot 9.5 m.
    The goalkeeper dives low towards it, but the ball passes 3.5 m from where he was when it was
    struck, beyond his reach.
  - This is not known error 2: the 9 is closer to goal than the 7 (9.7 m from the middle of the
    goal against 14.3 m), and the 7 has no angle. The ball crosses the line and the movement
    ends: no celebration, no replay of a goal.
- **Colour role:** golden zone colour, gold (#FFC81E): the name is the colour.

### Colour roles (whole series)
Ricco's override, 9 Dec 2026: every zone family has its own strong, clearly different colour.

| zone | role name | colour | source |
| --- | --- | --- | --- |
| build-up third | build-up colour | blue #2F6BFF | `KITS.home.shirt` |
| middle third | middle colour | lavender #B8AEE8 | `INK.muted` |
| finishing third | finishing colour | yellow #FDE047 | the app's pass colour (`PITCH_COLORS.pass`) |
| 5 lanes (wings, centre) | lane colour | white #FFFFFF | `INK.white` |
| half-space | half-space colour | violet #A855F7 | `KITS.awayGK.shirt` |
| Zone 14 | Zone 14 colour | orange #FF9A3C | `INK.orange` |
| the pocket | pocket colour | cyan #45D6FF | `INK.cyan` |
| the gap | gap colour | pink #FF7AC6 | `INK.pink` |
| the golden zone | golden zone colour | gold #FFC81E | `INK.gold` |

Sources are in `vendor/steadyball/packages/visuals/src/palette.ts` and
`packages/playback/src/overlay-shapes.ts`. None is green, so every colour stands off the grass
(#3F9A35 / #4BAA3E).

- **Strength:** fill at about 35% opacity, edge line 100%, so every zone reads strongly on
  grass. Labels: zone colour behind, violet (#1B1446) text.
- **Which zones share a frame:** the lanes with the half-space; Zone 14 with the golden zone; the
  pocket with the gap; any zone shown one after another in the
  trailer and quiz. Every one of these pairs is clearly different in hue: white vs violet, orange
  vs gold (labels always shown), cyan vs pink.
- **Two pairs are close and never share a frame:** lavender (middle third) and violet
  (half-space); yellow (finishing third) and gold (golden zone). So the thirds are never filled
  in the same frame as the lanes or as a smaller zone. When Zone 14 or the golden zone is
  drawn, the thirds are not drawn at all; Zone 14's back edge already marks the line into the
  finishing third (my 70).
- **Red (#FF4D6D) is never a zone colour:** it stays for "wrong" and "closed" (a closed pocket, a
  quiz's wrong answer). The app's red/white/cyan thirds drawing and its gold pocket should follow
  this table (PM to raise with the Engineer).

## Final mission
The zones are the map for every other concept. A mission may name a zone ("receive in the
pocket", "run into the gap") and must use the edges above. The pocket and the gap are always
worked out from the players in the scene.

## Never
- A zone drawn by eye, or at a size not on this page.
- The 5 lanes drawn as equal strips (13.6 m each). Their edges are the box and six-yard box side
  lines.
- Lane edges stopping at the boxes. They run from goal line to goal line.
- The thirds drawn from the halfway line or the box line, or unequal. Each is 35 m.
- The finishing third called "the box", or the build-up third drawn at their goal while our team
  attacks up.
- Left and right named from the camera, or from the opponent, instead of our team attacking up.
- The half-space drawn outside the box side line (that is the wing) or inside the six-yard side
  line (that is the centre).
- Zone 14 drawn inside the box, as the D only, as the full centre lane, or snapped to the lane
  lines.
- The pocket drawn at a fixed place with no opponents, behind their defensive line, or in front
  of their midfield line; or shown open when it is under 4 m deep or wide.
- The gap drawn between the two centre-backs (that is a different space), at a fixed place with
  no defenders, or called "channel" on screen or in a caption (except in the channels reel, playbook/channels.md, where "channel" is the word and is explained as this gap).
- The golden zone drawn as the whole box, including the six-yard box, past the penalty spot, or
  wider than the six-yard box.
- One zone family in another family's colour, or two families in one colour.
- Any movement other than those written here: the half-space pass, the pocket receive, the gap
  run and the golden zone finish, plus, in the thirds reel (`pitch-map-02-thirds`) only, the
  thirds' movements (a)-(d), and in the lanes reel (`pitch-map-03-lanes-attack`) only, the
  lanes' movements (a) and (b). No movement on Zone 14. The thirds' and the lanes' movements never
  appear in another reel.
- In the lanes movements: a winger said to be "in the wing" outside mx 0–13.84 or 54.16–68, or a
  player said to be "in the centre" outside mx 24.84–43.16; our 9 or their centre-backs pulled
  wide; their 6 countering or scoring after the interception in (a); in (b), the pass going
  anywhere but to the wide winger, or anyone running into the space that opens. The wrong way (a)
  is shown as wrong (red flash) and is always followed by the right way (b).
- More than one movement per zone (in the build-up third and in the lanes: the wrong way and the
  right way, once each). A movement that goes on into a full play (a second pass, a dribble, a rebound) beyond
  what it says, or other players joining it.
- In the build-up wrong way (a): their 9 shoots or scores, or the ball is lost anywhere but near
  our box. The wrong way is shown as wrong (red flash) and is always followed by the right way (b).
- A movement that leaves its zone's start or end positions, or a player moved off a worked
  example position.
- A pass through an opponent's shadow or within 2.5 m of an opponent.
- A goal celebration, or a goal anywhere but in the golden zone movement and the finishing third's
  movement (d).
- A player passes back to a teammate who is further from goal, and that teammate scores (known
  error 2). The cut-back goes to a player closer to goal, and in (d) the 9 scores alone. Known
  error 1 (a pressing forward runs straight instead of curving to block the pass to another
  defender): their 9's press in (a) and (b) is the only press in the series, and nobody is behind
  him to hide; the passes of (b) and (c) are our team's. Any reel that stages a press to teach
  pressing needs the cover-shadow page.

## Kid mistakes
Common misunderstandings about where a zone is or what it is for. They become the quiz's wrong
answers (reel 10, and the app's version).
- Thinks the pitch has two halves and no thirds, so the "middle" is just the halfway line (`wrong_zone`).
- Thinks the build-up third is near the goal we attack (`wrong_zone`).
- Dribbles near his own box instead of making the safe pass, and loses the ball in front of his
  own goal (`wrong_concept`: the brave move of the finishing third, used in the build-up third).
- Thinks the five lanes are all the same width (`wrong_zone`).
- A winger leaves the wing to be near the ball, so the centre gets crowded (`wrong_zone`).
- Passes into the crowded centre when a winger is free wide (`pass_lane_blocked`).
- Thinks the half-space is the wing (`wrong_zone`).
- Thinks the best way in is a long cross from far out wide, and the defender wins the header (`wrong_concept`).
- Mixes up left and right with the opponent's left and right (`wrong_zone`).
- Thinks Zone 14 is inside the box (`wrong_zone`).
- Thinks the golden zone is the whole box, or the six-yard box (`wrong_zone`).
- Thinks the pocket is a fixed place on the pitch, not a space between their lines (`wrong_concept`).
- Stands level with their midfielders and thinks he is in the pocket (`wrong_zone`).
- Thinks the gap is between the two centre-backs (`wrong_target`).
- Mixes up the pocket (between their lines) and the gap (inside their back line) (`wrong_concept`).
- Thinks defending means everybody runs to the ball, so the centre is left open (`wrong_concept`).

## Kid words
| en | ka |
| --- | --- |
| The pitch has a map. | მოედანს რუკა აქვს. |
| Three thirds: build-up, middle, finishing. | სამი მესამედი: აგების, შუა და დასრულების. |
| Five lanes, from touchline to touchline. | ხუთი ზოლი, ერთი ხაზიდან მეორემდე. |
| Left wing, left half-space, centre, right half-space, right wing. | მარცხენა ფლანგი, მარცხენა ნახევარსივრცე, ცენტრი, მარჯვენა ნახევარსივრცე, მარჯვენა ფლანგი. |
| The box lines show you the lanes. | ზოლებს საჯარიმოს ხაზები გაჩვენებს. |
| The half-space: between the wing and the centre. | ნახევარსივრცე: ფლანგსა და ცენტრს შორის. |
| Zone 14: the middle, just outside their box. | მე-14 ზონა: ცენტრში, მათ საჯარიმოსთან. |
| The pocket: behind their midfielders, in front of their defenders. | ჯიბე: მათ ნახევარმცველებს უკან, მცველების წინ. |
| The pocket moves with them. | ჯიბე მათთან ერთად მოძრაობს. |
| The gap: between their centre-back and full-back. | ღიობი: ცენტრალურ და განაპირა მცველს შორის. |
| The golden zone: between the penalty spot and the six-yard box. | ოქროს ზონა: პენალტის წერტილსა და კარის მოედანს შორის. |
| Know where you are, know your job. | იცოდე, სად დგახარ, და გეცოდინება, რა გააკეთო. |

Numbers for the voice: "მე-14" is read "მეთოთხმეტე".

## Decisions
1. **Thirds are equal (35 m each).** The simplest version coaches teach, and the app's `thirds.*`
   already use it; edges tied to the box or halfway would change the meaning of the names.
2. **Lane edges come from the box and six-yard box side lines (unequal widths).** The widely used
   five-lane split, findable on any pitch, and the app's reel drawings (`CHANNEL_X`) already use
   it; the rounded `channels.*` landmarks are within 0.36 m.
3. **Left and right are always our team's, attacking up.** One fixed view for the whole series, so
   a child never has to flip the map.
4. **Zone 14 is the grid cell (mx 22.67–45.33, my 70–87.5), 1 m short of the box line.** The name
   is the cell's number, so the grid is the definition; it matches the app's `zones.14` exactly.
5. **The pocket is a rectangle between two neighbouring midfielders and their defensive line,
   1 m in from each line, at least 4 × 4 m.** The simplest drawable version, like the app's reel
   pocket drawing (which still opens from 2 m deep; this rule wins); 4 m is about two players'
   width, enough to receive.
6. **The gap is the app's `channelBetween` strip (1 m in from each player, 5 m to each side).**
   It already exists in the engine, so the reel and the app draw the same shape.
7. **The golden zone excludes the six-yard box.** The taxonomy says "between the penalty spot and
   the 6-yard box", and the six-yard box is mostly the keeper's.
8. **Colours: Ricco's override, 9 Dec 2026** (`reels/pitch-map-01-trailer/feedback-1.md` point 2,
   `decisions.md`), replacing review 1's colours (lanes and half-space white, faint lavender
   thirds). Every zone gets its own strong colour: thirds blue / lavender / yellow, lanes white,
   half-space violet. Zone 14 orange, pocket cyan, gap pink and golden zone gold stay. Most come
   from the brand palette. The palette has only seven accent colours, and red is ruled out, so
   the blue and violet kit colours and the app's pass yellow are added. The two close pairs
   (lavender and violet, yellow and gold) never share a frame (Colour roles). Red is never a zone
   colour.
9. **Defending the lanes: close the centre, let them have the wing.** A general principle true
   in any zone and any system, not a team strategy; the wing is furthest from our goal.
10. **Georgian zone words:** "ზოლი" for lane (simple, not the passing-lane word პასის ხაზი),
    "ღიობი" for the gap, "აგების / შუა / დასრულების მესამედი" for the thirds. The Language
    reviewer checks them.
11. **One movement per zone: Ricco's override, 9 Dec 2026** (feedback 1 point 4, brief v2),
    replacing "no passes, no runs, no goals". Four movements (half-space diagonal pass, pocket
    half-turn receive, gap run, golden zone one-touch finish), each built from the zone's worked
    example. Each uses only the players it needs and stops at the key moment, so the viewer sees
    one idea. Defenders are left out of the half-space pass and the golden zone finish, because
    the zone is the lesson and not beating defenders.
12. **The golden zone finish comes from a cut-back, not a cross.** A cut-back along the grass is
    the simplest finish a youth coach teaches from that zone: a one-touch side-foot shot, no
    header.
13. **The thirds get four movements, for the thirds reel only** (brief `pitch-map-02-thirds`,
    9 Dec 2026). The same idea (dribble or pass) is right or wrong depending on the third, so it
    can only be shown by moving players. Each moment uses only the players it needs: three in the
    build-up third, five in the middle, three in the finishing third (our 9, their 4 and their
    goalkeeper): the shot is filmed from behind their goal, so the goal cannot be empty. The middle third's pass reuses the pocket example, so the two reels agree. The 1v1 ends
    with a low shot to the far post, which is what a youth coach teaches. The wrong way stops at
    the lost ball: showing them score would teach fear, not the rule.
14. **The golden zone finish has their goalkeeper too** (reviewer's note, review 5). Reel 9 films
    from behind the goal, so the goal cannot be empty. He starts at his near post against the 7
    and is still moving across when the cut-back is finished. The shot goes 3.5 m from him, to
    the far side. This is the reason a cut-back is taught.
15. **The lanes get two movements, for the lanes reel only** (Ricco's request, brief
    `pitch-map-03-lanes-attack`, 10 Dec 2026). Nine players: our 8, 9, 7 and
    11, their 6 and back four. That is the fewest that show "crowded" (six in the centre lane) and
    "space" (a back four whose full-back can be pulled out). It is set at the end of the middle
    third so the camera behind our goal sees all five lanes and both lines. In (b) both wingers
    stay wide (the fix for "both came inside") and the pass goes to the ball-side one, our 7. Their
    3 is pulled out but arrives late (8.6 m away), so "the space opens" is shown as the gap
    between their 4 and 3 growing (11.0 to 19.6 m) and the winger receiving free; nobody runs into
    the gap, which would be a second idea (zone 6). Like the thirds' wrong way, (a) stops at the
    lost ball.
16. **The lanes defending reel gets two movements, (c) and (d)** (brief `pitch-map-04-lanes-defend`).
    Nine players: our back four and two midfielders, their winger with the ball, their 10 and
    their 8. The ball is on our right wing at my 33, the wing being the lane we give away. (d) ends
    with the back-pass, not a tackle or a turnover: the idea is "shut the centre, give the wing",
    and a back-pass shows the winger had nothing inside. Our full-back drops goal-side 7 m off the
    ball and does not press, the simplest thing a youth coach teaches. The back-pass goes to a
    player, their 8, who is the ninth. Their 10 stays between our lines in both, so the same
    player is free in (c) and shut in (d). The wrong-way mistake has no app tag; left to the reviewer.
17. **The half-space reel gets three movements, W, C and H** (brief `half-space-01-sweet-spot`).
    Ten players, one more than "about nine": our 8, 9, 10 and 7 against their back four and two
    midfielders. The 7 is needed for W, the 9 for C, the 10 for H, so one start serves all three.
    Their full-backs stand wide in the wing lanes and both centre-backs in the centre, so the
    half-space between 4 and 3 is a real 19 m gap and the centre is a wall of four. The W cross
    is struck at my 68 (37 m out), the far-out cross the brief asks for. In W their 4 reaches
    the ball first and heads it clear; our 9 arrives 0.3 s late on purpose. In H their 3, 4 and 8
    all drop or track and close to about 5.5 m, but each is a stride late, which shows "not sure who takes him" without a
    tackle. Speeds follow the brief: runs 5 m/s or less, passes 10–12 m/s (the cross is 12). C uses
    the existing tag `pass_lane_blocked` (passes into the crowded centre). No app tag fits W.
