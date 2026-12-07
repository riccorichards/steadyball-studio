# Cover shadow

Status: draft
Concept: cover-shadow
Playbook: core. The principle and Situation A hold in any system. Situations B and C assume a high
press with one 9 (4-4-2 / 4-2-3-1). See open question 2.

## The principle
The ball is a torch. A presser's body throws a shadow behind him, on the line from the ball through
him, and a pass cannot go through it. So the presser runs onto the line between the ball and the
most dangerous pass. He curves his run to arrive on that line, instead of running straight at the
ball. Then he presses the ball and hides a player at the same time. His shadow decides where the
ball goes: to the pass he left open on purpose.

Ids in the rules: h = ours, a = theirs (h10 is our 10, a8 is their 8). Pitch coordinates: x 0–100
across (68 m), y 0–100 along (105 m), our team attacks towards y = 100 (`ai/PITCH_GUIDE.md`).

## Situation A: hide the forward pass in midfield (depth 1–2)
- **Phase:** middle third, calm. Their 4 has just passed into their 6, just inside their half. No
  goalkeeper, no back line, no other players.
- **Players (4):** their 6 with the ball (50, 62), facing 180. Their 8, the player we hide, in the
  pocket in front of our midfield (62, 50). Their 4, the open back pass (40, 74). Our 10, the
  presser, starts in midfield (46, 52), about 10 m in front of the 6 and to his left.
- **Why these players:** in midfield the dangerous pass is the forward pass into a player between
  our lines. Here that is their 8. In a 4-2-3-1 the player who steps onto their 6 is our 10. The
  open pass is the safe one backwards, so the child sees the reward: the ball goes back, not
  forward. Four players, and nothing else to look at.
- **Trigger:** the ball reaches their 6.
- **Jobs by number:**
  - **Our 10 (presser):** curved run. From (46, 52) he bends right first, towards the 8's side,
    then comes in along the line from the 6 to the 8. Example path (46, 52) → (52, 53) →
    (55.5, 56.5) → (54, 58). That is about 10.5 m instead of 8.3 m straight. The extra 2 m puts
    the 8 in his shadow. Why curved: on a straight run from (46, 52) he only reaches the 6–8 line
    at the very end, so the pass to the 8 is open all the way in. The arc puts him on the line at
    (55.5, 56.5), and he comes in along it with the 8 hidden. Ends about 5 m from the 6, at (54, 58),
    on the 6–8 line. Slows down in the last 2–3 m and stays on his feet. Faces the 6 (facing about
    −35), standing on the 8's side of him, so the 6 can only play back or to his left. Blocks
    6 → 8. Leaves 6 → 4 open on purpose.
  - **Their 8:** stays where he is (62, 50). He does not step out of the shadow in this
    situation: at depth 1–2 the child looks at one idea only.
  - **Their 6:** sees the 8 hidden and passes back to the 4. He never passes through the shadow.
  - **Their 4:** stays (40, 74) and receives the back pass. The scene ends there. Nobody scores.
- **Measurable rules:**
  - Their 8 is in our 10's shadow. [in_shadow presser h10, target a8, lengthM 15]
  - Our 10 is within 6 m of the 6, and at least 2 m from him. [max_distance h10 to a6, m 6, soft]
    and [min_distance h10 from a6, m 2]
  - Our 10 faces the 6. [sees h10, targets [a6]]
  - The back pass to the 4 stays open. [lane_open from a6 to a4]
  - Only four players on the pitch: three of theirs, one of ours.
    [count_in_zone zone pitch, team away, max 3] and [count_in_zone zone pitch, team home, max 1]
  - The run is curved (script check on the `run_path` points): at least one point is 2 m or more
    from the straight line between its start and its end, on the 8's side of that line.
  - The 8 stays hidden on the way in (script check): once our 10 is within 7 m of the 6, their 8
    is in his shadow (20° half-angle, 15 m) at every sampled point until he stops.
  - Suggested camera focus: x 34–68, y 44–80.

## Situation B: the 9 hides their 6 in the build-up (depth 3–4)
Depth 3 uses the end picture (the child drags the 9). Depth 4 adds the run.

- **Phase:** we press high. Their goalkeeper has the ball and passes to their 4 at the edge of his
  box.
