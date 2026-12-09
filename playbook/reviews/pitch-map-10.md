REJECT

Scope: lanes defending movements (c) and (d), pitch-map.md lines 215-300, Decision 16. Script: scratchpad c.py and d.py. Page left as it is (line 4 stays "Waiting for review"). Four small fixes below; after them it is a PASS, no further round needed.

## Numbers (m; kid speed text 4-5 m/s)
Start: lanes: their 11 right wing, their 10 centre, their 8 right wing, our 2 and our 8 right half-space, 4/5/6 centre, 3 left half-space. 11 to 10 line 24.7 m. Our 8 3.88 m from that line (open). Back-four gaps 3-5 11.18, 5-4 11.0, 4-2 9.22.
- (c) runs: 8 7.07 m, 2 11.18 m, 4 14.32 m: 1.4 / 2.2 / 2.9 s at 5 m/s, all done by the 3.0 s strike. OK. 6 and 5 steps 1.3 and 1.4 m. OK.
- (c) at strike: 8, 2, 4 in the right wing (mx 57, 60, 55); right half-space empty (4 is 0.84 m inside the wing line); centre lane has only 6 and 5; 3 stays in the left half-space. 2 is 4.47 m from their 11, goal-side. All rule counts pass (wing 3, half-space 0, centre 2).
- (c) pass: 24.7 m at 12 m/s = 2.06 s, receipt about 5.1 s. Line clearance 8 3.15, 2 3.40, 4 6.06, 6 7.65, 5 8.06 m: open (>2.5). Their 10 free: 7.65 m from 6, 8.06 m from 5, 10.5 m in front of the box line (27 - 16.5). `min_distance` 7 m passes. Back four after: 4 to 2 6.4 m, 5 to 4 24.1 m, 3 to 5 12.0 m: the picture of the broken line is true.
- (d) runs: 4, 5, 3, 6 each 6.08 m (1.5 s at 4 m/s); 8 4.12 m (1.0 s, text says 1.2: fine); 2 8.54 m (2.1 s at 4.0). OK, all at or under 4.3 m/s.
- (d) back-four gaps 3-5 11.18, 5-4 11.0, 4-2 11.7 (all under 12). Their 10 4.47 m from 5, 7.28 m from 6: matches text. Our 2 7.21 m from their 11, never nearer than 6: OK. 2 bearing to ball 33.7 (text "about 30"): OK.
- (d) 11 to 10 line: our 8 1.94 m (fails 2.5: shut), 2 4.85, 5 4.47, 6 6.31, 4 6.06. Only 8 shuts it: fine.
- (d) back-pass 11 to 8: 12.53 m at 10 m/s = 1.25 s. OK. Nearest home to the line: our 8 7.02 m, our 2 7.21 m. Our 8 is 11.18 m, our 2 17.1 m from their 8.
- Facings: their 8 facing 150 = bearing to the ball (151); their 11 facing 220 = bearing to our goal centre (220.3); their 10 facing 130 between ball (76) and goal (180). OK.
- Football: shift as a line with the near full-back containing, the far full-back tucking in, the wing given away: what a youth coach teaches. Wrong way (three chase, centre open, 24 m hole between 5 and 4) is true to life. Decision 16: right.

## Problems
1. **Wrong number in the text, line 272-273 (back-pass).** "Our 2 is 17 m from that line" is false: 17.1 m is his distance to their 8. His distance to the line is 7.2 m, our 8's 7.0 m. Replace the sentence with: "Our 8 is 7.0 m and our 2 7.2 m from that line, and 11.2 m and 17.1 m from their 8, so the back-pass is simply free, not a trap."
2. **Players stand on a lane edge, lines 260-263, 284-286.** In (d) our 8 ends at mx 54.0, 0.16 m inside the half-space edge 54.16 (normalized 79.41 vs 79.65), and our 3 ends at mx 25.0, 0.16 m inside the centre edge 24.84 (36.76 vs 36.53). The rules pass on paper, but on screen each player disc sits on the line, so a viewer cannot tell which lane he is in, and a rounding of 0.2 m breaks the rule. Change:
   - our 3 from (19, 24) to **(26, 25)**, normalized **(38.24, 23.81)**: 7.07 m, about 1.8 s at 4 m/s. His gap to our 5 becomes 10.2 m.
   - our 8 from (50, 34) to **(53, 33)**, normalized **(77.94, 31.43)**: 3.2 m, about 0.8 s. Line 11 to 10 clearance becomes 2.18 m (still under 2.5, shut); back-pass line clearance 7.9 m; 11.4 m from their 8; 11.7 m from our 4.
   - line 262-263 and 284-286 text to match; line 271 "1.9 m" becomes "2.2 m"; line 268 "(our 3 to 5 11.2 m" becomes "(our 3 to 5 10.2 m". Both are at least 1.1 m inside their lane.
