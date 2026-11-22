# Pitch guide

## Coordinates

- **x** runs 0–100 from the left touchline to the right touchline. The pitch is 68 m wide, so 1 unit = 0.68 m.
- **y** runs 0–100 from **our goal line** (bottom) to the **opponent goal line** (top). The pitch is 105 m long, so 1 unit = 1.05 m.
- Our team (`home`) always attacks **upwards**, towards y = 100.
- **Distance in metres** between (x1,y1) and (x2,y2) = √((0.68·Δx)² + (1.05·Δy)²).
  - 5 m ≈ 7.4 units across or 4.8 units up.
  - 10 m ≈ 14.7 across or 9.5 up.
  - 2 m (the minimum gap between players) ≈ 3 across or 2 up.
- **Facing:** `0` up (towards their goal), `90` right, `180` down (towards our goal), `-90` left.

## Lines and areas

| what | y | x |
|---|---|---|
| our goal line / their goal line | 0 / 100 | |
| our box edge / their box edge | 15.7 / 84.3 | box spans x 20.4–79.6 |
| six-yard boxes | 0–5.2 / 94.8–100 | x 36.5–63.5 |
| penalty spots | 10.5 / 89.5 | 50 |
| halfway line, centre circle radius 9.15 m | 50 | |
| thirds | 0–33.3 · 33.3–66.7 · 66.7–100 | |
| goals | | x 44.6–55.4 |

**Vertical channels (x):**

| left wing | left half-space | centre | right half-space | right wing |
|---|---|---|---|---|
| 0–20 | 20–36 | 36–64 | 64–80 | 80–100 |

### Named areas you can use anywhere a zone or target is allowed

- **Static:**
  - `pitch`;
  - `thirds.defensive` · `thirds.middle` · `thirds.final`;
  - `bands.1` … `bands.6` (six horizontal bands from our goal);
  - `lanes.left` · `lanes.centre` · `lanes.right`;
  - `channels.leftWing` · `channels.leftHalfSpace` · `channels.centre` · `channels.rightHalfSpace` · `channels.rightWing`;
  - `zones.1` … `zones.18`: a 3 × 6 grid numbered from our goal, left to right. Zone 14 is the central area just outside their box (x 33.3–66.7, y 66.7–83.3).
  - `centreCircle` · `centreSpot` · `halfway`;
  - `box.opp` · `box.own` · `sixYard.opp` · `sixYard.own` · `penaltySpot.opp` · `penaltySpot.own` · `boxEdge.opp` · `boxEdge.own`;
  - `cutBackZone.opp` (x 36.5–63.5, y 86–94.8) · `cutBackZone.own`;
  - `goal.opp` · `goal.own` · `goalLine.opp` · `goalLine.own`.
- **Dynamic** (computed from where players stand):
  - `offsideLine.away` / `offsideLine.home`: the offside line set by that team's defenders;
  - `betweenTheLines.away`;
  - `spaceBehind.away`;
  - `compactness.away`;
  - `coverShadow(a6)` or `coverShadow(a6, 12)`: the shadow behind a presser, optionally with a length in metres;
  - `passingLane(h4, h8)`;
  - `channelBetween(a4, a5)`: the gap between two defenders;
  - `pocket(a4, a5, a6)`;
  - `visionCone(h8)`.

A rectangle `{ "x0": 64, "x1": 78, "y0": 44, "y1": 56 }` is often clearer than a named area for a target zone. Make it at least 8 units across and 6 tall.

## Camera (the task view)

