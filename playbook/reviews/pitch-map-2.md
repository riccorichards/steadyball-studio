PASS

Review 2 of `playbook/pitch-map.md`. Playbook reviewer, 9 December 2026. I re-read the whole page,
not only the four points from review 1. `Status: approved` is set.

## Review 1 points
1. Defending the lanes (lines 86-88, Decision 9): now "close the centre, let them have the wing",
   en and ka. Correct.
2. Colours (lines 61, 89, 104, 150, 192, table 194-208, Decision 8): golden zone gold, pocket
   cyan, lanes white, thirds lavender, Zone 14 orange, gap pink. Six families have six colours,
   and red is kept for "wrong" and "closed". Done as settled.
3. Pocket vs the app's drawing (lines 133-136, Decision 5): it now says "like" and states that
   the 4 × 4 m rule wins. Correct.
4. Half-space kid line (line 99): "between their lines" is gone. Correct.

## Geometry (unchanged since review 1, re-checked against the page; mx = x × 0.68, my = y × 1.05)
- Markings: box sides mx 13.84 / 54.16, six-yard sides 24.84 / 43.16; box line my 88.5, spot 94,
  six-yard line 99.5.
- Thirds: my 35 / 70 → y 33.33 / 66.67 = `thirds.*`.
- Lanes: 13.84 / 11 / 18.32 / 11 / 13.84 m; x 20.35 / 36.53 / 63.47 / 79.65 = `CHANNEL_X`.
  `channels.*` is off by 0.24 m at the box lines and 0.36 m at the six-yard lines.
- Zone 14: mx 22.67-45.33, my 70-87.5 → x 33.33-66.67, y 66.67-83.33 = `zones.14`. It ends
  1.0 m short of the box line, and 63% of the D lies inside it.
- Pocket example: x 40-60, y 58.95-73.05, 13.6 × 14.8 m; our 10 is 10.81 m from all four players.
- Gap example: 12.24 m centre to centre, which `gap_width` measures the same way. Strip x
  23.47-38.53, y 69.24-78.76. The runner at (31, 74) is halfway, in the left half-space.
- Golden zone: x 36.53-63.47, y 89.52-94.76, 18.32 × 5.5 m.
- Rule forms: `in_zone` / `count_in_zone` (landmark or `RectSchema`) and `gap_width {a, b, m}`
  exist.

## Known errors
- 1 and 2 cannot occur: the page allows no pass, run, shot or goal (Never, lines 235-237).

## Decisions
1. Equal 35 m thirds: right, the simplest version and the app's.
2. Lanes from the box and six-yard side lines: right, the common split, visible on any pitch.
3. Left and right always ours, attacking up: right.
4. Zone 14 as the grid cell: right; the name comes from the grid.
5. Pocket rectangle, at least 4 × 4 m: right, and the note on the app's 2 m drawing is honest.
6. Gap = `channelBetween` strip: right; the reel and the app draw the same shape.
7. Golden zone without the six-yard box: right, it follows the taxonomy.
8. Colours: right as settled in review 1.
9. Close the centre, let them have the wing: right, a principle and not a strategy.
10. Georgian zone words: acceptable; the Language reviewer confirms them.

Follow-up for the PM (not a page problem): raise with the Engineer that the app's pocket drawing
should become cyan and close below 4 × 4 m.
