REJECT

Page: `playbook/channels.md` (draft). The football is right. Channel geometry, offside, the through
ball, the cut-back and the three reasons all hold when measured. What fails is timing: one run
stutters, three defenders sprint at or past the page's own limits and then stop dead, and in CH-W
two defenders step faster than anyone can. There are also two rules that cannot pass as written,
one blind-side window that is off, and one colour that is not named. Each fix below is small. The
picture stays the same.

All numbers were measured by script (python, metres, x × 0.68, y × 1.05; ball slows 1 m/s every
second).

## Problems and exact fixes

1. **Our 9's run stutters between 3.4 s and 4.86 s (rule 15: no acceleration above 3.5 m/s²).**
   Lines 112-113. Here are the average speeds between his spots: 3.4 to 3.6 s, 0.66 m = 3.3 m/s;
   3.6 to 4.0 s, 3.0 m = 7.5 m/s; 4.0 to 4.86 s, 5.0 m = 5.8 m/s. Going from 5.3 to 3.3, then to
   7.5 and back to 5.8 m/s in under a second needs more than 10 m/s². The reel draws a curve
   through timed spots, so he will visibly brake and then lunge. The spots themselves are fine.
   Only the times are wrong. Over the whole stretch (8.66 m in 1.46 s) a smooth rise from 5.3 to
   6.5 m/s fits exactly.
   - Line 112: "about 3.6 s: (16.4, 82.0)" becomes `about 3.52 s: (16.4, 82.0)`. "About 4.0 s:
     (16.3, 85.0)" becomes `About 4.06 s: (16.3, 85.0)`.
   - Check: the segment averages become 5.46, 5.56 and 6.25 m/s. The 3.4 s spot (the key frame)
     does not change.

