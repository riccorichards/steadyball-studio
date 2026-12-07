# Cover shadow

Status: draft
Concept: cover-shadow
Playbook: core (the 9's job). The teammates' jobs assume a high press with one 9, a 10 who picks up
their 6, and two wide forwards (a 4-4-2 / 4-2-3-1 press). See open question 2.

## Trigger
We press high. Their centre-backs try to switch the ball from one side to the other, directly or
through their goalkeeper. It has two moments:

1. **Their 4 has the ball** at the edge of his box. Our 9 presses him and blocks the switch to
   their 5.
2. **Their 4 passes back to the goalkeeper** (the back-pass is the signal). Our 9 curves his run
   to press the goalkeeper so his body keeps blocking the pass to their 5.

The aim is not to win the ball with the 9's body. The shadow decides where the ball goes: back to
the 4's side, where our 11 is waiting, or a long kick.

Reference positions (mirror them in x when the ball starts with their 5):
their 1 (GK) (50, 97), 4 (36, 90), 5 (64, 90), 6 (50, 76), 2 (12, 80), 3 (88, 80).

## Jobs by number
Our team, attacking towards y = 100.

- **9 (striker), moment 1:** comes from the middle, on the inside of the 4. Curved run: he bends
  in from the 5's side, so he arrives between the ball and the 5, never in a straight line at the
  4. Ends about 5 m from the 4, for example at (44, 90.5). Body side-on, facing the 4, chest
  showing him back towards his goalkeeper or down his own wing. Blocks the 4 → 5 pass. Leaves the
  4 → GK pass open on purpose: that is the moment-2 signal.
- **9, moment 2:** starts when the 4 shapes to pass back. He does **not** run at the goal or
  straight at the goalkeeper. Curved run: he swings out towards the 5's side first, then comes
  in on the goalkeeper along the line from the goalkeeper to the 5. Example path from (44, 90.5):
  (52, 90) → (57, 92) → (55, 94.5). That is about 12 m instead of 9 m, and the extra 3 m keeps
  the 5 hidden. Ends 3–5 m from the goalkeeper, in front of him, on the GK–5 line, e.g. (55, 94.5).
  He slows down in the last 2–3 m and stays on his feet, side-on, facing the goalkeeper
  (facing about −50). Blocks GK → 5. Leaves GK → 4 open: that is the trap.
- **11 (wide forward on the 4's side):** while the 4 has the ball he stands between the 4 and
  their 2, e.g. (26, 84), so their 2 is in his shadow and he is within 10 m of the 4. When the
  goalkeeper passes back to the 4, he presses the 4 while the ball travels (the ball rolling is his
  signal) and curves so the 2 stays in his shadow.
- **10:** stays tight on their 6, ball side, within 3 m. He does not join the press on the 4 or the
  goalkeeper. Why: if he leaves, the 6 is the free pass through the middle.
- **7 (wide forward on the 5's side):** stays between the 5 and their 3, e.g. (76, 84). He does not
  press the 5. Why: the 9 already hides the 5; if the 7 jumps, the goalkeeper chips it to their 3.
- **8 and the back four:** hold their places and push up behind the press. They do not join the
  press in the box. Why: someone must win the long kick if the goalkeeper goes long.

Their players (how they react in a scene):
- **Their 4:** with a press on him and the 5 hidden, he passes back to the goalkeeper or down the
  line to the 2. He never passes through the 9's shadow.
- **Their goalkeeper:** with the 5 hidden, he passes back to the 4 or kicks long. He never finds the
  5 through the 9's shadow.

## Measurable rules
Pitch coordinates: x 0–100 across (68 m), y 0–100 along (105 m), our team attacks towards y = 100
(`ai/PITCH_GUIDE.md`). Ids: h = ours, a = theirs (h9 is our 9, a5 is their 5).

Moment 1 (their 4 has the ball):
- Their 5 is in our 9's shadow. [in_shadow presser h9, target a5, lengthM 15]
- Our 9 is within 6 m of the 4. [max_distance h9 to a4, m 6, soft]
- The pass back from the 4 to the goalkeeper stays open. [lane_open from a4 to a1]
- Our 9 is at least 2 m from the 4 (he presses, he doesn't crash in). [min_distance h9 from a4, m 2]
- Our 11 hides their 2 and is within 10 m of the 4. [in_shadow presser h11, target a2] and
  [max_distance h11 to a4, m 10]
- Our 10 is within 3 m of their 6. [max_distance h10 to a6, m 3]
- Our 7 stays on his side, between the 5 and the 3. [in_zone h7, {x0 68, x1 86, y0 78, y1 90}]

Moment 2 (their goalkeeper has the ball):
- Their 5 is in our 9's shadow. [in_shadow presser h9, target a5, lengthM 15]
- Our 9 is 3–5 m from the goalkeeper. [max_distance h9 to a1, m 5] and
  [min_distance h9 from a1, m 3, soft]
- The pass from the goalkeeper to the 4 stays open (the trap). [lane_open from a1 to a4]
- Our 9 faces the goalkeeper. [sees h9, targets [a1]]
- Our 9 ends in front of the goalkeeper, not beside or behind him: in the target zone
  [in_zone h9, {x0 51, x1 60, y0 90, y1 96}] and his y is at least 1.5 units below the
  goalkeeper's. (The y check has no rule type: script check.)
- Our 7 still stays on his side. [in_zone h7, {x0 68, x1 86, y0 78, y1 90}]
- Our 10 still stays on their 6. [max_distance h10 to a6, m 3]

The runs (no rule type measures a path; a script checks the `run_path` points):
- **The 9's run is curved.** At least one point of his path is 2 m or more from the straight line
  between its start and its end, on the 5's side of that line.
- **The 5 stays hidden on the way in.** Once the 9 is within 7 m of the goalkeeper, their 5 is in
  his shadow (20° half-angle, 15 m) at every sampled point until he stops.
- **He never aims at the goal.** No point of his path lies within 1.5 m of the straight line from his
  start to the goal centre (50, 100) beyond 5 m from his start, and no point is past the
  goalkeeper's y.

The payoff, when we win the ball (from known error 2; no rule type, script check on the story):
- A player who wins the ball in or near their box shoots, or passes to a teammate who is level with
  him or closer to the goal (receiver's distance to (50, 100) ≤ passer's + 1 m). Never a pass back
  to a teammate further from goal who then scores.

## Never
- Our 9 runs straight at the goal or straight at the goalkeeper (known error 1). His shadow then
  falls on the goal and both centre-backs are free.
- Our 9 ends between the posts, in the goal, beside the goalkeeper or behind him.
- Our 9 stands between the goalkeeper and the 4. That hides the wrong player and opens the switch.
- Our 9 dives in or tackles from more than 2 m away, or arrives at full speed so the goalkeeper
  dribbles past him.
- A pass reaches a player who stands in a presser's shadow (the scene cheats the principle).
- Two of our players press the same opponent.
- Our 7 leaves their 3 to press the 5. Our 10 leaves their 6 to press the ball.
- A player in front of goal passes back to a teammate further from goal, and that teammate scores
  (known error 2).
- Any two players closer than 2 m, except the presser at a tackle.

## Kid mistakes
They become the reel's "wrong way" beat and the challenges' wrong answers.
- Runs straight at the ball or the goalkeeper, so the pass goes past him (`straight_run`).
- Has the right player in the shadow but stays too far away, so the passer has time (`too_far`).
- Stands beside the passer, so the shadow points sideways at nobody (`wrong_angle`).
- Hides the wrong player: the 4 or the 6 instead of the 5 (`wrong_target`).
- Runs at the goalkeeper before the back-pass, or starts too late (`wrong_timing`).
- Keeps running into the goal, past the goalkeeper (`wrong_zone`).
- As the attacker: stands in the presser's shadow and waits for a pass that can't come
  (`pass_lane_blocked`).

## Kid words
| en | ka |
| --- | --- |
| The ball is a torch. Your body makes a shadow. | ბურთი ფანარივითაა. შენი სხეული ჩრდილს აგდებს. |
| A pass can't go through your shadow. | შენს ჩრდილში პასი ვერ გაივლის. |
| Curve your run. | რკალით გაიქეცი. |
| Hide the 5 in your shadow. | დამალე მე-5 შენს ჩრდილში. |
| Press the keeper, not the goal. | მეკარეს დააჭირე და არა კარს. |
| Close the pass to the 5. | დახურე პასი მე-5-ისკენ. |
| Slow down and stay on your feet. | შეანელე და ფეხზე დარჩი. |
| Your shadow decides where the ball goes. | შენი ჩრდილი წყვეტს, საით წავა ბურთი. |

## Open questions
1. **Moment 1: hide the 5 or the 6?** This page has the 9 block the switch to the 5 when the 4 has
   the ball, following "the 9 stops the centre-backs switching". The app's depth 1–2 lessons and
   their theory teach the other version: the 9 presses the 4 and hides their 6. Which is right
   for the beta? If both, in which situations?
2. **System.** Is it right that our 10 picks up their 6 and our wide forwards stay with their
   full-backs (4-4-2 / 4-2-3-1 press)? In a 4-3-3 press, who takes the 6?
3. **Distances.** I set the 9 within 6 m of the 4 and 3–5 m from the goalkeeper. The app's puzzles
   allow 9 m from the 4. Which do you want?
4. **The curve in moment 2.** Is "swing out towards the 5's side, then come in along the GK–5 line"
   the run you teach? Or should he bend round in front of the goalkeeper?
5. **The 11.** While the 4 has the ball, does the 11 hide their 2 (show the 4 inside) or stand
   inside to show him down the line?
6. **The payoff.** Where do we win the ball in the reel: the 11 on the 4 after the goalkeeper's pass,
   or a header from the long kick? Note: the app's current `cover-shadow-d1` animation shows both
   known errors (the 9 curves to hide the 6, then the 8 near goal passes back to the 9 to score),
   so it would need changing to match this page.
7. **Georgian.** Is "დააჭირე" the word you want for "press", or "პრესინგი გაუკეთე"?
