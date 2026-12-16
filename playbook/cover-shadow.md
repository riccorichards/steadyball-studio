# Cover shadow

Status: approved
Concept: cover-shadow
Playbook: core. No system or strategy: the concept works in any zone of the pitch, so the beta
teaches it with only the players the idea needs.

## The principle
The ball is a torch. A presser's body throws a shadow behind him, on the line from the ball through
him, and a pass cannot go through it. So the presser runs onto the line between the ball and the
most dangerous pass. He curves his run to arrive on that line, instead of running straight at the
ball. Then he presses the ball and hides a player at the same time. His shadow decides where the
ball goes: to the pass he left open on purpose.

Ids in the rules: h = ours, a = theirs (h10 is our 10, a8 is their 8). Pitch coordinates: x 0–100
across (68 m), y 0–100 along (105 m), our team attacks towards y = 100 (`ai/PITCH_GUIDE.md`).

## Introduction (cover-shadow-d1): hide the forward pass in midfield
- **Phase:** middle third, calm. Their 4 is passing into their 6, just inside their half. No
  goalkeeper, no back line, no other players.
- **Players (4):** their 6 with the ball (50, 62), facing 180. Their 8, the player we hide, in the
  pocket in front of our midfield (62, 50). Their 4, the open back pass (40, 74). Our 10, the
  presser, starts in midfield (46, 52), about 10 m in front of the 6, on the side away from the 8 (x 46).
- **Why these players:** in midfield the dangerous pass is the forward pass into a player between
  our lines. Here that is their 8. The
  open pass is the safe one backwards, so the child sees the reward: the ball goes back, not
  forward. Four players, and nothing else to look at.
- **Trigger:** their 4 passes to their 6. Our 10 starts the curved run while the ball is
  travelling, so the 8 is hidden just after the 6 receives.
- **Jobs by number:**
  - **Our 10 (presser):** curved run. From (46, 52) he bends right first, towards the 8's side,
    then comes in along the line from the 6 to the 8. Example path (46, 52) → (52, 53) →
    (55.5, 56.5) → (54, 58). That is about 10.5 m instead of 8.3 m straight. The extra 2 m puts
    the 8 in his shadow. Why curved: on a straight run from (46, 52) he only reaches the 6–8 line
    at the very end, so the pass to the 8 is open all the way in. The arc puts him on the line at
    (55.5, 56.5), and he comes in along it with the 8 hidden. Ends about 5 m from the 6, at (54, 58),
    on the 6–8 line. Slows down in the last 2–3 m and stays on his feet. Faces the 6 (facing about
    −35), standing on the 8's side of him, so the 6 can only play back, away from the 8's side. Blocks
    6 → 8. Leaves 6 → 4 open on purpose.
  - **Their 8:** stays where he is (62, 50). He does not step out of the shadow in this
    situation: in the Introduction the child looks at one idea only.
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

## Defender (cover-shadow-d2)
To write when the Defender lessons are made: a little more challenge than the Introduction, still
one concept, still no strategy.

## Attacking (cover-shadow-d3)
To write when the Attacking lessons are made: the same idea seen by the attacker (step out of the
presser's shadow and offer the pass).

## Final mission (cover-shadow-d4)
Missions mix every concept the child already knows (cover shadow, half turn, scanning, offside,
half spaces…). They are built from the playbook pages of those concepts, not written here.

## Never
- The presser runs straight at the ball carrier from off the line, so the player he should hide
  is free.
- A pass reaches a player who stands in a presser's shadow (the scene cheats the principle).
- The presser dives in, tackles from more than 2 m away, or arrives at full speed so the carrier
  dribbles past him.
- In the Introduction: a goalkeeper, a back line, a second presser, a strategy or a second idea
  appears, or more than four players are on the pitch.
- Two of our players press the same opponent.
- A player in front of goal passes back to a teammate further from goal, and that teammate scores
  (known error 2).
- Any two players closer than 2 m, except the presser at a tackle.

## Kid mistakes
They become the reel's "wrong way" beat and the challenges' wrong answers.
- Runs straight at the ball, so the pass goes past him (`straight_run`).
- Has the right player in the shadow but stays too far away, so the passer has time (`too_far`).
- Stands beside the passer, so the shadow points sideways at nobody (`wrong_angle`).
- Hides the wrong player: the back pass instead of the forward pass (`wrong_target`).
- Starts the run too late, after the ball has arrived, and the pass is already gone
  (`wrong_timing`).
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
| Slow down and stay on your feet. | შეანელე და ფეხზე დარჩი. |
| Your shadow sends the ball back. | შენი ჩრდილი ბურთს უკან აბრუნებს. |
| Your shadow decides where the ball goes. | შენი ჩრდილი წყვეტს, საით წავა ბურთი. |

## Decisions
1. **Hide the forward pass, leave the back pass open.** In midfield the dangerous pass is the one
   forward into a player between our lines (their 8); the safe pass back (their 4) is the one a
   coach is happy to give away. The child sees the ball go backwards: a clear reward.
2. **The presser ends about 5 m from the ball (rule: at most 6 m, at least 2 m).** Close enough to
   be a real press and look clear on a phone, far enough not to be dribbled past. Challenges may
   allow more room with their own tolerance.
3. **"Press" in Georgian.** Kid words avoid the word; where it is needed, the Localizer chooses it
   and the Language reviewer checks it.
