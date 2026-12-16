# Channels

Status: approved
Concept: channels (taxonomy 1.3.1, "The Channels (CB-FB inter-defensive gaps)"; the same space as
`playbook/pitch-map.md` zone 6, "the gap")
Playbook: core (no system or strategy)
Use: cinematic reel only, Pitch Map series, reel "Why are channels so dangerous?". No lesson levels
(no -d1 to -d4): one Introduction-style section and two measured movements: CH (the right way) and
CH-W (the wrong way, for contrast).

## The principle
The channel is the space between their centre-back and the full-back next to him. A runner there
sits between two defenders' jobs, so each one hopes the other takes him. If he runs in behind the
full-back's back, the full-back cannot watch the ball and the runner at the same time. When the
ball goes into the channel, the centre-back has to leave the middle to cover it, and the middle
opens for a team-mate arriving late. It is a space between two players, not a team system: it
exists against any back line, in any zone.

## The channel (the word on screen)
Ricco, 14 Dec 2026: in this reel the space is called "channel". It is exactly zone 6's gap
(`playbook/pitch-map.md`), nothing wider and nothing else.
- **Edges (worked out at one moment):** draw the line from their centre-back (CB) to the full-back
  (FB) next to him in the same line. Start it 1 m from the CB and end it 1 m before the FB. Widen
  that piece of line 5 m to each side. This is the app's `channelBetween(<CB id>, <FB id>)`.
- **Width:** the distance between the two, centre to centre (`gap_width`).
- **In this page:** their 5 (CB) at (27.2, 77.7) and their 2 (FB, their right-back, on our left) at
  (14.96, 77.7), zone 6's example. Normalized: their 5 (40, 74), their 2 (22, 74).
  - Channel: mx 15.96-26.2, my 72.7-82.7; normalized {x0 23.47, x1 38.53, y0 69.24, y1 78.76}.
    Width 12.24 m. It lies mostly in the left half-space.
  - The reel draws it from their 5 and 2 at the pass (2.5 s; they have not moved yet) and keeps
    that drawing while the play goes on. It is never redrawn by eye.
- **Not the channel:** the space between the two centre-backs. That is the middle, where the
  wrong way (CH-W) happens.

## Pitch, coordinates and speeds
- As `playbook/pitch-map.md`: `mx` 0-68 across from our left touchline, `my` 0-105 from our goal
  line, our team attacks up (towards `my` 105). Spots are `(mx, my)` in metres, then normalized
  `(x, y)` with x = mx / 0.68, y = my / 1.05. Left and right are our team's.
- Their back line stands at my 77.7. Their goalkeeper is the last defender, so the offside line at
  the pass is my 77.7 (level counts as onside, 0.5 m grace).
- Runs: at most 7.8 m/s (7.0 with the ball), accelerations at most 3.5 m/s², braking at most 6 m/s². Passes: 12.5-15 m/s
  off the foot, slowing about 1 m/s every second along the grass. Shot about 22 m/s.
- No time-lapse: everything runs at real speed. Slow motion is allowed; speeding players up is not.
- Their players face our goal (facing 180) unless the text says otherwise. Facing: 0 up the pitch,
  90 right, -90 left.

## Introduction: our 9 attacks the channel
- **Phase:** our 10 has the ball in midfield, in front of their back line. Our 9 stands in the
  channel between their 5 and their 2. He curves his run in behind their 2's back, our 10 plays the
  ball through the channel, their 5 has to go wide to cover, our 9 cuts the ball back and our 8,
  arriving late through the middle, scores.
- **Players (7):** ours 9, 10, 8; theirs 2, 5, 4 and their goalkeeper 1.
  - Our 9: the idea, the runner in the channel.
  - Our 10: the passer.
  - Our 8: the late arrival who uses the space their 5 left.
  - Their 2 and 5: the two defenders the channel lies between.
  - Their 4: the other centre-back, so the viewer sees a real middle that opens.
  - Their 1: there is a shot, so there is a keeper.
- **Trigger:** their 5 and their 2 stand level with a channel of 12 m between them, and our 10 has
  the ball facing forward with time. Our 9 goes when the 10 lifts his head.