2. **Their 2, 4 and 5 run at or beyond the page's own limits and then stand still at once
   (rule 15, football realism).** Lines 41, 124-133, 159.
   - Their 2: 18.24 m by 7.0 s. From standing with a = 3.5 and a top speed of 7.5, the most he
     can cover in 3.5 s is 18.21 m, and that is with no time to turn from facing the ball.
     Then he would hit our 9 at 7.5 m/s, 4.0 m away, but line 159 says he "stops".
   - Their 4: 21.34 m in 4.05 s, against a maximum of 21.35 m. That means flat out the whole
     way, and then he "stays" at 6.8 s, which is a stop from 7.0 m/s in no time.
   - Their 5: 23.82 m in 4.25 s (maximum 24.46). Easing at 3.5 m/s² over the last 2 m only gets
     him down to 6.8 m/s. He cannot stand at G 3.9 m from his goal line and then "take one step".
     Even braking at 6 m/s² he cannot stop at G by 7.0 s.
   - Fixes:
     - Line 41: after "accelerations at most 3.5 m/s²" add `, braking at most 6 m/s²`.
     - Lines 124-127 (their 5): replace "accelerating at 3.5 m/s², top 7.8 m/s, easing over the
       last 2 m. At G at 7.0 s" with `accelerating at 3.5 m/s², top 7.8 m/s, braking over the
       last 2.9 m. At G at 7.0 s, still running at about 5 m/s`. Then add `He pulls up at
       (22.2, 103.15), normalized (32.65, 98.24), at about 7.85 s.`
     - Lines 128-130 (their 2): `Their 2 holds, watching the ball, until 3.5 s. Then he turns
       (3.5 to 3.7 s), finds our 9 and chases, straight, towards (19.3, 97.9), normalized
       (28.38, 93.24), at up to 7.5 m/s. At 4.86 s he is 10.0 m behind our 9; at 7.0 s he is at
       (18.46, 94.01), normalized (27.15, 89.53), 5.6 m behind him and 5.2 m off the cut-back
       line. He brakes and stops at (19.3, 97.9) at about 8.15 s, 1.6 m short of our 9: no
       contact.`
     - Lines 131-133 (their 4): replace "there at 6.8 s" with `braking at the end: at 7.0 s he is
       at (39.53, 98.56), normalized (58.13, 93.87), still slowing, and he stops at (39.5, 99) at
       about 7.4 s`.
     - Line 159: delete "their 5 takes one step towards the ball, their 2 stops". Write `their 5
       and their 2 pull up as above`.
     - Follow-on numbers: line 150, their 2 is now `5.2 m` from the cut-back line (their 5 is
       still 3.0). Line 177, rule 8 and Decision 9: CB gap at 7.0 s is `17.1 m` (rule 8's m 16
       still passes). Rule 5: `nearest opponent to R is their 2, 10.0 m`. Rule 13: `nearest at
       the shot: their 4, 11.2 m` (their 5 12.8, their 2 11.8). Shot line: their 1 3.44 m, their
       4 5.5 m (unchanged).

3. **CH-W: the squeeze on our 9 is impossible in 1.45 s (rule W6 / CH rule 15).** Lines 224-228.
   Their 5 moves 4.88 m and their 4 moves 3.88 m, each from standing to standing, between 0.85
   and 2.3 s. That needs about 9.3 and 7.4 m/s². With a = 3.5 and braking at 6, the most anyone
   can cover in 1.45 s and stop is 2.3 m. Nothing in CH-W needs 0.85 s as a trigger, because our
   9 never moves.
   - Lines 224 and 227: "0.85 s to 2.3 s" becomes `0 s to 2.3 s` (both). Line 225: "at about
     3.4 m/s" becomes `top about 3.0 m/s`. Their 4's top is about 2.1 m/s.
   - The rest of CH-W holds. Their 5 is 2.02 m from our 9, their 4 is 3.61 m from him, and the
     channel is 17.06 m wide. The pass line is 2.00 m from their 5 (`lane_open` fails as
     intended). I is on the pass line (0.006 m off) and 15.50 m from our 10. The ball arrives at
     3.75 s at 11.75 m/s. Their 5 accelerates steadily at 3.17 m/s² and arrives at 4.0 m/s. He
     comes no closer than 1.41 m to our 9 and stops the ball 1.74 m from him. Our 8 is at
     (31.7, 63.7) at 3.75 s.

4. **The blind-side window is wrong, and the Never line contradicts the run.** Line 170 and
   Decision line 317. Their 2 is looking at the ball in flight, and the angle between the ball
   and our 9 is at least 95° only from 3.20 s to 3.53 s: 3.20 s 94.9°, 3.25 s 96.6°, 3.4 s 98.9°,
   3.5 s 96.6°, 3.55 s 94.9°. The key frame (3.4 s, 98.9°) is right.
   - Line 170 and line 317: "3.25 s to 3.55 s" / "3.25-3.55 s" becomes `3.2 s to 3.5 s`.
   - Lines 261-262: as written, the run breaks this Never line. At 2.5 s our 9 is 3.05 m from
     their 2, in front of him, and inside his view (at 3.0 s it is 82°). Replace "or runs in front
     of their 2 where he can see him." with `or, after crossing their line, stays in front of
     their 2 (on his ball side) instead of going behind his back.`

5. **Two rules cannot pass in the example solution (measurable rules).**
   - Lines 189-190, rule 7: the example is supposed to pass every rule. "`sees` their 2, targets
     [our 9], fails" asks for a rule that fails, and `rules.ts` has no "does not see". Delete that
     sentence and keep the script check (at least 95°, measured 98.9° at 3.4 s).
   - Line 183, rule 3: `onside_at_pass` needs `passAfterM` (the distance along the runner's path
     at the pass). Write `` `onside_at_pass` our 9, passAfterM 4.0 `` (2.0 m + 1.98 m from
     (21, 74.5) to his 2.5 s spot).

6. **The shaded empty middle has no colour (Ricco's override, 9 Dec 2026).** Line 213. It appears
   at the same time as the pink channel, so it needs its own strong colour, clearly different from
   pink and not red. Write: `the empty middle shaded cyan (#45D6FF, "free, go here"; no pocket in
   this reel)`. Also give their 2's 95° view cone a stated colour that is neither pink nor red
   (e.g. `white at 60%`).

## Geometry (measured)
- Channel at the pass: their 5 (27.2, 77.7), their 2 (14.96, 77.7). Width 12.24 m. Strip mx
  15.96-26.2, my 72.7-82.7, the same as zone 6. Gap between the centre-backs at the start: 13.60 m.
- Our 9 at the start: 6.98 m from their 5 and 6.84 m from their 2 (rule 2 passes, they differ by
  0.14 m). In the channel.
- 9's run: 17.16 m in total. 0.85 to 2.0 s: 2.0 m (3.0 m/s² up to 3.5 m/s). Then segment averages
  of 3.96, 4.70, 4.89 and 5.28 m/s up to 3.4 s. After that, see problem 1. Headings -53, -45, -24,
  -25, -13, -12, -2, 0 (the curve is real). He crosses my 77.7 at mx 17.73: 2.77 m from their 2,
  9.47 m from their 5, inside the channel (rule 4). Closest to their 2 at 3.0 s: 2.59 m. At 3.4 s
  he is at (16.54, 81.36), in the strip (rule 1).
- Offside 1, through ball at 2.5 s: the line is my 77.7 and our 9 is at my 77.1, so he is onside
  by 0.6 m. Our 8 is at my 58.7. Offside 2, cut-back at 7.0 s: our 8 is at my 86.19, behind the
  ball (my 99.5), so he cannot be offside. Both checks pass.
- Through ball: 32.58 m, 15 m/s, 2.357 s, arrives at 12.64 m/s. It crosses my 77.7 at mx 21.51 at
  3.84 s. Distance from the line: their 5 5.24 m, their 2 6.03 m, their 4 17.77 m, their 1
  18.25 m. Against the moving defenders, the closest is their 5 at 5.64 m (3.78 s) and their 2 at
  5.68 m (4.11 s). Our 9 reaches it first by 9 m or more. Note: line 122 says "2.6 m in under
  0.7 s". The ball is nearest their 5 at 3.68 s, 1.18 s after the pass. Even so, his 0.25 s hold
  leaves him about 1.5 m. The conclusion holds; the number is wrong.
- Blind side at 3.4 s: the ball is at (23.90, 72.06), exactly on the pass line. From their 2 the
  ball is at bearing 122.3° and our 9 at 23.3°, so the angle is 98.9°. The writer's 99° is
  confirmed. The margin over the 95° view is 3.9°.
- Their 5 to G: 23.82 m. G is exactly on the line from K to the near post (0.00 m off) and 3.50 m
  from K. At 5.79 s their 5 has dropped 14.7 m and their 4 14.3 m ("14 m" is right).
- Gap between the centre-backs: 13.60 m at the start, 17.01 m at 7.0 s as written (17.09 m with
  fix 2). The middle (mx 25-37, my 84-97) is empty at 7.0 s: their 5, 4, 2 and 1 are all outside
  it. Rule 9's zone is mx 25.0-37.0, my 84.0-97.0, which is correct.
- Our 8: 35.06 m. Accelerates at 3.0 m/s² up to 7.0 m/s by 4.13 s. Crosses my 77.7 at mx 30.87 at
  5.78 s. At 7.0 s he has run 28.24 m (the spot (30.39, 86.19) is on his line) and is 2.3 m
  outside the box (rule 10 passes). The last 6.82 m take 1.03 s at 6.62 m/s on average.
- Carry R to K: 10.02 m at 4.68 m/s. K is 5.5 m from the goal line and 5.34 m outside the
  six-yard box.
- Cut-back: 12.35 m, 1.03 s, arrives at 11.47 m/s. Distance from the lane: their 5 2.99 m, their
  2 3.78 m (5.21 m with fix 2), their 1 9.71 m, their 4 11.24 m. The lane is open, though the
  margin to their 5 is only 0.49 m. Our 8 is 12.65 m from goal and sees 30.9° of it; our 9 is
  15.51 m away and sees 10.1°. Known error 2 is avoided.
- Shot: 13.63 m to (36.46, 105), 1.2 m inside the far post (37.66). The line passes their 1 at
  3.44 m and their 4 at 5.52 m. Goal at 8.65 s, which is right.
- Their 1: 9.30 m in 3.2 s (2.91 m/s). Fine.

## The three reasons (football)
- **(a) Whose man?** True, and it is the first thing coaches teach about the channel. Our 9 stands
  7 m from each defender and neither moves until after the pass (rule 2). It shows clearly.
- **(b) Blind side.** True. A full-back facing a ball played past his inside cannot also watch a
  runner spinning off behind him. It is visible only for about 0.33 s with a 3.9° margin, so it
  needs the slow-motion key frame at 3.4 s as written. Before 3.2 s their 2 can see our 9 (that
  is the curve across his front), which is why fix 4 rewrites the Never line.
- **(c) The line is pulled apart.** True. Covering the channel drags their 5 4.6 m wider and 23 m
  deep, and the penalty-spot area behind him empties. The CB-to-CB widening is modest (13.6 to
  17.0 m). What the viewer actually sees is their 5's arrow and the empty shaded middle, so the
  overlay should lead with those rather than the width figure. No change required.

## Beta rules
- Seven players, not three or four. This is accepted for this cinematic reel only, as in
  `box-to-box-1.md`. There is a shot, so there is a keeper, and their 4 is needed for the middle
  to open. Each player has one job. It is not a precedent for app Introductions.
- No system or formation, and the Never list bans naming one. Good.

## Known errors
- Known error 2: covered (line 270-271, rule 12) and measured as avoided.
- Known error 1: there is no presser, and the Never list (line 278) forbids adding one. Good.

## Decisions
- Cut-back, not shot: right (10.1° against 30.9°, 15.5 m against 12.65 m).
- Seven players: right for this reel (see Beta rules).
- No midfielder of theirs: right. Tracking a late runner is another lesson.
- 10 passes, 8 arrives: right, those are the natural roles.
- Curve out and then up behind their 2: right, and it is the run a coach teaches. Fix the window
  times (problem 4).
- Blind side measured with a 95° view at 3.4 s: right. The window is 3.2-3.5 s.
- Timed run, not flat out: right. Keep it smooth (problem 1).
- Their 5 and 2 do not move before the pass, and their 2 reacts last: right.
- Their 5 goal-side on the line to the near post: right, a covering defender protects the goal
  first. He arrives still running (problem 2).
- Their 4 drops straight back: right. Retreating centre-backs run to their goal, and that is why
  the penalty spot empties. He has to brake (problem 2).
- Received 1.5 m inside the box: right. The keeper can cover at most about 7 m by 4.86 s and the
  ball is 18 m from him.
- Channel drawn at the pass and then held: right.
- CH-W tight marking on the ball side: right. Start the squeeze at 0 s (problem 3).
- "დერეფანი" for channel: a reasonable choice, and the Language reviewer confirms it. For the
  Language reviewer: "გვიან მიდი — თავისუფალი დახვდები" reads oddly. "გვიან მიდი, თავისუფალი
  იქნები" is more natural.

## Small notes (no change required)
- Line 72 says our 8 "eases off so he arrives late". He actually sprints at 7.0 m/s and is late
  because he starts 20 m deep; he only eases at the very end. Optional rewording.
- Line 99: 17.79 m, written as 17.9.
