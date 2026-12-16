PASS

Review 2 of `playbook/cover-shadow.md`. Playbook reviewer, 7 December 2026. Status set to approved.

Both problems from review 1 are fixed, and nothing else on the page changed:
- The trigger is now "their 4 passes to their 6", and our 10 starts the curved run while the ball is
  travelling (line 28). The Phase says the 4 *is passing* (line 19). Now the right timing and the
  `wrong_timing` kid mistake are different, as they should be.
- Left and right are gone. Line 23 says "on the side away from the 8 (x 46)", and line 38 says "the
  6 can only play back, away from the 8's side". Both match the positions.

## Geometry (re-measured: x × 0.68, y × 1.05; scripts `cs.py` and `timing.py` in the reviewer's scratchpad)
- Distances: our 10 starts 10.85 m from the 6 and ends 5.00 m from him. The 6 is 15.01 m from the
  8 and 14.32 m from the 4, so the 4 → 6 pass is 14.32 m.
- Run: the segments are 4.21 + 4.38 + 1.88 = 10.47 m, against 8.32 m straight, which matches the
  page. (55.5, 56.5) and (54, 58) are both 0.00 m off the 6–8 line.
- End: the 8 is 10.0 m behind our 10 and 0° off the line, so he is in the shadow (20° and 15 m, and
  also in the engine cone). The 4 is 177° off the line, in front of our 10, so he is not hidden.
- On the way in: the 8 is hidden for good from 7.18 m along the path, which is the last 3.3 m.
  The first sample within 7 m of the 6 is 6.99 m away at 3.6°, and no sample after it fails. The
  straight run hides him only when the 6 is 5.5 m away or less. So the "why curved" matches.
- Curve rule: (52, 53) is 2.40 m off the start–end line, on the 8's side. It passes.
- Facing: the bearing from our 10 to the 6 is −32.9°, and the page says about −35, so `sees`
  passes. The 6 → 4 lane is open, with our 10 5.00 m from it. Every pair is at least 5.0 m apart.
- **Timing (new).** The ball travels at 9–12 m/s and our 10 runs at 4.5–5.5 m/s, slowing to
  2.5 m/s over the last 2.5 m:
  - At 5.0 m/s with a 10 m/s ball, the 6 receives at 1.43 s and the 8 is hidden at 1.44 s. Our 10
    is then 7.6 m from the 6.
  - Over the whole range, the 8 is hidden between 0.29 s before and 0.40 s after the 6 receives.
    Only a slow 4.0 m/s run with a 12 m/s ball gives +0.60 s.
  - The 6 receives with his back to play from the 4, so he needs a touch (about 0.3–0.5 s) before
    he can play forward. The pass to the 8 is never on in time, and "hidden just after the 6
    receives" is true.
  - Under the old trigger (the run starts when the ball arrives), the gap was 1.3–1.6 s, so the
    `wrong_timing` beat really is wrong.
- Rules: `in_shadow`, `max_distance`, `min_distance`, `sees`, `lane_open` and `count_in_zone` are
  real rule types, and the example solution passes every one of them. The two script checks pass.

## Known errors
- 1 (straight run instead of a curve): ruled out by the first item on the Never list and the curve
  rule.
- 2 (a pass back to a teammate further from goal, who scores): on the Never list, and nobody scores
  in the scene.

## Decisions
1. Hide the forward pass and leave the back pass open: right for midfield, and the reward is clear.
2. End about 5 m away (2–6 m): right for the Introduction. It is a real press, it reads clearly on
   a phone, and the 8 is hidden.
3. "Press" in Georgian left to the Localizer: fine, and the glossary has პრესინგი.

## Kid words
They are unchanged and fine. The Georgian is natural football language.