- **Players:** their 1 (GK) (50, 97), 4 (36, 90), 5 (64, 90), 6 (48, 76). Our 9 starts in front of
  the goalkeeper, between the two centre-backs (49, 88). Our other players are not in the scene
  (open question 2). Mirror in x when the ball goes to their 5.
- **Trigger:** the goalkeeper shapes to pass to the 4. The 9 starts his run then, not when the 4
  has already received.
- **Jobs by number:**
  - **Our 9:** curved run. He does not run straight at the 4. He bends down and round towards
    the 6's side, then comes up the line from the 4 to the 6. Example path (49, 88) → (46, 84) →
    (42.5, 82.4) → (40, 85.3). About 11 m instead of 6.8 m straight. Why curved: a straight run
    at the 4 leaves his shadow on the 5 and the 6 is free in the middle. Ends about 5.5 m from
    the 4, on the 4–6 line, at (40, 85.3). Slows down, stays on his feet, faces the 4 (facing
    about −30), standing on the 6's side of him. Blocks 4 → 6. Leaves 4 → GK, 4 → 5 and the
    pass down the line open.
  - **Their 6:** stays at (48, 76). He is hidden; if he moves, it is a different situation.
  - **Their 4:** with the 6 hidden, passes back to the goalkeeper, across to the 5, or down the
    line. He never passes through the 9's shadow.
  - **Their 5 and goalkeeper:** hold their places and offer the pass.
- **Measurable rules:**
  - Their 6 is in our 9's shadow. [in_shadow presser h9, target a6, lengthM 15]
  - Our 9 is within 6 m of the 4, and at least 2 m from him. [max_distance h9 to a4, m 6, soft]
    and [min_distance h9 from a4, m 2]
  - Our 9 faces the 4. [sees h9, targets [a4]]
  - The back pass to the goalkeeper stays open. [lane_open from a4 to a1]
  - Our 9 ends outside their six-yard box and below the 4's y: in
    [in_zone h9, {x0 34, x1 48, y0 80, y1 89}].
  - The run is curved (script check): at least one point is 2 m or more from the straight line
    between its start and its end, on the 6's side of that line.
  - The 6 stays hidden on the way in (script check): once our 9 is within 8 m of the 4, their 6 is
    in his shadow at every sampled point until he stops.

## Situation C: the ball moves from their 4 to their 5 (depth 4)
- **Phase:** Situation B has happened. The 9 hides the 6 from the 4, so the 4 passes across to the
  5.
- **Players:** as in Situation B. Our 9 starts at (40, 85.3).
- **Trigger:** the 4 passes across to the 5.
- **Jobs by number:**
  - **Our 9:** runs across in front of the 6 (between the 6 and their goal), then bends up the line
    from the 5 to the 6. Example path (40, 85.3) → (48, 82) → (55, 82.5) → (59.2, 85.8). About
    16 m. Why this way: running across the 6's front keeps the 6 hidden from whichever
    centre-back has the ball. Ends about 5.5 m from the 5, on the 5–6 line, at (59.2, 85.8). Faces
    the 5 (facing about 35). Blocks 5 → 6. Leaves 5 → GK open.
  - **Their 6:** stays at (48, 76).
  - **Their 5:** with the 6 hidden, passes back to the goalkeeper, down the line, or long.
- **Measurable rules:**
  - Their 6 is in our 9's shadow. [in_shadow presser h9, target a6, lengthM 15]
  - Our 9 is within 6 m of the 5, and at least 2 m from him. [max_distance h9 to a5, m 6, soft]
    and [min_distance h9 from a5, m 2]
  - Our 9 faces the 5. [sees h9, targets [a5]]
  - The back pass to the goalkeeper stays open. [lane_open from a5 to a1]
  - The 6 stays hidden (script check): from the moment the 5 receives, their 6 is in our 9's
    shadow at every sampled point of the 9's path.
  - He runs in front of the 6, never behind him (script check): every point of the 9's path has
    y ≥ 79.

## Later variations (not approved)
Not for any reel or challenge until Ricco approves them. Kept from the first draft.
- **Hide the 5 (stop the switch).** The 4 has the ball; the 9 bends in from the 5's side and ends
  about 5 m from the 4, e.g. (44, 90.5), with the 5 in his shadow. The back pass to the goalkeeper
  is left open as the signal for the next moment.