3. **Camera, lines 222-224: the frame does not hold the picture.** The action spans mx 19 (our 3) to 62 (ball), 43 m, plus 6 m each side for the safe area: the frame must be 55 m wide at the ball's depth (about 89 m on the camera axis at 87 m out). That needs a horizontal half-angle of about 17 degrees, i.e. a vertical field of view of about 57 degrees on 9:16. A normal 40-50 degree lens at 85-90 m shows only 36-46 m: the ball at mx 62 (22 m off centre) is at or past the edge. Replace lines 222-224 with: "Camera for both: behind our goal and high, about 45 degrees up (not lower than 40), about 100 m from (40, 30), centred on mx 40.5, field of view chosen so the 9:16 frame is at least 55 m wide at the ball (mx 13 to 68 all inside the safe area, vertical field of view about 51 degrees), so our 3 on the far side, the whole back line moving across and the ball on the right wing all read. The Engineer checks this width in the render." (At 100 m the 55 m width needs a 51-degree vertical field of view; at 105 m, 49 degrees.)
4. **Rule that cannot pass, line 289-290.** `lane_open` "fails" cannot be an example-solution rule: no rule is a negation, so the solution would be marked wrong. And the open point "no rule type measures the line's spacing" is answerable. Replace lines 289-290 with:
   - "(d) The pass inside is shut: `in_shadow` presser our 8, target their 10, lengthM 20, halfAngle 30 (the ball is with their 11; our 8 is 16.2 m behind it on the far side, 21.8 degrees off the ball-to-8 line, which is why halfAngle must be 30 not the default 20). `lane_open` their 11 to their 10, 2.5 m, is only for the start and for (c), where it must pass."
   - "(d) The line holds its shape: `max_distance` our 3 to our 5, 12 m; our 5 to our 4, 12 m; our 4 to our 2, 12 m (measured 10.2, 11.0, 11.7)."
   - and in (c) add "The line is broken: `gap_width` our 5 and our 4, m 20 (measured 24.1)."
   Note for the PM: if the checker's `in_shadow` meaning of the ball is not their 11, drop the shadow rule and keep only the by-hand check on the start picture; `max_distance` and `gap_width` are real types in `packages/schema/src/rules.ts` with valid parameters. The page's "at the strike", "all through" and "at receipt" are reel timing notes, not rule parameters, same as reel 3; add "at the strike" to the (c) half-space and centre rules (lines 278-281) for the same reason.

## Kid mistake (lines 295-296, and add to the Kid mistakes list at line 558)
Tag: **`wrong_concept`** (he believes defending means everyone goes to the ball, not that he misplaces a zone). Replace lines 295-296 with: "**Kid mistake (shown in (c)):** everyone runs to the ball on the wing and leaves the centre open (`wrong_concept`)." and add under line 557: "- Thinks defending means everybody runs to the ball, so the centre is left open (`wrong_concept`)."

## Rules against `rules.ts`
All types used are real: `count_in_zone` (zone, team home/away, min/max), `lane_open`, `min_distance` (who player, from `{team}`), and the new `in_shadow`, `max_distance`, `gap_width`. Team names home/away are correct. Zones are the `{x0,x1,y0,y1}` form.

## Kid words
Fine in English and Georgian; no change.

## Decision 16
Right: shut the centre and give the wing; the back-pass as the end; full-back drops goal-side and does not press; their 10 the same player in both movements. Agreed. One wording nit, no change required: 2 "drops" is really "steps across and out"; the numbers show 3 m forward and 8 m across.
