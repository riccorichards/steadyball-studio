REJECT

Review 8 of `playbook/pitch-map.md`: only the lanes movements (a) and (b) in zone 2 for reel 3
(`pitch-map-03-lanes-attack`), Decision 15, the two new kid mistakes and the changed Never lines.
Playbook reviewer, 10 December 2026. The rest of the page stays approved. I did not touch the page;
the "Waiting for review" line (line 4) stays until these fixes are in.

The football is right, and the geometry and rules hold almost everywhere (numbers below). Four
small things are wrong: two speeds no kid reaches, which also make the text disagree with itself,
one timing that contradicts itself, rule teams the schema does not know, and a missing camera line
without which the wrong way's key moment cannot be read on a 9:16 frame. Fix these and the section
passes.

## Problems

### 1. The wingers "jog" at 6.5 m/s (lines 163-165, 169)
- **Rule:** check 1 (would a real player move like this) and check 3 (the text matches the numbers).
- **What is wrong:** each run is 19.24 m and takes 2.96 s at 6.5 m/s. That is a full sprint from a
  standing start, faster than a good U13 runs 20 m (about 3.3-3.5 s). It is not a jog. A kid
  drifting inside to be near the ball runs at about 4-5 m/s.
- **Change:** lines 163-165: "jog inside ... at about 6.5 m/s" → "run inside, straight and slightly
  forwards, at about 5 m/s"; "Each run 19.2 m, about 3 s" → "Each run 19.2 m, about 3.8 s".
  Line 169: "At about 3 s" → "At about 3.8 s". The interception is not affected: the strike is
  still "as our 7 arrives".

### 2. (b) timing contradicts itself, and the pass is too hard for a kid (lines 183, 188-191)
- **Rule:** check 1 and check 3.
- **What is wrong:** line 183 says their 3 sets off at about 0.5 s. Line 188 says the pass is at
  about 1 s, "as their 3 sets off". Both cannot be true. The pass is 27.73 m at an average of
  15 m/s, which means about 18-19 m/s off the foot. That is shot speed for a 9-13-year-old, not a
  pass along the grass.
- **Change:** line 188: "At about 1 s, as their 3 sets off" → "At about 0.5 s, and their 3 sets off
  as the ball is struck". Line 189: "ball about 15 m/s, about 1.85 s" → "ball about 12 m/s, about
  2.3 s". Line 191: "receives at about 2.85 s" → "receives at about 2.8 s". Line 183: "At about
  0.5 s their 3 sees the free winger and has to go out to him" → "As the pass is struck, at about
  0.5 s, their 3 has to go out to the free winger" (a defender moves while the ball travels, which
  is what coaches teach).
- **Numbers with the fix:** the ball arrives at 0.5 + 2.31 = 2.81 s. Their 3 arrives at (58, 71) at
  0.5 + 8.94 / 4 = 2.74 s, 8.60 m from our 7, so `min_distance` 8 m still passes. Our 7 is in place
  at 1.35 s, before the ball. At the strike our 7 is at (61.86, 64.74). The lane to him is 7.84 m
  from their 6 and 14.44 m from their 3, and their 3 never comes closer than 8.18 m to the ball in
  flight. `lane_open` 2.5 m passes.

### 3. `count_in_zone` uses teams "ours" and "theirs" (lines 197-200)
- **Rule:** check 4 (a real rule type with valid values).
- **What is wrong:** `TeamSchema` is `home | away` (`vendor/steadyball/packages/content/src/common.ts`).
  "team ours" and "team theirs" would not validate.
- **Change:** "team ours" → "team `home`" (lines 197-198 and 200); "team theirs" → "team `away`"
  (line 198). Line 206: "from their players" → "from `{team: away}`".

### 4. Behind our goal with a low camera, the wrong way's interception cannot be read (line 146-148)
- **Rule:** the task's 9:16 check (the reel is made from this page).
- **What is wrong:** in (a) our 8 (40, 54), their 6's interception spot (40.6, 61.5) and our 7
  (41, 67) are all on one line straight up the pitch, pointing away from the camera. I projected
  them with `packages/cinema/src/maths.ts` (1080 × 1920, lens f 1150).
  - At the reels' usual behind-goal pose (on (34, 62), yaw 0, elev 19, dist 100) all three are at
    screen x 585-587. They stand 30 px and 20 px apart vertically, but each figure is 30-33 px tall,
    so they overlap. The pass is 50 px long on screen. With elev 22 and dist 84 it is the same.
  - At elev 45 and dist 100 on (34, 65), the gaps are 68 px and 45 px with figures 23 px tall, so
    all three read. The right-wing receive in (b), our 7 at (65, 66), is at x 864, inside TikTok's
    right buttons line (x 960), and our 11 at mx 8 is at x 209, inside the left edge (x 60).
  - At elev 50 and dist 80, our 7 is at x 949, on the edge of the TikTok buttons. That pose is too
    close.
