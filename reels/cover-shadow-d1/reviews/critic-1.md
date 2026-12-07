REJECT

# Critic review 1: cover-shadow-d1

Watched: `out/cover-shadow-d1/cover-shadow-d1.{en,ka,ru}.mp4` (en 52.7 s, ka 53.4 s, ru 52.6 s, 1080x1920).
Frames: `reels/cover-shadow-d1/frames/` (en-hook at 10 fps for 0-1.5 s, en at 2 fps, ka and ru at 1 fps).
Frame numbers map to time as en-N = (N-1)/2 s, ka-N / ru-N = (N-1) s. No `decisions.md` exists.

## What passes

- **2. The play.** It follows the playbook's Introduction. Four players only (their 4, 6 and 8, our 10), in midfield, with no goalkeeper or back line. The wrong way is a straight run at the 6, and the ball goes past him to the 8 (en-023 to en-037, 11-18 s). On the right way the 10 curves while the 4-to-6 ball is travelling (en-065 to en-068). He arrives on the 6-8 line a few metres from the 6, on the 8's side, facing him, with the 8 inside the shadow and the 6-8 lane drawn as blocked (en-076, 37.5 s). The 6 then plays back to the 4 (en-081 to en-088), and nobody scores. Nothing on the Never list happens. A coach would say "that's right".
- **3. Captions.** Every caption fits its box in all three languages, and so do the wrapped ka and ru answers (ka-026, ru-028). The key word lights while its line is on screen: shadow, 8, straight, Again, shadow, back, shadow in en, and the same words in ka and ru.
- **5. The end.** The real mark (it matches `apps/mobile/assets/brand/mark.svg`), "SteadyBall", the slogan and the `reel.cta` text in each language: en "Think one pass ahead." + "Join this week's league in SteadyBall" + "link in bio" (en-100); ka "იფიქრე ერთი პასით წინ." + "შემოგვიერთდი კვირის ლიგაში SteadyBall-ზე" + "ბმული პროფილშია" (ka-050); ru "Думай на пас вперёд." + "Вступай в лигу этой недели в SteadyBall" + "ссылка в профиле" (ru-050).
- **6. Known errors.** Neither appears. The run is curved, there is no goal and no goalkeeper, and nobody passes back for a teammate to score.
- **7. Languages.** ka and ru carry every title, caption, answer and end-card line. Nothing is cut off or missing. One small overlap in ka is listed below.

## Problems (must fix)

### 1. Hook: nothing in the first 1.5 s makes a kid stop (Hook writer)
- **Item:** 1. **Language:** all three (seen in en, and ka-001/ru-001 are the same picture).
- **Time:** 0.0-1.5 s. **Frames:** `en-hook-01.png` to `en-hook-15.png`, `en-001.png` to `en-004.png`.
- **What is wrong:** the opening is a still. The headline "A PASS CAN'T GO THROUGH YOUR SHADOW." sits over four tiny players who don't move, and the ball sits at the 4's feet. The only drawing is a big teal shadow cone behind the 10, and it falls on empty grass. It blocks no pass and hides nobody, so the picture doesn't show what the headline claims. The hook line "Watch your *shadow* block a pass." first appears at 2.0 s (en-005), after the window. The first thing that moves is at about 5 s. A 9-13-year-old scrolling past sees a static diagram.
- **Fix direction:** open on a moment that proves the claim from frame 1. For example, show the payoff: the 8 tagged HIDDEN in the 10's shadow and the 6-8 lane struck through. Or start with motion: the ball already rolling and the 10 already curving. Have the hook line on screen by 0.5 s. If the lesson JSON can't start a reel on the payoff or on motion, that part goes to the **engine**.

### 2. Safe zone: the hook's key drawing sits in the bottom band (engine)
- **Item:** 4. **Language:** all three.
- **Time:** 0.0-5.5 s (en-hook-01 to en-012), again 32.0-33.0 s (en-065, en-066) and 44.0-45.5 s (en-089 to en-092). The same moments in ka and ru: ka-001 to ka-005, ka-033, ka-046; ru-001 to ru-005, ru-033, ru-046.
- **Frames:** `en-hook-01.png` (the clearest), `en-065.png`, `en-090.png`.
- **What is wrong:** every caption ends at y 1440, which is correct. But the shadow cone, the one key drawing of the reel, runs down to about y 1890 in the opening and to about y 1700-1800 at the start of "Curve your run" and "The rule". In the opening, more than half of the cone is below the y 1440 line, where Instagram and TikTok put the username, the description and the buttons. That is exactly the drawing the hook depends on.
- **Fix direction:** clip or shorten the drawn shadow, or frame the camera so the cone stays above y 1440. The lesson JSON can't control this, so it goes to Ricco.

## Notes (not blocking, all engine)

- **Lone last word on caption lines (en, item 3).** "pass." is alone on the second line (en-005 to en-010, 2.0-4.5 s), and "8." is alone on the third line (en-023 to en-037, 11.0-18.0 s, `en-030.png`). The captions are still readable, but they look unbalanced on a phone. Line balancing in the caption box would fix both.
- **ka subtitle covers a player's badge (item 7).** In "რკალით გაიქეცი." the subtitle "ბურთი, შენ, მათი მე-8 ერთ ხაზზე" is drawn over the 4's number badge (ka-034 to ka-040, about 33-39 s, `frames/sheets/ka-037-crop.png`). In en and ru the shorter title leaves the subtitle clear of the 4.
- **The answer boxes hide our 10 during the question (all languages).** Answer A covers the 10's body and only his yellow badge shows (en-047 to en-063, 23-31 s; ka-024 to ka-032; ru-024 to ru-032). The kid is asked how the 10 should run while the 10 is hidden.

## Owners

Hook writer (problem 1; engine if the JSON can't open on the payoff or on motion); engine (problem 2 and all notes).