`scene.camera.focus` (and each stage's `camera.focus`) is the rectangle that must stay fully visible on a 360 × 640 phone, under the banner and above the Check button.

- **It must contain:**
  - every player the child touches or who matters to a rule;
  - the ball holder;
  - the solution (spot, run or options);
  - every target zone.
- **Leave margins:** 4–6 units around them.
- **Size for drag and draw tasks:** at most about **66 units wide** (45 m) and **60 units tall** (64 m). Bigger makes the players too small to drag precisely (minimum 8 px per metre).
- **Size for tap tasks** (`pass_sequence`, `choose`, `tap_target`): up to the full width and about 95 units tall (minimum 5 px per metre).
- **Shape:** a phone is tall, but a unit up the pitch is longer than a unit across, so a focus about as tall as it is wide **in units** (height ≈ 0.8–1.0 × width) fills the screen best.
- **Examples:**
  - a half-space receiving task: x 34–84, y 24–66;
  - a box task: x 30–92, y 78–100;
  - a third-man combination: x 35–70, y 30–80.

## Realistic positions (our team attacking upwards)

- **Our back line in build-up:** CBs at y 25–32 (x ≈ 38 and 62), full-backs at y 30–45 near the touchlines (x ≈ 10 and 90). Our GK is at (50, 4).
- **Opponent mid block:** their back four at y 70–78 (x ≈ 22, 40, 60, 78), midfield line at y 55–62, strikers at y 40–48.
- **Opponent high press:** their front line at y 25–35, close to our CBs.
- **Final third:** their back line at y 80–85, their GK at (50, 97).

Keep at least 2 m between any two players (3 units across, 2 units up).

## Geometry you must get right

- **Cover shadow.**
  - Draw the line from the ball through the presser and keep going past him.
  - The shadow is a cone around that line behind the presser: 20° to each side, 15 m long, starting 2 m wide at the presser.
  - A receiver standing in it cannot get the ball. To get out of it, step sideways about 4–6 m (6–9 units across).
- **Open lane:** no opponent within 2.5 m of the straight line from passer to receiver. A defender 3–4 units off the line is usually enough.
- **Offside:**
  - The line is set by the **second-last** defender (the GK usually counts as the last), or by the ball if that is further forward.
  - It never goes behind halfway.
  - Level counts as onside, with 0.5 m of grace.
  - In a `path` task, the runner is judged at the moment of the pass, after `passAfterM` metres of the run.
- **Passing into space:** aim 4–8 m beyond the defensive line, in front of the runner, at least 5 m from any defender's straight path to it and outside the keeper's box when he is close. A runner already facing goal wins a race of about the same distance against a defender who faces the ball.
- **Dribbling:** with the ball a player runs about 5 m/s, a presser 4.5–5. An `engage` defender steps out about 7 m from the carrier and jockeys 1.8 m goal-side; a tackle happens at 1.2 m. In a 2v1 the partner should be wide (8–12 m to the side) and level or a little ahead, so the pass goes past the defender's side, not through him.
- **Vision:** a player sees what lies within 95° of their facing on either side. A "half-turn" (body open towards the passer and the goal) means facing between the ball and the goal, e.g. 40–70° when the ball is behind-left.

## Georgian football words

Use these, and write simple, natural sentences a 10-year-old understands. The coach checks every Georgian text.

| English | ქართული |
|---|---|
| pass / to pass | პასი / მიაწოდე, გადაეცი |
| run / run in behind | გარბენა / გაიჭერი მცველის ზურგს უკან |
| space / free space | სივრცე / თავისუფალი სივრცე |
| lane (passing lane) | პასის ხაზი |
| cover shadow | (მეტოქის) ჩრდილი |
| half-space | ნახევარსივრცე |
| wing | ფლანგი |
| box | საჯარიმო |
| offside / onside | ოფსაიდი / ოფსაიდის გარეშე |
| defender / midfielder / forward / goalkeeper | მცველი / ნახევარმცველი / თავდამსხმელი / მეკარე |
| holding midfielder (their #6) | საყრდენი ნახევარმცველი |
| opponent | მეტოქე |
| teammate | თანაგუნდელი |
| to receive the ball | ბურთის მიღება |
| half-turn (open body) | ნახევრად შემობრუნება |
| triangle | სამკუთხედი |
| third man | მესამე მოთამაშე |
| cut-back | უკან ჩაწოდება |
| curved run | რკალისებური გარბენა |
| press / pressing | პრესინგი |
| get open / show for the ball | გაიხსენი |
| goal! | გოლი! |
| well done | ყოჩაღ! / ბრავო! |
