REJECT

Page: `playbook/box-to-box.md`, movement B2B-W only (B2B approved in `box-to-box-1.md`, unchanged).
Our 8's mistake is right and the numbers for it hold. Two problems: their 5's clearance cannot
happen at real speed, and W1 carries over a rule that means nothing in B2B-W. Status stays
`approved` for B2B; B2B-W must not be built until both fixes are in.

## Problems and exact fixes

1. **Their 5's clearance is impossible (football realism; also breaks W9 in practice).**
   Lines 199-201. At 10.9 s he arrives at (39.5, 101) running at 5.6 m/s towards his goal line.
   The text has him turn round at once (his new direction is opposite: cos -0.998) and cover
   9.66 m to (35.1, 92.4) in 1.45 s. That averages 6.66 m/s. Even from a standing start with a
   7.5 m/s cap, he would need to accelerate at 23 m/s². Elite players manage about 5 to 7. He is
   6.06 m off the cut-back line, and a 13 m/s ball outruns him: at his best he covers about 2 m
   before the ball passes him at 11.74 s. A defender of any age cannot clear this ball. It rolls
   through, and their 6, jogging up behind the play, is the one it reaches.
   - Line 173, replace "Nobody arrives at the penalty spot, and their 5 clears." with:
     `Nobody arrives at the penalty spot; the ball rolls through and their 6 clears it at the edge of their box.`
   - Line 175, replace "It ends at the clearance, 12.35 s." with: `It ends at the clearance, 13.5 s.`
   - Lines 199-203, replace the three bullets (their 5 reads it / he clears / ...) with:
     `- Their 5 stays with our 9 at (39.5, 101): he is 6 m off the line and the ball is past him before he can turn.`
     `- The ball rolls on through the empty spot along the same line, slowing from 13 to about 10 m/s (11.5 m/s average), and out of the box.`
     `- Their 6, jogging up and watching the ball, speeds up and meets it at (22.8, 86.8), normalized (33.57, 82.69), at 13.5 s: 14.1 m from where he was at 10.9 s, 5.4 m/s average, 1.7 m outside their box. He clears first time towards our left touchline, aimed at (0, 80), normalized (0, 76.19): 23.8 m, out for a throw-in. The play ends at 13.5 s with the clearance.`
   - Line 205, replace "their 6 reaches (30, 80) and stands" with:
     `their 5 holds (39.5, 101); their 6 as above`.
   - W6 (line 214-215): "from 10.9 s to 12.35 s" becomes `from 10.9 s to 13.5 s` (both places).
   - W7 (line 217-218), replace with: `W7. \`max_distance\` their 6 to \`ball\`, 1 m, at 13.5 s, at (22.8, 86.8).`
     (`max_distance` accepts `"ball"` as target in `rules.ts`; the script fallback is not needed.)
   - W8 (line 219): "nobody but their 5" becomes `nobody but their 6`.
   - Decision lines 308-309, replace with: `- B2B-W: their 6 clears, not their 5 or the keeper: their 5 is 6 m off the cut-back line at the near post and a 13 m/s ball runs away from him; the ball runs on to their 6, who is jogging up behind the play.`
   - Decision line 312, replace with: `- B2B-W: nobody touches the ball until it has rolled through the empty spot and out of the box, so the empty spot is on screen.`

2. **W1 keeps B2B rule 6, which checks the wrong lane in B2B-W (measurable rule).** Line 207.
   `lane_open` our 7 to our 8 at 10.9 s is, in B2B-W, a 66.8 m lane from (52, 100) to our 8
   standing at (33, 36). It passes (nearest opponent their 4, 5.0 m), but it says nothing about
   the cut-back. `lane_open` only takes player to player and there is no player at the target.
   - Line 207-208, replace W1 with:
     `W1. B2B rules 1, 2, 3 and 4 apply unchanged (same win, same passes, our 6 stays). Script check: no opponent within 2.5 m of the cut-back line, (52, 100) to (36.5, 93), at 10.9 s.`

