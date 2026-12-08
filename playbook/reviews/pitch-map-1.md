REJECT

Review 1 of `playbook/pitch-map.md` (Status: draft). Playbook reviewer, 9 December 2026.

The map itself is right. Every rectangle, conversion and example below checks out to 0.01, and
each zone is the simplest common version a youth coach teaches. Two things are wrong football or
wrong for kids and must change: the defending-lanes line and the golden zone's colour. One small
fix concerns the pocket's link to the app. Nothing else needs to change.

## Problems

### 1. Defending the lanes says the opposite of what coaches teach (lines 86-88, Decision 9 line 287)
- **Rule:** correct football (check 1).
- **What is wrong:** "the wing is the last lane we give away, because it is the furthest from our
  goal's middle". "Last we give away" means we hold the wing the longest. Coaches teach the
  reverse: protect the centre and let them have the wing (show them outside), because the wing is
  furthest from our goal. The reason the page gives is right, but the sentence it supports says
  the opposite. The Georgian line "ფლანგს ბოლოს ვთმობთ" and Decision 9 ("give the wing last") have
  the same error. Reel 4 would teach kids to defend the wing before the half-spaces.
- **Change:** line 86-88 to: "**Defending (reel 4):** the same five lanes. We close the centre
  first, then the half-spaces. The wing is the lane we let them have, because it is the furthest
  from our goal. / ka: დაცვისას ჯერ ცენტრს ვკეტავთ, ფლანგს კი მეტოქეს ვუთმობთ." Decision 9 to:
  "**Defending the lanes: close the centre, let them have the wing.**" (keep its reason).

### 2. The golden zone is red, and red means "wrong / closed" (lines 149, 189, 197, 199, Decision 8)
- **Rule:** colours a kid cannot mistake (check 7, PM brief).
- **What is wrong:** in the app's visual language (`packages/visuals/src/palette.ts`: "red =
  danger, wrong, closed") red tells a child "don't go there", and the golden zone is where we
  *want* him to go. A zone called "golden" that is drawn red, while the pocket next to it in the
  series is drawn gold, is exactly the mix-up a 10-year-old makes: he hears "golden" and looks for
  the gold zone, which is the pocket.
- **Settled (replaces Decision 8):** six families, six colours, each colour's app meaning kept:

  | family | colour | why |
  | --- | --- | --- |
  | golden zone | gold #FFC81E | the name is the colour |
  | the pocket | cyan #45D6FF | the app's "free, go here" colour (its FREE circle is cyan); an open pocket is free space |
  | 5 lanes and the half-space | white #FFFFFF | neutral map structure |
  | thirds | lavender #B8AEE8 (`INK.muted`) | neutral, drawn faint; still stronger towards their goal |
  | Zone 14 | orange #FF9A3C | unchanged |
  | the gap | pink #FF7AC6 | unchanged |

  Red is not a zone colour in the series; it stays for "wrong" and "closed" (for example a closed
  pocket or a quiz's wrong answer). Zone 14 (orange) and the golden zone (gold) can be in one
  frame (trailer, quiz), so their labels are always shown with them.
- **Change:** update the Colour role lines (61-62, 89-91, 104, 149, 189), the Colour roles table
  (192-199) and Decision 8 to this table. In line 149 drop "as the app already paints it" and
  write "the series' pocket colour; the app's gold pocket drawing should follow (PM to raise
  with the Engineer)".

### 3. The pocket is not "the same as" the app's `pocket(front, back)` drawing (lines 133-135)
- **Rule:** every size on this page is final for reels and the app (line 21), so the page must
  not claim a match that isn't true.
- **What is wrong:** `packages/visuals/src/zones.ts` `pocket()` draws a pocket when it is only
  2 m deep (`y1 - y0 < 2` returns null), and when it is under 4 m wide it widens to the front
  players' span instead of closing. The page says a pocket under 4 × 4 m is closed. The example
  (13.6 × 14.8 m) is the same in both, but a 3 m deep pocket would be open in the app and closed
  on this page.
- **Change:** line 133 to: "**Like** the app's reel drawing `pocket(front, back)` in
  `packages/visuals/src/zones.ts` with M1 and M2 as the front line, except the app still draws it
  from 2 m deep; this page's 4 × 4 m rule wins (PM to raise with the Engineer)."

