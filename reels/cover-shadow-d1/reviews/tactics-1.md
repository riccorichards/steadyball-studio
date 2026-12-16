PASS

# cover-shadow-d1: Tactics review, round 1

Reviewed: `reels/cover-shadow-d1/lesson.json` (version 14) against `reels/cover-shadow-d1/brief.md`
(approved) and `playbook/cover-shadow.md` (approved), Introduction section. No `decisions.md`.

## Tools
- `pnpm measure-story reels/cover-shadow-d1/lesson.json`: run, all numbers below come from it
  unless marked "computed" (worked from the lesson's coordinates, 0.68 m per x unit, 1.05 m per y
  unit, and the engine's own code).
- `pnpm --dir vendor/steadyball validate ../../reels/cover-shadow-d1/lesson.json supabase/seed/content/cover-shadow-d1`:
  14/14 files valid, 0 errors, 0 warnings.

## Key measurements

**Players (all beats): exactly the page's four.** a4 (40, 74) facing 152° (towards the 6), a6
(50, 62) facing 180°, a8 (62, 50) facing −33° (towards the 6), h10 (46, 52) facing 0°. h10 starts
10.9 m from the 6 (page: "about 10 m"), on the side away from the 8. One of ours, three of theirs.
Ball starts with a4.

**Beat 3, wrong way (`straight_run`).**
- a4 → a6 pass: 14.3 m in 1.2 s = 11.9 m/s (computed). Lane clear, closest opponent 10.8 m.
- h10 moves straight (46, 52) → (48.2, 57.4): 5.9 m in 1.3 s = 4.5 m/s, aimed straight at the 6
  (computed: direction matches start → a6 within 1°). Ends 5.0 m from the 6.
- Shadow: nobody hidden for the whole beat. At the 6's pass (1.8 s) h10 is 3.65 m off the 6–8 line
  (computed), outside the 2.5 m lane corridor, so the lane overlay stays open; the 8 is 47° off the
  shadow's axis (cone is 20°).
- a6 → a8 pass: 15.0 m in 1.15 s = 13.0 m/s. Received at 3.0 s; beat ends 0.4 s later, rewind.
  Matches the brief: "off the 6–8 line all the way in … the 6 passes forward to the 8, past our 10.
  The beat ends when the 8 receives."

**Beat 4, your call.** Reset to the start, a4 → a6 lane shown. Right option "Curve onto the line to
the 8" is the right way; wrong options are `straight_run` and `wrong_target`, as in the brief.

**Beat 5, right way: the run.**
- a4 → a6 pass 11.9 m/s, received at 1.2 s; the run starts with the pass, so it starts while the
  ball travels (page trigger).
- Run path (46, 52) → (52, 53) → (55.5, 56.5) → (54, 58), exactly the page's example. 10.5 m along
  the path vs 8.3 m straight, 2.1 s, an even 5.0 m/s (under sprint pace, so not "full speed").
- Curved-run check: furthest point (52, 53) is 2.4 m off the straight start–end line, on the 8's
  side (computed: same sign as a8). Rule: ≥ 2 m on the 8's side. Holds.
- (55.5, 56.5) and (54, 58) both lie exactly on the 6–8 line (computed: 0.458 and 0.333 of the
  way from the 6 to the 8), so he reaches the line and comes in along it.
- 8 hidden on the way in: a8 enters h10's shadow at 1.4 s (0.2 s after the 6 receives) and stays
  in it, without a break, to the end of the beat. h10 first comes within 7 m of the 6 at about
  1.66 s (computed: 7.7 m at 1.4 s), so the 8 is hidden at every sampled point from 7 m until he
  stops. Holds.
- End: h10 at (54, 58), 5.0 m from the 6 (rule ≤ 6 m soft and ≥ 2 m: holds), facing −33°,
  0° off the ball (page: "facing about −35"; `sees` holds). a8 inside the shadow by 4.4 m
  (`in_shadow`, lengthM 15: holds). a4 19.3 m outside the shadow.
- Arrow overlay: bend 4.5 to the left of start → end curves towards the 8's side (computed with
  `arrowPoints`: control point at about (55.0, 52.2), same side as a8; peak 2.25 m vs the run's
  2.4 m). Drawn before the run starts. The a6–a8 lane is live and turns blocked once h10 is on the
  line.
- Nearest any two players come: h10–a6 5.0 m, h10–a8 8.1 m at (55.5, 56.5). Nobody under 2 m.

**Beat 6, right way: the reward.** The 6 holds 0.5 s, then a6 → a4: 14.3 m in 1.2 s = 11.9 m/s.
Lane to a4 open (closest opponent h10 at 5.0 m, behind the passer). a8 stays hidden (3.8 m inside
at the beat's end). Ball received by a4 at 1.7 s; beat ends 0.3 s later. Nobody scores.

**Beat 7, rule.** Reset and a replay of beat 5's run; same numbers (a8 hidden from 1.4 s, inside
by 4.4 m at the end).

**Camera:** focus x 34–68, y 44–80 (the page's suggestion) frames all four players at every
position in every beat, including the wrong-way end point (48.2, 57.4).

## Checks
1. Playbook: players, starts, run, passes and end positions match the Introduction's jobs and
   example path. Every measurable rule holds (numbers above). No Never item occurs: no straight run
   in the right way, no pass to a player in a shadow, no dive or tackle, four players only, one
   presser, no goal, nobody closer than 2 m.
2. Story: seven beats in the brief's order; the wrong way is exactly `straight_run` ending on the
   8's reception; the right way is the page's solution; the question's right option is the right way.
3. Real football: pass speeds 11.9–13.0 m/s, run speeds 4.5–5.0 m/s. A coach would accept the play.
4. Child: one new action per beat (the beat 5 run happens with the incoming pass, as the trigger
   requires; the arrow is drawn first, then a 1.2 s freeze and a pulse on the 8). Overlays match
   what the captions talk about: free 8 and open lane (beats 2–3), shadow and blocked lane (beat 5),
   "Hidden" tag and the shadow (beat 6).
5. Known errors: neither appears. No goal, goalkeeper or centre-back; nobody runs at goal; nobody
   scores.

## Notes (not reasons to reject)
- Engine limit, as the team lead stated: a `run_path` moves at one even speed, so the page's
  "Slows down in the last 2–3 m and stays on his feet" can't be shown. h10 arrives at a steady
  5.0 m/s. The draft beat 5 caption says "Slow down on the line", which the viewer won't see.
  The Scriptwriter should decide whether to keep that phrase (the brief says slowing down is
  "shown in the right way, not taught"). Once the engine can ease a run's end, the last ~2.5 m
  should slow down.
- Their 6 keeps facing 180° (the page's facing) while he receives from the 4 behind him and passes
  back to the 4. Allowed by the page; the Critic may want to look at it in the rendered frames.
