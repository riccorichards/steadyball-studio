REJECT

Review 1 of `playbook/cover-shadow.md` (Status: draft). Playbook reviewer, 7 December 2026.

Most of the page is right. The concept fits a youth coach, the Introduction is a calm midfield
moment with four players, there is no strategy, and the geometry is correct (numbers below). Two
things must change before it can be approved.

## Problems

### 1. The trigger contradicts the `wrong_timing` kid mistake, and with this trigger the 6 would pass to the 8
- **Lines:** 28 (`Trigger: the ball reaches their 6.`) and 88–89 (kid mistake: "Starts the run
  too late, after the ball has arrived, and the pass is already gone (`wrong_timing`)").
- **What is wrong:** the page tells the presser to start the run when the ball reaches the 6, then
  lists that same timing as a kid mistake. The reel's right way and its wrong way would be the
  same timing. It is also not what a coach teaches: you go while the pass is still travelling.
- **Numbers:** our 10 starts 10.85 m from the 6. The run is 10.47 m, about 2.1 s at 5 m/s. On
  the curved path the 8 is first in the shadow after 8.1 m of the run (6 at 7.1 m, angle 7.2°),
  so if the run starts when the ball arrives, the 8 is open for about 1.6 s while the 6 is
  already facing forward (facing 180). A real 6 plays that pass. The 4 → 6 pass is 14.3 m, about
  1.2–1.4 s. If the run starts as the 4 passes, our 10 has covered about 6–7 m when the 6
  receives, and the 8 is hidden about 0.3 s later. That works.
- **Change:** line 28 to: "**Trigger:** their 4 passes to their 6. Our 10 starts the curved run
  while the ball is travelling, so the 8 is hidden just after the 6 receives." In the Phase
  (line 19), say the 4 *is passing* into the 6 rather than *has just passed*. Keep the
  `wrong_timing` kid mistake as it is; with the new trigger it is a real mistake.

### 2. Left and right are reversed (lines 23 and 37)
- **What is wrong:** their 6 faces 180, towards our goal, so his left is +x and his right is −x.
  - Line 23: our 10 at (46, 52) is at x 46 < 50, which is the 6's **right**, not his left.
  - Line 37: our 10 ends at (54, 58), on the 8's side (+x, the 6's left). That blocks the 6's
    left, so the 6 can play back or to his **right** (the 4 is at x 40, back and to his right),
    not "back or to his left".
- **Change:** don't rely on left and right. Line 23: "about 10 m in front of the 6, on the side
  away from the 8 (x 46)". Line 37: "so the 6 can only play back, away from the 8's side".

Nothing else needs to change. Leave the positions, path, rules, Never list, kid words and
Decisions as they are.

## Geometry (measured: x × 0.68, y × 1.05; script in the reviewer's scratchpad)
- Distances: 10 start to 6 is 10.85 m ("about 10 m", ok). 10 end to 6 is 5.00 m. 6 to 8 is
  15.01 m. 6 to 4 is 14.32 m.
- Run: the segments are 4.21 + 4.38 + 1.88 = 10.47 m, and the straight line is 8.32 m. That
  matches the "about 10.5 m instead of 8.3 m" on the page.
- (55.5, 56.5) and (54, 58) are both exactly on the 6–8 line (0.00 m off). The last leg runs
  along it.
- At the end, the 8 is 10.0 m behind our 10, 0° off the line from the ball through our 10. He is
  in the shadow (20° and 15 m, and also in the engine's cone with its 2 m base).
- On the way in, the 8 is in the shadow at every sample after the 10 is within 7 m of the 6. The
  first such sample is at 6.99 m from the 6, angle 3.6°, with no failures. The rule holds, but
  only by about 0.5 m: at 7.6 m from the 6 the angle is still 21.3°.
- The straight run from (46, 52) hides the 8 only in its last 1.2 m (6 at 5.5 m or closer). The
  curved run hides him for its last 2.4 m (6 at 7.1 m or closer). So the page's "why curved"
  matches the numbers.
- Curve rule: (52, 53) is 2.4 m off the straight start–end line, on the 8's side. It passes.
- Facing: the bearing from our 10 to the 6 is −32.9°, and the page says about −35, so `sees`
  passes (95° half-angle).
- The 6 → 4 lane is open: our 10 is 5.0 m from it and the 8 is a teammate. The 4 is not in our
  10's shadow (he is in front of him, 177° off).
- All pairs are at least 5 m apart, so the 2 m minimum holds.
- Rule types: `in_shadow`, `max_distance`, `min_distance`, `sees`, `lane_open` and
  `count_in_zone` exist in `rules.ts` with these params, and `pitch` is a landmark. The tags
  `straight_run`, `too_far`, `wrong_angle`, `wrong_target`, `wrong_timing` and
  `pass_lane_blocked` exist in `mistake-tags.ts`. The example solution passes every rule.

## Known errors
- 1 (straight run instead of a curve that blocks the pass): ruled out by the first Never item and
  the curve rule.
- 2 (the pass back to a teammate further from goal, who scores): in the Never list, and nobody
  scores in the scene.

## Decisions
1. Hide the forward pass and leave the back pass open: right. This is what a youth coach teaches
   in midfield, and the reward is clear.
2. End about 5 m away (2–6 m): fine for the Introduction. The 8 is hidden and it reads clearly on
   a phone. Challenges can tighten it later.
3. "Press" in Georgian left to the Localizer: fine. The glossary has პრესინგი for the Localizer to
   use.

## Kid words
They are fine. The Georgian is natural, and "რკალით გაიქეცი" fits the glossary's "რკალისებური
გარბენა".