### 4. (small, fix together with 1-3) The half-space kid line brings in a second idea (line 99-100)
- **Rule:** one idea per zone; the pocket has its own reel.
- **What is wrong:** "get the ball here, between their lines" is the pocket's idea, not the
  half-space's. The half-space's idea (line 101-103) is the angle: goal and wing both in view.
- **Change:** "Get the ball here and all the doors are open: pass, dribble or shoot." / ka:
  "ნახევარსივრცეში ბურთის მიღებისას ყველა გზა ღიაა: მიაწოდე, გაიტანე ან დაარტყი." (Georgian
  unchanged, it already has no "between their lines").

## Geometry (measured: mx = x × 0.68, my = y × 1.05; script in the reviewer's scratchpad)
- Markings: box sides mx 13.84 / 54.16, six-yard sides 24.84 / 43.16 (from 40.32 and 18.32 m
  centred on 34). Box line my 88.5, spot 94, six-yard line 99.5. All correct.
- Thirds: 35 / 70 m → y 33.33 / 66.67 = `thirds.*` exactly. Centre circle my 43.35-61.65 is
  inside the middle third; their box line is 18.5 m inside the finishing third. Correct.
- Lanes: widths 13.84 / 11.00 / 18.32 / 11.00 / 13.84 = 68. Normalized edges 20.35 / 36.53 /
  63.47 / 79.65 = `CHANNEL_X` in `zones.ts`. `channels.*` (20/36/64/80) is off by 0.24 m at the
  box lines and 0.36 m at the six-yard lines: the page's "at most 0.36 m" is right.
- Zone 14: 3 × 6 grid, columns 22.67 m, rows 17.5 m; row 5 middle = mx 22.67-45.33, my 70-87.5
  → x 33.33-66.67, y 66.67-83.33 = `zones.14`. Front edge 1.0 m short of the box line; 2.17 m
  wider than the centre lane each side. D tip at my 84.85; 63% of the D's area lies inside Zone 14
  ("most of the D" is right).
- Pocket example: 6 (40, 58), 8 (60, 58), CBs (40, 74), (60, 74), conversions correct. Lines
  16.8 m apart (a loose but realistic mid block for teaching). Pocket mx 27.2-40.8, my 61.9-76.7
  → x 40-60, y 58.95-73.05, 13.6 × 14.8 m. Our 10 at (34, 69.3) is 10.81 m from all four.
  Correct.
- Gap example: CB (27.2, 77.7) → (40, 74), FB (14.96, 77.7) → (22, 74), 12.24 m centre to
  centre; `gap_width` in `evaluate.ts` measures centre to centre, so the page is right.
  `channelBetween` strip mx 15.96-26.2, my 72.7-82.7 → x 23.47-38.53, y 69.24-78.76. Runner
  (21.08, 77.7) → (31, 74), exactly halfway, in the left half-space (13.84-24.84). Their
  right-back on our left is correct (they face my 0, so their right is low mx). Back four span
  38.1 m, CBs 13.6 m apart: realistic.
- Golden zone: mx 24.84-43.16, my 94-99.5 → x 36.53-63.47, y 89.52-94.76, 18.32 × 5.5 m.
  Correct.
- Rule forms: `in_zone`, `count_in_zone` take a landmark or `{x0, x1, y0, y1}` (`RectSchema`);
  `gap_width {a, b, m}` exists. The rectangles are in the right form.

## Known errors
- 1 (straight pressing run) and 2 (back pass to a teammate further from goal who scores): cannot
  occur; the page allows no pass, run, shot or goal (Never, line 229-231). Ruled out.

## Decisions
1. Equal thirds, 35 m: right, the simplest version and the app's.
2. Lane edges from the box and six-yard side lines: right, the common five-lane split and
   findable on any pitch.
3. Left and right always ours, attacking up: right.
4. Zone 14 as the grid cell: right; the name only makes sense from the grid.
5. Pocket rectangle, 1 m in, at least 4 × 4 m: right football; fix the "same as the app" claim
   (problem 3).
6. Gap = `channelBetween` strip: right.
7. Golden zone excludes the six-yard box: right, it follows the taxonomy and the six-yard box is
   the keeper's.
8. Colours: wrong, settled in problem 2 (golden zone gold, pocket cyan, lanes white, thirds
   lavender).
9. Defending the lanes: wrong as worded, settled in problem 1 (close the centre, let them have
   the wing).
10. Georgian zone words: fine for now (ზოლი, ღიობი, აგების / შუა / დასრულების მესამედი); the
    Language reviewer confirms.
