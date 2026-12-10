REJECT

Review of the new half-space movements W, C, H (`playbook/pitch-map.md` lines 330-406, Decision 17).
Numbers recomputed with scripts in the scratchpad (`c.py`, `h.py`). Metres, mx across, my along.

## What passes
- Lanes: every start spot and every end spot is at least 1 m inside its lane. 8, 9, 6, 8, 5, 4 centre (30 and 39, 36, 34.5, 38 all inside 25.84-42.16); 10 half-space 48 and 49 (44.16-53.16); 7 wing 64 (55.16-67); their 2 at 10 (1-12.84); their 3 at 58 and 56.5 (55.16 min, 1.34 m inside); their 4 at 41, their 8 at 46 inside; W cross target (40,90) and the 9's end (38,89) centre.
- Normalized values and rectangles: all match (x0 81.1 = 55.16/0.68, x1 98.5, y 52.38-71.43; 36.53-63.47 / 57.14-76.19; 64.94-78.18 / 60.95-100; box 20.35-79.65 / 84.29-100).
- Rule types `in_zone`, `min_distance`, `count_in_zone`, `lane_open`, `in_shadow`, `gap_width` all exist in `rules.ts` with the parameters used.
- W numbers: 8 to 7 pass 30.46 m, arrives 2.84 s; 7 steps 4 m in 1.0 s; 3 steps 4.47 m, there 3.12 s, 6.4 m from the 7; cross 32.56 m, lands 6.02 s; 9 runs 16.12 m, there 6.02 s; 4 runs 12.04 m at 5 m/s, there 5.70 s, 2.24 m from the 9, wins by 0.3 s. Speeds all within 5 and 12 m/s. C: count_in_zone gives away 4 (6, 8, 5, 4), home 1 (9). gap_width 4-3 = 19.03 m.
- Football: W fails because it is too far (37 m cross, the centre-back gets there first). C fails because it is crowded (four in the lane, pass dies at 10.5 m). Both reasons are right and both are visible.

## Problems

### 1. C: the shadow numbers are wrong (rule line 381-382) and the rule is on the edge
The page says their 6 and 8 are 6.7 / 6.8 m from the 9 at "8.1 and 10.8 degrees". Recomputed, the angle between the line ball-to-presser and presser-to-9 is **21.1 degrees (6)** and **27.9 degrees (8)**. Both are over 20. The engine cone is a 2 m-base trapezoid, and by that test the 6 passes (lateral 2.40 vs 3.26 allowed) but the 8 passes by **0.007 m** (3.181 vs 3.188). That is not a safe rule. Also `in_shadow` takes one `presser` and one `target`, so "behind their 6 and their 8" must be two rules.
Fix: put the two players 1.0 m either side of the 9's line (the pair 2 m apart). Then each is 6.6 m from the 9 at 14.2 degrees, well inside.
- Lines 341-342, replace with: `- Their 6, centre lane, (35, 66.5), normalized (51.47, 63.33). Their 8, centre lane, (37, 66.5), normalized (54.41, 63.33): a pair 2 m apart in front of our 9, 6.6 m from him each.`
- Line 371-372, replace "Their 6 stands 1.5 m, their 8 2.0 m from the line" with "Their 6 and their 8 each stand 1.0 m from the line".
- Line 374-375, replace "steps across 1.5 m to (36, 66.5), normalized (52.94, 63.33), 4 m/s, there at 0.7 s" with "steps across 1.0 m to (36, 66.5), normalized (52.94, 63.33), 4 m/s, there at 0.55 s".
- Lines 381-382, replace the `in_shadow` clause with: "two `in_shadow` rules, our 9 as target, presser their 6 and presser their 8, seen from our 8 (each 6.6 m behind, 14.2 degrees: inside 15 m and 20 degrees)".
- Line 372-373, replace "Our 9 stands in the cover shadow of both" keeps as is.
- Line 346 and the rest are unchanged (the gap, 4 and 3 do not move).
- Side effects checked: 9 is 6.6 m from 6 and 8 (needs 5.8 or more, ok); W pass line 8-to-7 is now at least 9.3 m from every defender (was written 8.9, still true, update below); H pass line is 6.1 m from the 8 (see problem 3). Camera C (mx 23 to 49) still holds 5, 6, 8, 4.
- Line 350, replace "at least 8.9 m" with "at least 9.3 m".
- Decision 17 line 736-737: "a wall of four" stays true.

### 2. H is too easy (lines 386-406)
A 20 m carry at 5 m/s with the ball, nearest defender 7.6 m (4: 7.6 m at 4.4 s; 3: 7.9 m; 8: 8.0 m) is not believable. 5 m/s with the ball is sprint speed, a 10-year-old carries at about 4 to 4.5 m/s, and a real 4 or 3 would step. Make it a short receive-in-the-gap and carry, with defenders closing but a stride late.

### 3. H: the page's "6.0 m or more" from the lane is false (line 388-389)
With their 8 at (38,66.5) the 8-to-10 line passes it at **5.3 m**, not 6.0.

Replace the whole H block lines 386-406 with the following (numbers recomputed: pass 23.3 m, lane at least 4.5 m from every defender, arrives 2.42 s; 10 steps 8.0 m by 2.30 s at 4 m/s; carry 14.0 m at 4.5 m/s, box line at 5.2 s, done 5.54 s; nearest defender 5.4 m (3, at 4.2 s) and 5.5 m (4, at 4.0 s); end distances 7.8 (3), 9.2 (4), 11.7 (8)):

```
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
```
Camera line for H (mx 31 to 61 at my 76, aimed at (46, 78)) already holds the new receive spot and everything to the box (4 at 43, 3 at 54, 10 at 48-49); leave it.

Why this is still clearly better than W and C: H gets him into the box with the ball in about 5.5 s with no defender within 5 m; W loses it at 6 s, C dies at 1.25 s.

Decision 17 update: replace "In H their 3, 4 and 8 all drop or track but none takes our 10" with "In H their 3, 4 and 8 all drop or track and close to about 5.5 m, but each is a stride late". Replace "run 5 m/s or less" mention stays true.

### 4. Kid mistakes tags (lines 626-645)
C already has a tag: "Passes into the crowded centre when a winger is free wide" (`pass_lane_blocked`), so the Decision 17 sentence "No app mistake tag fits W or C" is wrong for C. Replace it with "C uses the existing tag `pass_lane_blocked` (passes into the crowded centre). No app tag fits W". Optional new line after 636 for W, valid tag: `- Thinks the best way in is a long cross from far out wide, and the defender wins the header (`wrong_concept`).`

## 9:16 camera lines
- W (centred mx 48, 46 m wide at my 70): holds 8 (36), 7 (64), cross target (40), header (52). Reads.
- C (mx 23 to 49): holds 8, the wall of four (30 to 39) and the stopped ball. Reads.
- H: reads after the fix (see above). Start of the shot has the 8 at mx 36 near the left edge (about 22-24 m wide at my 56); keep the 8 inside the safe area when staging.

## Decisions (17)
- Ten players, one start for three routes: good, a coach would do exactly this (the same picture, three choices).
- Cross at my 68 and the 4 wins it: good, "too far" is the right lesson.
- H "nobody takes him": keep the idea, but the 20 m carry at 5 m/s is replaced by the short carry above.