- **Version chosen: the cut-back, not the shot.** Football-true: after the run our 9 is near the
  byline at a tight angle (he sees 10 degrees of goal, their 5 is goal-side of him and their keeper
  is at the near post). Our 8 at the penalty-spot area is nearer the goal and sees 31 degrees.
- **Jobs by number (short form; spots and times are in CH below):**
  - Our 9: starts in the channel, halfway between their 5 and 2. Curved run: first out towards
    their 2, crossing their line close to him, then bending straight up behind his back. The curve
    keeps him onside while he moves and puts him on their 2's blind side. He meets the ball in
    stride, carries to the byline area and cuts it back along the grass.
  - Our 10: carries two steps, then plays a firm pass along the grass through the channel into
    the space behind their 2. Then he stays.
  - Our 8: sets off when our 9 goes, runs straight up through the middle, between where their 5
    and 4 stood. He is late because he starts 20 m deep, and eases only at the very end. He shoots first time to the far post.
  - Their 5: watches the ball and lets our 9 go (he thinks the runner is the full-back's). When the
    ball goes through, he turns and sprints back and out to get goal-side of our 9. He leaves the
    centre lane.
  - Their 2: watches the ball. Our 9 goes behind his back, where he cannot see him. He turns late
    and chases.
  - Their 4: drops straight back to his side of the goal, watching the ball on the left. He does
    not see that the middle is empty.
  - Their 1: moves to his near post as our 9 comes in, shuffles across on the cut-back, too late.
- **Measurable rules (summary):** our 9 `in_zone` the channel at the start and behind their 2 at
  3.4 s; `onside_at_pass`; `pass_clear` and `reaches_first` for the through ball; `breaks_line`;
  `gap_width` their 5 and 4 at the cut-back; `count_in_zone` (the middle is empty); `lane_open` for
  the cut-back; `min_distance` for our 8. Full list in CH.

## Movement CH, the right way (channels reel only)
One play, 8.0 s of real time to the shot (8.65 s to the goal). Seven players, nobody else.

- **Start (t = 0):**
  - Our 10 with the ball, (29, 57.6), normalized (42.65, 54.86), facing 0.
  - Our 9, (21, 74.5), normalized (30.88, 70.95): inside the channel, 3.2 m in front of their line,
    6.98 m from their 5 and 6.84 m from their 2 (halfway between their jobs). Facing the ball.
  - Our 8, (32, 58), normalized (47.06, 55.24), facing 0.
  - Their 2, (14.96, 77.7), normalized (22, 74), facing the ball (about 145).
  - Their 5, (27.2, 77.7), normalized (40, 74). Their 4, (40.8, 77.7), normalized (60, 74).
  - Their 1, (34, 95), normalized (50, 90.48), 10 m off his line.
- **1. The 10 sets up, 0 to 2.5 s.** Our 10 carries straight up from (29, 57.6) to (29, 60),
  normalized (42.65, 57.14), at 1.6 m/s (0.5 s to 2.0 s), plants and looks up. Nearest opponent at
  the pass: their 5, 17.8 m.
- **2. Our 9's curved run, 0.85 s to 4.86 s (spots on his curve; the reel draws a smooth curve
  through them):**
  - 0.85 s: sets off from (21, 74.5).
  - 2.0 s: (19.4, 75.7), normalized (28.53, 72.1), heading about -53 (out towards their 2), 3.5 m/s.
  - 2.5 s (the pass): (18.0, 77.1), normalized (26.47, 73.43), heading -45, 4.7 m/s. 0.6 m in
    front of their line: onside.
  - 2.64 s: crosses their line at (17.73, 77.7), normalized (26.07, 74): inside the channel, 2.77 m
    from their 2 and 9.47 m from their 5.
  - 3.0 s: (17.0, 79.3), normalized (25.0, 75.52), heading -24, 5.1 m/s. Closest to their 2:
    2.6 m, behind his inside shoulder.
  - 3.4 s: (16.54, 81.36), normalized (24.32, 77.49), heading -12: behind their 2's back, still in
    the channel strip.
  - about 3.52 s: (16.4, 82.0), normalized (24.12, 78.1). About 4.06 s: (16.3, 85.0), normalized
    (23.97, 80.95), heading 0, straight up.
  - 4.86 s: meets the ball in stride at R (16.3, 90), normalized (23.97, 85.71): 1.5 m inside
    their box, 2.5 m inside the box side line, 6.5 m/s.
  - Speeds: 0 to 4.7 m/s by the pass (a timed run, not flat out), then a smooth rise from 4.7 to
    6.5 m/s (segment averages after 3.4 s: 5.46, 5.56 and 6.25 m/s). Run 17.2 m.