## Geometry (metres, measured by script)
- 0 to 2.3 s: our 8 on his B2B line, 4.0 to 7.0 m/s over 2 s (11 m, matching B2B's 3.4 s spot
  (32.7, 33.48)). At 2.3 s he is at (32.27, 26.70), normalized (47.45, 25.43), 5.35 m/s. The page's
  (47.5, 25.43) and 5.4 m/s are fine. W2 is consistent.
- Brake 2.3 to 3.6 s: 3.48 m at 4.1 m/s², stop (32.49, 30.17) = page (32.5, 30.2). Realistic.
- Jog 5.2 to 7.6 s: 5.85 m at 2.44 m/s (page 5.8, 2.5). W5 (3.0 m/s or less from 3.6 s) passes.
- Furthest point my 36 (normalized 34.29). W4 (y 42.86 or less) passes. At 10.9 s he is 57.1 m
  from (36.5, 93).
- Our 6 drift: ends 5.0 m from our 8 at 12 s; closest 3.8 m. Fine, two midfielders side by side.
- Nobody home within 6 m of (36.5, 93) from 10.9 s on: our 9 7.38 m (holds), our 7 17.01 m, our 8
  57.1 m, our 6 53 m or more. Passes (also to 13.5 s with fix 1). W6 zone is mx 30.5 to 42.5,
  my 87 to 99. Our 9 at my 99.5 is outside by only 0.5 m, so keep him exactly at (40, 99.5).
- Cut-back: 17.01 m, nearest opponent their 4 4.38 m, their 5 6.06 m. Open.
- Their 5 as written: 9.66 m in 1.45 s (6.66 m/s average) after a full reversal from 5.6 m/s.
  Needs 23 m/s² acceleration. Impossible (fix 1). The ball 12.2 to 12.35 s: 1.52 m (10.2 m/s). The
  meeting point is on the pass line (0.03 m off). The text says "1.6 m past the spot": it is
  1.52 m past the aim point and 1.9 m from the real penalty spot (34, 94). This is moot after fix 1.
- Fix 1 numbers: their 6 at 10.9 s (29.5, 74.4), moving up at 4 m/s; to (22.83, 86.83) is 14.1 m
  in 2.6 s, 5.42 m/s average, peak about 6.5. Ball 15 m past the aim point in 1.3 s (11.5 m/s
  average, within 10 to 14). On that stretch the nearest players are their 5 8.5 m, their 1 11.0 m
  and our 9 7.4 m: nobody can touch it first. Clearance 23.8 m to (0, 80). Rule W9 passes.

## Football
- A midfielder who passes, takes two steps, stops, watches the long ball, then wanders up to
  stand next to his 6: yes, that is the real kid mistake, and exactly the one coaches shout about.
- The 7 plays the cut-back to the spot as trained, and their 5 is still with our 9 at the near
  post when it is struck. Acceptable as the "pass is right, run missing" picture.
- The clearance: see fix 1. An unmet cut-back runs through; the opponent who gets it is the
  one arriving from behind, here their 6. That also makes the point stronger, because their
  ball-watching 6 is free only because nobody ran past him.

## Known errors
- Known error 1: no presser in this play; nothing to check. Known error 2: there is no shot and
  nobody passes back, so it cannot happen. The Never note (line 236-238) correctly keeps every
  other path unchanged.

## Decisions (B2B-W)
- Keep B2B's first steps and brake after 2.3 s: right. The rewind is seamless and the stop is
  the mistake.
- Our 8 jogs only to my 36, beside our 6: right. Two midfielders where one is enough.
- Their 5 clears, not their keeper: wrong. Neither can reach it. Their 6 clears (fix 1).
- Our 9 stays at the near post: right. Otherwise it shows a different mistake.
- The ball rolls past the spot before the clear: right idea, replaced by fix 1's wording.
- The clearance is not a pass, so no 10-14 m/s limit: right.

## Kid words
The new line "უკან ჩაწოდებას არავინ დახვდა." is natural and clear. No change.