- **Change:** add a line after "both back lines." on line 148: "Camera for both movements: behind
  our goal and high, about 45° up, about 95-100 m from (34, 65), so the pass up the centre in (a)
  does not stack our 8, their 6 and our 7, and both wingers stay inside the safe area. Not lower
  than about 40°."

## What checks out (script, metres; normalized = mx/0.68, my/1.05)
- **Normalized values:** every one is right to 2 decimals: (58.82, 51.43), (50, 69.52),
  (88.24, 60.95), (11.76, 60.95), (56.62, 59.05), (27.94, 71.43), (42.65, 72.38), (57.35, 72.38),
  (73.53, 71.43), (60.29, 63.81), (39.71, 63.81), (59.71, 58.57), (95.59, 62.86), (85.29, 67.62).
- **Lanes:**
  - Centre lane (mx 24.84-43.16): our 8 at mx 40, our 9 at 34, their 6 at 38.5, their 5 at 29,
    their 4 at 39, and in (a) our 7 at 41 and our 11 at 27.
  - Wings: our 7 at mx 60 and 65, and their 3's end at 58, are in the right wing (54.16-68). Our 11
    at mx 8 is in the left wing (0-13.84).
  - Half-spaces: their 2 at mx 19 and their 3 at 50 at the start.
  - The zone rectangles convert exactly: y 52.38-76.19 = my 55-80; x 36.53-63.47 = mx 24.84-43.16.
- **Start:** their 6 is 8.14 m from our 8. The closest pair of players is 5.83 m apart (all ≥ 2 m).
  Our 9 is 3 m in front of their centre-backs and 2 m in front of their full-backs, so he is
  onside. Gaps in their line: 2-5 10.05 m, 5-4 10.00 m, 4-3 11.05 m.
- **(a):**
  - The pass is 13.04 m, and their 6 is 2.11 m from it (< 2.5, so `lane_open` fails as written).
    Their 5 is 15.0 m from it, their 4 9.22 m and their 3 12.04 m.
  - Their 6 steps 2.16 m to (40.6, 61.5), which lies 0.02 m off the pass line and 7.52 m from our
    8. The ball takes 0.58 s at 13 m/s, so he moves at 3.7 m/s: realistic.
  - `count_in_zone` at the strike: home 3 (7, 9, 11) and away 3 (6, 5, 4); both wings 0 home.
    Before the runs, home has only our 9 in the zone, so the rule shows the crowding.
  - Our 7 is 5.51 m from the interception spot. Our 7 and our 11 are each 9.22 m from our 9.
- **(b):**
  - Our 7's run is 5.39 m (1.35 s at 4 m/s), and he ends 3 m from the touchline. `in_zone` right
    wing holds along his whole path, and `in_zone` left wing holds for our 11.
  - Their 3's run is 8.94 m (2.24 s at 4 m/s).
  - `gap_width` 4-3 is 11.05 m at the start and 19.65 m at the end (≥ 18 passes).
  - The pass is 27.73 m. Their 6 is 7.86 m from the line and their 3 at least 7.54 m along his run
    (the page's 7.9 and 7.5 are right). Their 5, 4 and 2 are 24.6, 20.3 and 29.7 m from it.
  - Facing −55: the ball's bearing is −115.6, 60.6° off; up the pitch is 55° off. Both are within
    the 95° vision, and that is a true side-on receive.
  - `min_distance` at the receive: their 3 is 8.60 m away (≥ 8), and the next nearest opponent,
    their 6, is 26.8 m away.

## Football (kids 9-13)
- The wrong way (both wingers drift to the ball, the centre jams, the pass up the middle is cut
  out) is the most common thing coaches correct at this age. The right way (hold the width, the
  full-back is pulled out, play the free winger) is what a good coach teaches. Their back four
  stays narrow with the ball central, which is realistic, and our 9 pinning both centre-backs is
  correct. Nothing scores and nothing goes on after the interception, so **known error 2** cannot
  occur, and no presser runs, so **known error 1** does not apply.
- Their 3 stops goal-side and inside our 7, 8.6 m off. That is the right first position for a
  full-back going out.

## Decision 15
- Nine players, the end of the middle third, both wingers wide in (b), the pass to the ball-side
  winger, and nobody running into the gap: these are the choices a good youth coach would make.
  "Crowded" needs bodies in the centre, and "the full-back is pulled out" needs a back four. Not
  running into the gap keeps it to one idea (zone 6 owns that). Agreed.

## Kid mistakes and Never lines
- "A winger leaves the wing to be near the ball" (`wrong_zone`) and "Passes into the crowded centre
  when a winger is free wide" (`pass_lane_blocked`) are both real tags
  (`vendor/steadyball/packages/content/src/mistake-tags.ts`) and match (a). Fine.
- The changed Never lines rule out what matters: wingers outside the lane metres, our 9 or their
  centre-backs pulled wide, a counter after (a), a second pass or a run into the gap in (b), and
  (a) never shown without (b). Fine.