- **3. The through ball, 2.5 s to 4.86 s.**
  - At 2.5 s our 10 passes along the grass from (29, 60) to R (16.3, 90): 32.6 m, 15 m/s off the
    foot, 12.6 m/s on arrival, 2.36 s. It crosses their line at (21.51, 77.7), normalized
    (31.63, 74), in the channel, at 3.84 s.
  - The line is 5.2 m from their 5, 6.0 m from their 2, 17.8 m from their 4 and 18 m from their 1
    (`pass_clear`). Their 5 could not reach it: the ball is nearest him at 3.68 s, and after his
    0.25 s hold he can cover only about 1.5 m of the 4 m or more he would need.
- **4. Their back line reacts, 2.75 s to 7.0 s.**
  - Their 5 holds until 2.75 s (0.25 s after the pass), then turns and runs back and out, straight,
    from (27.2, 77.7) to G (22.62, 101.08), normalized (33.26, 96.27): 23.8 m, accelerating at
    3.5 m/s², top 7.8 m/s, braking over the last 2.9 m. At G at 7.0 s, still running at about
    5 m/s: 3.5 m from our 9, on the line from our 9 to the near post (goal-side), in the left
    half-space. He has left the centre lane. He pulls up at (22.2, 103.15), normalized
    (32.65, 98.24), at about 7.85 s.
  - Their 2 holds, watching the ball, until 3.5 s. Then he turns (3.5 to 3.7 s), finds our 9 and
    chases, straight, towards (19.3, 97.9), normalized (28.38, 93.24), at up to 7.5 m/s. At 4.86 s
    he is 10.0 m behind our 9; at 7.0 s he is at (18.46, 94.01), normalized (27.15, 89.53), 5.6 m
    behind him and 5.2 m off the cut-back line. He brakes and stops at (19.3, 97.9) at about
    8.15 s, 1.6 m short of our 9: no contact.
  - Their 4 holds until 2.75 s, then drops straight back from (40.8, 77.7) to (39.5, 99),
    normalized (58.09, 94.29), 21.3 m at up to 7.0 m/s, braking at the end: at 7.0 s he is at
    (39.53, 98.56), normalized (58.13, 93.87), still slowing, and he stops at (39.5, 99) at about
    7.4 s. He faces the ball on the left (about -90).
  - Their 1 moves from (34, 95) to his near post, (31.0, 103.8), normalized (45.59, 98.86),
    2.8 s to 6.0 s, 2.9 m/s.
- **5. The carry, 4.86 s to 7.0 s.** Our 9 takes the ball forward with his first touch and carries
  on a slight diagonal inwards from R (16.3, 90) to K (19.5, 99.5), normalized (28.68, 94.76):
  10.0 m at 4.7 m/s average. K is inside the box, 5.5 m from the goal line, 5.3 m outside the
  six-yard box. Their 5 arrives goal-side and their 2 closes from behind: he must play now.
- **Our 8's run, 1.8 s to 8.03 s (one straight line from (32, 58) to M (30, 93)):**
  - Sets off at 1.8 s, when he sees our 9 go. Accelerates to 7.0 m/s by 4.13 s.
  - 5.79 s: crosses the line their back four stood on at (30.87, 77.7), between where their 5 and
    4 stood. Both are already 14 m further back.
  - 7.0 s (the cut-back): (30.39, 86.19), normalized (44.69, 82.09): 2.3 m outside the box. He is
    late, not early.
  - Eases to about 6.2 m/s and meets the ball at 8.03 s at M (30, 93), normalized (44.12, 88.57):
    in front of the penalty spot, 4 m to its left. Run 35.1 m, top 7.0 m/s.
