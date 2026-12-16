PASS

Page: `playbook/box-to-box.md` (reel-only, Introduction + movement B2B). First review of this page.
The football is right and the numbers hold. Four small exact fixes below: three make rule 9 match
what the play really does, one corrects two numbers. None changes a position or a path. Apply them
before the play is built.

## Exact fixes (wording given)
1. **Rule 9 fails as written (measurable rule).** Our 9's bend from (35, 86) to (40, 99.5) crosses
   rule 8's zone (mx 26 to 42, my 88.5 to 97) from about 8.6 s to 10.4 s: at 9.0 s he is at
   (36.7, 90.7), at 10.0 s at (38.4, 95.3). The football is fine (he clears the spot before our 8
   arrives, and their 5 goes with him), but the text and the rule say "never".
   - Line 155, replace with: `9. Our 9 not \`in_zone\` rule 8's zone from 10.9 s to 12.2 s (he has cleared the space for the 8). Script check.`
   - Lines 131-132, replace "He never goes into the penalty-spot area." with: `He crosses the penalty-spot area early and is out of it by 10.4 s, before the cut-back.`
   - Line 183, replace with: `- Our 9 is in the penalty-spot area when the cut-back is struck and takes the 8's space, or the 8 runs to the near post`
2. **Two numbers in the text.** Line 135: "their 4, 3.9 m" becomes `their 4, 4.4 m`. Line 126:
   "4.7 m from our 7" becomes `5.0 m from our 7`.

## Geometry (metres, measured by script)
- Win: their 10 dribbles 3.54 m in 0.8 s (4.4 m/s); our 8 steps 4.03 m (5.0 m/s), ends 1.0 m
  goal-side of the ball at (31, 20). Start: our 8 is 2.5 m nearer our goal and 4 m to the side.
  Correct.
- Carry 2.69 m. Pass 1: 10.40 m, arrives 2.27 s. Nearest opponent to the line: their 10, 3.9 m
  (3.55 m to our 6's start spot). Open.
- Pass 2: 38.01 m, arrives 5.22 s. Nearest opponent: their 6, 15.1 m (to our 7 at the pass:
  their 6 15.2, their 10 14.3, their 4 24.2, their 5 32.5). Open. Onside: our 7 at my 54, their
  4 and 5 at my 69.3 and 68.7 at 2.5 s.
- Our 8's run: 70.64 m straight line, 3.4 s (32.7, 33.5), 10.4 s (35.8, 82.4), 10.9 s
  (36.0, 85.3) = norm (52.94, 81.24), enters the box at 11.44 s, 12.2 s (36.5, 93.0). Average
  6.54 m/s, top 7.0. Totals 77.4 m and my gain 73 m: correct.
- Our 8 past their 6: at 7.0 s, my 58.6 vs 58.9, 6.2 m apart across. Correct ("about halfway"
  is my 58; fine). Their 6 at 10.9 s (29.5, 74.4), at 12.2 s (30.0, 79.6): 13.4 m behind the shot.
- Their 5: 22.56 m at 3.22 m/s, then 16.35 m at 5.64 m/s; 1.58 m from our 9 at 10.9 s. Their 4:
  28.64 m at 3.58 m/s, then 11.18 m at 5.88 m/s. Our 9: 4.0 and 4.96 m/s. Our 7 carry 38.83 m at
  7.0 m/s, arrives 10.75 s; their 4 closes from 20.6 m (6 s) to 5.0 m (10.9 s). All under 7.5 m/s.
- Cut-back: 17.01 m, arrives 12.21 s. To the target line: their 4 4.38, our 9 4.48, their 5 6.06,
  their 1 10.0. Rule 6 as checked (7 to 8's real spot at 10.9 s): their 4 4.91, their 5 9.19.
  Open both ways.
- Known error 2: our 8 12.26 m from goal centre, 32.7 degrees of goal; our 7 18.68 m, 6.2 degrees.
  The pass goes to the better player. Correct.
- Shot: 13.0 m, in at 12.79 s, aimed 1.16 m inside the far post. Keeper 3.12 m from the line,
  0.59 s to react: a low first-time side-foot to the far corner beats him. Plausible.
- Rule 7: nearest opponent to our 8 from 10.9 to 12.2 s: 12.7 m falling to 8.6 m (their 5 at the
  shot). Passes 6 m.
- Rules 1, 4, 5, 8 pass at their times (8 at win norm (45.59, 19.05); our 6 max my 40; 8 at
  cut-back norm (52.94, 81.24); at shot (53.68, 88.57)). Rule types `in_zone`, `lane_open`
  (clearanceM), `min_distance` with `{team: away}` all exist in `rules.ts`. Rule 9 fails as
  written: fix 1.

## Football
- What a good coach teaches: win it goal-side from the front-side, give it, go; ball travels,
  player follows; arrive late and central; someone stays behind. Yes, all of it.
- Their 6 jogging at 4 m/s on a counter is ball-watching, which is the teaching point. Real.
- Their 4 at (48, 103) sits 1.5 m off the line from our 7 to the near post: he covers the near
  post, as the text says.
- Players' claims: Valverde and Camavinga (Real Madrid, cover the pitch), Bellingham (goals by
  arriving from midfield), Gerrard (Liverpool captain, midfielder), Lampard (Chelsea's all-time
  top scorer, 211, a midfielder) are all true. Lampard is top scorer outright, so "as a
  midfielder" undersells him. Optional wording: `Lampard, a midfielder, is Chelsea's all-time top
  scorer.` Check the club lines are still current on the day the reel posts.

## Beta rules
- Nine players, not three or four. Accepted for this reel only: the idea is "from our box to
  their box in one attack", and the shot, the empty spot and the late arrival each need the
  players named. Each one has a single job. Not a precedent for app Introductions.
- No system or formation; the Never list bans naming one. Good.

## Known errors
- Known error 2 is covered (Never line 185, script rule 13). Known error 1 cannot happen here
  (no presser) and the Never list says so. Good.

## Decisions
- Nine players with keeper: right for a reel with a shot.
- Our 9 in: right. His near-post run explains the empty spot (with fix 1 to the text).
- Our 6 takes pass 1 and stays: right. It shows why the 8 is free to go.
- Their 4 covers the near post, does not tackle: right. Retreating defenders protect the goal.
- Our 7 starts high: right, and it gives the timing.
- Real time, no time-lapse, 12.2 s: right.
- Win zone to my 21 (box and arc): right; my 20 is "near his own box".
- Straight run: right. Shortest and central.
- Shot at 22 m/s outside the pass limit: right.
- "ბოქსიდან ბოქსამდე" as the name, "საჯარიმო" elsewhere: fine; Georgian commentators use the
  name, and the rest is natural.
- No mistake tags: right, none invented.

## Kid words
Clear for a 10-year-old. Georgian is natural ("წაართვი, გადაეცი, გაიქეცი!", "შეიჭერი
საჯარიმოში", "უკან ჩააწოდე"). No change.
