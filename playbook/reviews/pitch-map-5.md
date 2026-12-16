REJECT

Review 5 of `playbook/pitch-map.md`: the thirds' movements (a)-(d), the Never changes, the new
kid mistake and Decision 13. Playbook reviewer, 9 December 2026.

The four movements are good youth football, and every number the writer gives is exact (below).
Two things must change: (d) needs a goalkeeper, and in (b) our 3 is facing so that he cannot see
the pass coming. There is also one small wording fix.

Note for the PM: the status line still says `approved` from review 4. Treat the page as not
approved until round 6. I left the page untouched, as the rules say.

## Problems

### 1. (d) shoots into an empty goal, in a beat filmed from behind that goal (lines 102-116, Decision 13 line 447)
- **Rule:** would a real player move like this, and does it look real (check 1). Brief beat 5:
  "Camera behind their goal".
- **What is wrong:** the finishing third's beat is filmed from behind their goal, so the empty
  goal fills the foreground. Every kid knows there is always a keeper, and to a kid an empty net
  looks like a drill, not a match. The coaching point in the text, "low, across goal, to the far
  post", only makes sense because it beats a goalkeeper. With no keeper, any shot scores and the
  "brave" lesson loses its point.
- **Numbers:** at the shot, the ball is at (40, 90). The posts are at −32.8° and −8.9° from the
  ball, so the bisector is −20.8°, and 2.5 m off the line it lies at mx 35.25. A keeper at
  (35.5, 102.5), on the bisector and shading 0.25 m to the near post (as he should against a
  shot from the right), is 2.38 m from the shot line to (31.3, 105). A low shot to the far post
  beats him. That is realistic, and it is exactly what the page says a coach teaches.
- **Change:**
  - Line 103-104: replace "No goalkeeper, nobody else." with "Their goalkeeper at (35.5, 102.5),
    normalized (52.21, 97.62), facing 180, 2.5 m off his line on the angle's bisector, shading his
    near post. Nobody else."
  - After the shot sentence (line 113-115), add: "Their goalkeeper sets his feet as our 9 shoots
    and dives low towards the far post; the ball passes 2.4 m from where he stood, beyond his
    reach."
  - Decision 13, line 447: "two in the finishing third. No goalkeeper, as in Decision 11." →
    "three in the finishing third (our 9, their 4 and their goalkeeper): the shot is filmed from
    behind their goal, so the goal cannot be empty."

### 2. (b) our 3 receives facing a direction where he cannot see the ball (line 86-87)
- **Rule:** would a real player move like this (check 1); vision is 95° each side of facing
  (`ai/PITCH_GUIDE.md`).
- **What is wrong:** our 3 at (6, 30) receives from (24, 20). The ball comes from bearing 119°,
  behind and to his right. Facing 0, it is 119° off his facing, outside his vision, so he receives
  blind. Coaches teach the opposite: an open body, so he sees the ball and the pitch ahead. The
  reel is about the safe build-up, so this detail matters.
- **Change:** line 86-87, "Our 3 receives, facing up the pitch (facing about 0)." → "Our 3
  receives side-on, open to the ball and the pitch ahead (facing about 60: the ball 59° off,
  straight up the pitch 60° off)."

### 3. (small) "a step behind" is 4.6 m (line 110)
- **What is wrong:** their 4 ends at (36.5, 87) and our 9 shoots from (40, 90), 4.61 m apart.
  "A step behind" would make the Motion designer stage him about 1 m away, close enough to block
  the shot.
- **Change:** "Their 4 turns and chases, to (36.5, 87), normalized (53.68, 82.86), about 4.5 m
  behind our 9 when he shoots."

## Movements (measured in metres; script in the reviewer's scratchpad)
- **(a)** Our 4 at (24, 20) is 3.5 m outside our box. Their 9 starts 10.63 m away. The dribble is
  4.30 m and the press 5.33 m: about 1.1 s each at 4 and 5 m/s. They meet 1.20 m apart, which is
  the sim's `TACKLE_M` of 1.2. The ball is lost at (28, 22), 5.5 m outside the box, and there is
  no shot. A real kid mistake, and the page shows it as wrong.
- **(b)** The pass is 20.59 m to our 3 on the wing. The closest their 9 gets to the pass line is
  at our 4's foot, 10.63 m away, so the lane is open. The pass is forward, to a player nearer
  their goal (80.1 m against 85.6 m). Correct apart from problem 2.
- **(c)** 5 → 6 is 14.14 m, with their 6 11.25 m from the line. Our 6 facing 67 sees the ball
  (bearing 135, 68° off) and the goal (bearing 4, 63° off): a true half-turn. The first touch is
  1.46 m. 6 → 10 is 18.26 m, with their 6 5.01 m and their 8 8.32 m from the line, so it is open.
  Our 10 is 30.0° and 36.2° off their shadows, so he is not hidden. He is at my 69.3, 0.7 m inside
  the middle third, and matches the pocket example. Correct.
- **(d)** The 9 starts 8.25 m from their 4. Their 4 steps out 2.69 m and the 9 dribbles 3.0 m. The
  cut is 7.21 m, and the closest it comes to their 4 is 2.22 m, which is more than the 1.2 m tackle
  reach, so `keeps_ball` holds. He carries 2.0 m into the box (my 90 > 88.5). The shot is 17.34 m
  to 0.96 m inside the left post: low, with his right foot, across goal. Their 4 shows him
  outside, to the right, which is good defending, and the 9 still beats him. Correct apart from
  problems 1 and 3.

## Known errors
- **Known error 1: not repeated.** Known error 1 is a presser who runs straight at the goal or the
  goalkeeper instead of curving to block the pass to the other centre-back. In (a) and (b), their
  9 runs at the ball carrier from the inside. There is no second centre-back in the scene, and his
  line shows the ball outside, which is a correct pressing shape. In (a) he wins the ball only
  because our 4 dribbles into him. In (b) the pass gets away from him, which is the lesson. The
  Never item (lines 364-367) keeps any reel that teaches pressing on the cover-shadow page. Agreed.
- **Known error 2: ruled out.** Every pass in (a)-(d) goes forward or sideways to a player nearer
  their goal, and the only goal in the thirds is the 9's own, in (d).

## Never, kid mistake, Decision 13
- The Never changes are right: (a)-(d) appear only in the thirds reel; the wrong way stops at
  the lost ball and is always followed by (b); goals happen only in (d) and the golden zone.
- The new kid mistake (dribbling near your own box, `wrong_concept`) is real and the reel's wrong
  way is built from it. Right.
- Decision 13 is right apart from the goalkeeper (problem 1). Ending the wrong way at the lost
  ball, without the opponent scoring, is what a youth coach would choose.

## Note (not required this round)
The golden zone finish (approved in review 3) also has no goalkeeper. If its reel also films
from behind the goal, the same question will come up. The writer may add a keeper there in the
same way, on the bisector and 2 m off his line, and I will check it.