- **6. Cut-back and shot, 7.0 s to 8.65 s.**
  - At 7.0 s our 9 cuts the ball back along the grass from K to M: 12.35 m, 12.5 m/s off the foot,
    11.5 m/s on arrival, 1.03 s. Nearest opponents to the line: their 5, 3.0 m; their 2, 5.2 m;
    their 1, 9.7 m (`lane_open`).
  - The 8 is the better option, not a step back (known error 2): he is 12.65 m from the centre of
    the goal and sees 31 degrees of goal; our 9 is 15.5 m from it and sees 10 degrees.
  - Their 1 shuffles from (31.0, 103.8) to (31.8, 103.6), normalized (46.76, 98.67), during the
    cut-back. Still moving when the ball arrives.
  - At 8.03 s our 8 shoots first time, low, side-foot, to (36.46, 105), normalized (53.62, 100),
    1.2 m inside the far post (our right): 13.6 m, about 22 m/s. The line is 3.4 m from their 1 and
    5.5 m from their 4. Their 1 dives and does not reach it. Goal at about 8.65 s.
  - After the cut-back our 9 stays at K; their 5 and their 2 pull up as above.
    Our 10 walks up to (29, 64) and stays. It ends at the goal. No celebration choreography.
- **Offside check:**
  - At the through ball (2.5 s): the line is my 77.7 (their 2, 5 and 4 all there, their 1 at my
    95). Our 9 is at my 77.1: onside by 0.6 m. Our 8 is at my 58.7.
  - At the cut-back (7.0 s): our 8 is at my 86.2, behind the ball (my 99.5): he cannot be offside.
- **The three reasons, each tied to a moment:**
  - **(a) Whose man? 0.85 s to 2.5 s (key frame 0.85 s).** Our 9 stands halfway between their 5
    and 2 (6.98 m and 6.84 m) and sets off. His spot is the edge of both jobs: their 5 guards the
    middle, their 2 his side. Each turns his head to him and back to the ball; neither steps with
    him. Neither moves until 2.75 s (their 5) and 3.5 s (their 2).
  - **(b) The blind side. 3.2 s to 3.5 s (key frame 3.4 s).** Their 2 faces the ball in
    flight, at (23.90, 72.06), normalized (35.15, 68.63) (bearing 122 from him). Our 9 is behind
    his back at (16.54, 81.36) (bearing 23): 99 degrees off his facing, outside a player's
    95-degree view. To find the runner he must take his eyes off the ball; he does, at 3.5 s, too
    late.
  - **(c) It pulls the line apart. 5.8 s to 7.0 s (key frame 7.0 s).** Covering the channel has
    dragged their 5 out of the centre lane, from mx 27.2 to mx 22.6. The distance between their two
    centre-backs grows from 13.6 m to 17.1 m, and the middle, mx 25-37 between my 84 and 97, holds
    none of their players. Our 8 runs into it.
- **Rules (each checked at the time named):**
  1. Our 9 `in_zone` the channel {x0 23.47, x1 38.53, y0 69.24, y1 78.76} at 0 s and at 3.4 s.
  2. Script check (a): at 0 s our 9's distances to their 5 and their 2 differ by 0.5 m or less, and
     both are 6 m or more; their 5 and 2 each move 0.3 m or less from 0 to 2.5 s.
  3. `onside_at_pass` our 9, passAfterM 4.0 (2.0 m + 1.98 m from (21, 74.5) to his 2.5 s spot;
     my 77.1 against the line at 77.7).
  4. Script check: our 9 crosses my 77.7 between mx 15.96 and 26.2 (at 17.73): through the
     channel, not around their 2 or inside their 5.
  5. `pass_clear` for the through ball, clearance 2.5 m; `reaches_first` our 9, margin 5 m (at
     4.86 s the nearest opponent to R is their 2, 10.0 m).
  6. `breaks_line` line [their 2, their 5, their 4], to our 9.
  7. Script check (b): at 3.4 s the angle at their 2 between the ball and our 9 is 95 degrees or
     more (98.9).
  8. `gap_width` their 5 and their 4, m 16, at 7.0 s (17.1). Their 5 `in_zone` {x0 20.35, x1 36.53,
     y0 84.29, y1 100} at 7.0 s (he has left the centre lane).
  9. `count_in_zone` {x0 36.76, x1 54.41, y0 80, y1 92.38}, team away, max 0, at 7.0 s (the middle,
     mx 25-37, my 84-97).
  10. Our 8 `in_zone` {x0 36.76, x1 54.41, y0 76.19, y1 84.29} at 7.0 s (my 80 to 88.5: close, but
      outside the box).
  11. `lane_open` our 9 to our 8, 2.5 m, at 7.0 s.
  12. Script check: at the cut-back the receiver is nearer the goal centre (34, 105) than the passer
      and sees a wider angle of goal.
  13. `min_distance` our 8 from `{team: away}`, 8 m, from 7.0 s to 8.03 s (nearest at the shot:
      their 4, 11.2 m; their 2 11.8 m, their 5 12.8 m).
  14. Our 8 `in_zone` {x0 36.76, x1 54.41, y0 84.29, y1 92.38} at the shot, 8.03 s.
  15. Script check: no player above 7.8 m/s (7.0 with the ball), no acceleration above 3.5 m/s², no
      braking above 6 m/s², passes 12.5-15 m/s off the foot; the shot line 3 m or more from every opponent.