- **The back-pass to the goalkeeper.** The 4 passes back; the 9 swings out towards the 5's side,
  then comes in on the goalkeeper along the GK–5 line, ending 3–5 m in front of him, e.g.
  (55, 94.5), never beside or behind him. Our 11 presses the 4 when the goalkeeper passes back to
  him.

## Never
- The presser runs straight at the ball carrier from off the line, so the player he should hide
  is free.
- Our 9 runs straight at the goal or the goalkeeper (known error 1), or ends in the six-yard box,
  between the posts, beside the goalkeeper or behind him.
- In B or C, our 9 hides the 5 or stands between the 4 and the goalkeeper. That is a variation
  Ricco has not approved.
- In C, our 9 runs behind the 6 (between the 6 and our goal), or stays on the 4.
- A pass reaches a player who stands in a presser's shadow (the scene cheats the principle).
- The presser dives in, tackles from more than 2 m away, or arrives at full speed so the carrier
  dribbles past him.
- In A: a goalkeeper, a back line, a second presser or a second idea appears, or more than four
  players are on the pitch.
- Two of our players press the same opponent.
- A player in front of goal passes back to a teammate further from goal, and that teammate scores
  (known error 2). If a scene ever wins the ball near their box, the winner shoots or passes to a
  teammate level with him or closer to goal (receiver's distance to (50, 100) ≤ passer's + 1 m;
  script check).
- Any two players closer than 2 m, except the presser at a tackle.

## Kid mistakes
They become the reel's "wrong way" beat and the challenges' wrong answers.
- Runs straight at the ball, so the pass goes past him (`straight_run`).
- Has the right player in the shadow but stays too far away, so the passer has time (`too_far`).
- Stands beside the passer, so the shadow points sideways at nobody (`wrong_angle`).
- Hides the wrong player: the back pass instead of the forward pass in A, the 5 instead of the 6
  in B (`wrong_target`).
- Starts the run too late, after the ball has arrived, and the pass is already gone
  (`wrong_timing`).
- Keeps running past the ball carrier, into their box or the goal (`wrong_zone`).
- Runs in too fast and gets dribbled (no tag fits).
- As the attacker: stands in the presser's shadow and waits for a pass that can't come
  (`pass_lane_blocked`).

## Kid words
| en | ka |
| --- | --- |
| The ball is a torch. Your body makes a shadow. | ბურთი ფანარივითაა. შენი სხეული ჩრდილს აგდებს. |
| A pass can't go through your shadow. | შენს ჩრდილში პასი ვერ გაივლის. |
| Curve your run. | რკალით გაიქეცი. |
| Stand on the line between the ball and the player. | დადექი ბურთსა და მეტოქეს შორის ხაზზე. |
| Hide the 8 in your shadow. | დამალე მე-8 შენს ჩრდილში. |
| Hide the 6 in your shadow. | დამალე მე-6 შენს ჩრდილში. |
| Close the pass to the 6. | დახურე პასი მე-6-ისკენ. |
| Slow down and stay on your feet. | შეანელე და ფეხზე დარჩი. |
| Your shadow sends the ball back. | შენი ჩრდილი ბურთს უკან აბრუნებს. |
| Your shadow decides where the ball goes. | შენი ჩრდილი წყვეტს, საით წავა ბურთი. |

## Open questions
1. **The goalkeeper in B.** Your words: "#9 tries to close GK when the ball has #4." I read it as:
   the 9 is pressing the goalkeeper, the goalkeeper passes to the 4, and the 9 arcs to close the 6.
   So B starts the 9 in front of the goalkeeper (49, 88). Is that it? If you meant the 9 must also
   block the 4's back pass to the goalkeeper, one body can't hide both the 6 and the goalkeeper
   from there; who takes it?
2. **System.** In A our 10 presses their 6 (4-2-3-1). In a 4-3-3, is it our 8? In B and C, where
   are our 10 and wide forwards while the 9 hides the 6? I left them out.
3. **Situation A.** Is the forward pass to their 8 in the pocket the right pass to hide, and the
   back pass to one centre-back the right open pass? Or sideways to another midfielder?
4. **Distances.** I set the presser within 6 m of the ball. The app's puzzles allow 9 m.
5. **Situation C.** Is "run across in front of the 6, then up the 5–6 line" the run you teach when
   the ball goes from 4 to 5?
6. **Georgian.** Is "დააჭირე" the word you want for "press", or "პრესინგი გაუკეთე"?
