PASS

Review 9 of `playbook/pitch-map.md`: the four fixes from review 8 to the lanes movements (a) and
(b) in zone 2. Playbook reviewer, 10 December 2026. I recomputed every number with the same script
as in review 8.

## The four fixes
1. **(a) wingers' speed:** the page now says "run inside ... about 5 m/s", 19.24 m in 3.85 s
   ("about 3.8 s"), and the count is taken at about 3.8 s. That is realistic for a 9-13-year-old,
   and the text agrees with the numbers. The interception is unchanged:
   - their 6 is 2.11 m from the pass line, so `lane_open` 2.5 m fails as intended;
   - he steps 2.16 m to (40.6, 61.5), which is 0.02 m off the line and 7.52 m from our 8;
   - the ball takes 0.58 s to get there, so he moves at 3.7 m/s.
2. **(b) timing and pass speed:** the pass and their 3's start are now both at about 0.5 s, with
   the ball at 12 m/s.
   - The pass is 27.73 m and takes 2.31 s, so it arrives at 2.81 s ("about 2.8 s").
   - Our 7 is in place at 1.35 s, before the ball. At the strike he is at (61.86, 64.74), and the
     page's (61.9, 64.7) is right.
   - The lane at the strike is 7.84 m from their 6 and 14.44 m from their 3. Over his whole run,
     their 3 stays at least 7.54 m from the pass line, and he comes no closer than 8.18 m to the
     ball in flight. The page's 7.9, 7.5 and 8.2 are right.
   - Their 3 arrives at (58, 71) at 2.74 s and is 8.60 m from our 7 when he receives, so
     `min_distance` 8 m passes. His 4 m/s run starting as the ball is struck is what coaches
     teach.
3. **Teams:** the rules now use `home`, `away` and `{team: away}`, which match `TeamSchema`. The
   counts at the strike are the same as before: centre home 3, centre away 3, both wings home 0.
   `gap_width` 4-3 is 19.65 m, which passes 18 m.
4. **Camera:** the new line says behind our goal, about 45° up, 95-100 m from (34, 65), never lower
   than about 40°. I projected each pose with `packages/cinema/src/maths.ts`:

   | pose | gaps our 8 / their 6 / our 7 in (a) | figure | our 7 x in (b) | our 11 x |
   | --- | --- | --- | --- | --- |
   | 40°, 95 m | 66 / 43 px | 27 px | 882 | 193 |
   | 40°, 100 m | 62 / 41 px | 25 px | 864 | 209 |
   | 45°, 95 m | 72 / 48 px | 24 px | 882 | 193 |
   | 45°, 100 m | 68 / 45 px | 23 px | 864 | 209 |

   At every allowed pose the three players in (a) stay apart, because each gap is bigger than a
   figure. Both wingers stay inside the social safe area (x 60-960 on TikTok). All players sit at
   screen y 953-1143, well clear of the top and bottom covers.

## Anything else the fixes touched
- Nothing else changed. The start positions, normalized values, lanes and the other rules are
  exactly as checked in review 8. Known errors 1 and 2 still cannot occur.
- Decision 15 still holds (one line): nine players are the fewest that show a crowded centre and a
  full-back pulled out, and nobody runs into the gap, which keeps it to one idea.

## Status
The lanes movements are approved. I replaced the "Waiting for review" line on the page, and I
removed the two other "waiting for review" marks: on the Movements heading and in Decision 15.