- **Camera (9:16):**
  - 0 to 4.5 s: high, behind our 10, about 50 degrees down, looking up the pitch, at least 38 m
    wide at my 78 (mx 7 to 45), so their 2, 5 and 4, the channel and our 9's curve all read. The
    channel is drawn in the gap colour, pink (#FF7AC6), labelled "channel".
  - From 4.5 s it moves up with the ball and settles on their box: our 9, their 5 and 2, the empty
    middle, our 8 arriving, their 4 and their 1 in frame (mx 14 to 44, my 82 to 105).
  - Reason overlays (each at its key frame, in slow motion if wanted): (a) a "?" between the heads
    of their 5 and 2; (b) their 2's 95-degree view drawn towards the ball in white at 60%, with
    our 9 outside it; (c) an arrow from their 5's start to G and the empty middle shaded cyan
    (#45D6FF, "free, go here"; no pocket in this reel). The overlay leads with the arrow and the
    cyan middle, not the width figure.

## Movement CH-W, the wrong way (channels reel only)
Our 9 stands between the two centre-backs instead of in the channel. He is marked, and the pass to
his feet is cut out. Same seven players, same speeds and pass limits, real time. It ends at the
interception, 3.75 s.

- **Start (t = 0):** exactly CH, except our 9 at (34, 76.5), normalized (50, 72.86): between their
  5 and 4 (6.9 m from each), 1.2 m in front of their line, facing the ball (about -163).
- **0 to 2.5 s:**
  - Our 9 does not move.
  - 0 s to 2.3 s: their 5 steps across from (27.2, 77.7) to (32.0, 76.8), normalized
    (47.06, 73.14): 4.9 m, top about 3.0 m/s. He ends level with our 9, 2.0 m to his left, on the
    ball side: tight marking.
  - 0 s to 2.3 s: their 4 tucks in from (40.8, 77.7) to (37.0, 78.5), normalized (54.41, 74.76):
    3.9 m, top about 2.1 m/s. He covers behind our 9's right shoulder, 3.6 m from him.
  - Their 2 and their 1 hold. The channel between their 5 and 2 is now 17.1 m wide, and none of ours
    is in it.
  - Our 10 carries exactly as in CH. Our 8 sets off at 1.8 s exactly as in CH.
- **The pass is cut out, 2.5 s to 3.75 s:**
  - At 2.5 s our 10 passes along the grass from (29, 60) to our 9's feet: 17.2 m, 13 m/s off the
    foot. The line is 2.0 m from their 5 (`lane_open` fails).
  - Their 5 reads it and sets off at 2.5 s, forwards and right, to I (33.50, 74.83), normalized
    (49.26, 71.27): 2.5 m, 1.25 s, never above 3.2 m/s². He passes 1.4 m in front of our 9, no
    contact.
  - At 3.75 s the ball reaches I (15.5 m from the 10, 11.7 m/s) and their 5 stops it at his feet:
    1.7 m in front of our 9. Slow motion, red ring, red flash. **Cut out at (33.50, 74.83).**
  - Our 8 pulls up where he is, at about (31.7, 63.7). It ends there: no counter, no second ball.
- **Rules:**
  W1. Our 9 `in_zone` {x0 40, x1 60, y0 69.24, y1 78.76} all through (between the centre-backs).
  W2. `max_distance` their 5 to our 9, 2.5 m, at 2.5 s (2.0).
  W3. `lane_open` our 10 to our 9, 2.5 m, fails at 2.5 s.
  W4. `max_distance` their 5 to `ball`, 1 m, at 3.75 s, at (33.50, 74.83).
  W5. `gap_width` their 5 and their 2, m 15, at 2.5 s; script check: no home player in the channel
      at 2.5 s.
  W6. Script check: speeds and passes as CH rule 15; their 5 reaches I with an acceleration of
      3.5 m/s² or less and never comes within 1 m of our 9.
- **Camera (9:16):** the same framing as CH from 0 to 3.75 s, so the empty channel on the left
  stays in frame while the ball is cut out in the middle.

## Never
These apply to CH. CH-W breaks the first one on purpose and is only shown marked as the wrong way,
next to CH.
- Our 9 stands or runs between the two centre-backs in CH, or the channel is drawn there.
- The channel called something it is not, drawn by eye, wider than zone 6's gap, or drawn between
  any two players other than a centre-back and the full-back next to him.
- Our 9 offside at the pass (past my 78.2 at 2.5 s), or the pass played before he has set off.
- Our 9 runs straight from his start to the ball (`straight_run`), crosses their line outside the
  channel (round the outside of their 2, or inside their 5), or, after crossing their line, stays
  in front of their 2 (on his ball side) instead of going behind his back.
- Their 5 or their 2 goes with our 9 before the pass (then there is no "whose man?").
- The blind side shown while our 9 is still in front of their 2, or their 2 shown looking at our 9
  at 3.4 s.
- The through ball within 2.5 m of a defender, through a defender's shadow, or reached first by a
  defender or the keeper.
- Their 5 stays in the middle (then nothing is pulled apart), blocks the cut-back lane, or tackles
  our 9.
- Our 9 shoots from the tight angle instead of cutting back. The cut-back goes to a player further
  from goal with a worse angle (known error 2). Here our 8 is nearer and sees more goal; keep it so.
- Our 8 inside the box (my 88.5 or more) when the cut-back is struck: he arrived early.
- Their 4 or their 1 picks up our 8 or cuts out the cut-back.
- Any player faster than 7.8 m/s (7.0 with the ball), any acceleration above 3.5 m/s², any pass
  outside 12.5-15 m/s off the foot, or a time-lapse on the players.
- In CH-W: the interception anywhere but at (33.50, 74.83), their 5 going through our 9, a foul, or
  their team countering or scoring after it.
- Known error 1 (a pressing forward runs straight instead of curving) has no presser in this play.
  Do not add one.
- A formation or system named on screen, or a real player named on this page's movements.

## Kid mistakes
- Stands between the two centre-backs, gets marked and the pass is cut out (`wrong_zone`;
  movement CH-W).
- Plays the ball into the feet of a marked striker when the channel is empty (`pass_lane_blocked`).
- Runs straight in behind instead of curving, and is offside or seen (`straight_run`).
- Goes too early and is caught offside (`wrong_timing`).
- Runs in front of the full-back, where he can see you, not behind his back (`wrong_zone`).
- Shoots from the tight angle instead of cutting back (`wrong_concept`).
- Cuts back to a team-mate further from goal (`wrong_target`).
- The late runner gets into the box too early and is picked up (`wrong_timing`).

## Kid words
| en | ka |
| --- | --- |
| The channel: the space between their centre-back and full-back. | დერეფანი: სივრცე მათ ცენტრალურ და განაპირა მცველს შორის. |
| Who should take him? | ვინ უნდა დაიჭიროს? |
| Neither knows who takes you. | არცერთმა არ იცის, ვინ უნდა დაგიჭიროს. |
| Curve your run, stay onside. | რკალისებურად გაირბინე, ოფსაიდში არ მოხვდე. |
| Run in behind the full-back's back. | გაიჭერი განაპირა მცველის ზურგს უკან. |
| He can't watch the ball and you at once. | ერთდროულად ვერ ხედავს ბურთსაც და შენც. |
| The centre-back goes wide, the middle opens. | ცენტრალური მცველი გვერდზე გადის და ცენტრი იხსნება. |
| Cut it back! | უკან ჩააწოდე! |
| Arrive late, arrive free. | გვიან მიდი — თავისუფალი დახვდები. |
| Don't stand between the two centre-backs. | ორ ცენტრალურ მცველს შორის ნუ დგახარ. |

## Decisions
- Cut-back, not shot: at K our 9 sees 10 degrees of goal with their 5 goal-side and the keeper at
  the near post; our 8 at M is nearer and sees 31 degrees. That is what a youth coach teaches.
- Seven players: three of ours, their 2, 5 and 4 and their keeper. Their 4 is needed to show a
  middle that opens; their left-back and all midfielders add nothing to the idea and are left out.
- No midfielder of theirs, so nobody tracks our 8: tracking the late runner is a different lesson.
- Our 10 passes and our 8 arrives (the brief allowed either): the 10 is the usual through-ball
  player, the 8 the usual late runner.
- The curve goes out towards their 2 and then straight up behind his back. That keeps our 9 onside
  while moving and is the only path where the blind side is true: while he is level with the line
  their 2 can still see him, so the blind-side moment comes after he crosses, 3.2-3.5 s.
- Blind side measured with the app's 95-degree view and their 2 facing the ball: 99 degrees at
  3.4 s (98.9 measured). The margin is small because the ball also travels through the channel;
  the moment is shown at 3.4 s and not later.
- Our 9's run is timed, not flat out (top 6.5 m/s): he must arrive with the ball, and a sprint from
  the start would put him offside or early.
- Their 5 and 2 do not move until after the pass: that is reason (a). Their 2 reacts last (3.5 s)
  because he has to find a runner behind him.
- Their 5 goes goal-side of our 9 (on his line to the near post), not inside him: a covering
  defender protects the goal first, and it keeps the cut-back lane open (3.0 m).
- Their 4 drops straight back to his side of the goal, watching the ball: retreating defenders run
  towards their goal, which is why the penalty-spot area opens for a cut-back.
- Through ball received 1.5 m inside the box: their keeper is 18 m away at the pass and cannot get
  there; it gives the timing room for a realistic pass.
- The channel is drawn from their 5 and 2 at the pass and then held: once their line breaks there
  is no line to redraw it from.
- In CH-W their 5 marks tight on the ball side, level with our 9, so he can step in front without
  going through him; a marker straight behind could not cut it out cleanly.
- Georgian "დერეფანი" (corridor) for "channel": a natural football word, not transliterated, and
  different from zone 6's "ღიობი" as Ricco wants a different name. The Language reviewer checks it.
- Covering defenders arrive still running and brake (at most 6 m/s²) after the cut-back: their 5
  reaches G at about 5 m/s, which is what a recovering centre-back does; nobody stops dead.

## Changes after review 1
Review `playbook/reviews/channels-1.md`, 14 Dec 2026. Status stays draft.
- Braking limit of 6 m/s² added to the speeds and to CH rule 15.
- Our 9's spots (16.4, 82.0) and (16.3, 85.0) are now at 3.52 s and 4.06 s, so his run is smooth.
- Their 5 reaches G still running at about 5 m/s and pulls up at (22.2, 103.15) at about 7.85 s.
  Their 2 now runs to (19.3, 97.9): he is at (18.46, 94.01) at 7.0 s and stops at about 8.15 s.
  Their 4 is at (39.53, 98.56) at 7.0 s and stops at (39.5, 99) at about 7.4 s.
- Numbers that follow from this: their 2 is 5.2 m from the cut-back line; the gap between the
  centre-backs is 17.1 m; rule 5 now says 10.0 m; rule 13 says their 4 is nearest, at 11.2 m.
- CH-W: the squeeze starts at 0 s. Their 5's top speed is about 3.0 m/s and their 4's about
  2.1 m/s.
- The blind-side window is now 3.2-3.5 s.
- The Never line about running in front of their 2 is reworded so it matches the curved run.
- Rule 7: the failing `sees` sentence is removed. Rule 3: `passAfterM` 4.0 added.
- Camera: the empty middle is now shaded cyan (#45D6FF) and their 2's view cone is white at 60%.
- Small notes: the reason their 5 cannot reach the through ball is reworded, the 17.9 m is
  corrected to 17.8 m, and the 8's job line now says he is late because he starts deep.
