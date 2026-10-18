# Building a lesson in the Studio

Run `pnpm studio` and open the address it prints (a laptop screen, 1024 px or wider).

The screen has four parts:
- **Left:** the editor for the current mode.
- **Centre:** the pitch.
- **Right:** the inspector for whatever is selected, with the live checker below it.
- **Bottom:** the timeline, in the Intro and Endings modes.

The checker re-runs after every change. Click any problem to jump to it. Export stays blocked until there are no red problems.

## 1. Scene

1. **Players:**
   - Use **+ Our player**, **+ Opponent** or the keeper buttons, then click the pitch to place each player.
   - Players snap to landmarks within 1.5 m (penalty spot, half-space lines, box edge…). Hold **Alt** to place freely.
   - Drag a player to move them; drag the yellow handle to turn their body.
   - Select a player to set their shirt number, role, team and goalkeeper status, and to mark them as **the child's player**.
2. **Ball:** choose who has it under **Ball with**.
3. **Camera:** **Draw camera** sets what the phone shows. The panel tells you whether it is zoomed in enough for the task (8 px per metre for dragging, 5 for tapping). **Fit to players** does it for you.
4. **Overlays:** **Show on the pitch** draws areas such as the offside line, between the lines, a cover shadow or the half-spaces.

## 2. Intro

1. Press **● Record** and drag players while the clock runs, then **Stop**. Each drag becomes a straight move or a curved run.
2. Add passes, shots, presses and the offside flag from the timeline bar. A pass goes from whoever has the ball at that moment to the selected player.
3. Drag blocks to retime them, and drag their right edge to make them longer. Click a block to edit it on the right.
4. Keep the intro to about 1.5 seconds.

## 3. Task

1. **What the child does:** move a player, draw a run, tap the passes, choose a spot, or tap the answer.
2. Tick the players the child can move. For drags you can also:
   - allow body turning;
   - draw where drops are allowed.
3. **Demonstrate the answer** on the pitch, the way the child would. For a drag, the heatmap then shows where answers count:
   - green = correct;
   - amber = almost;
   - red = wrong.
4. **Forgiveness** (1–3 m) widens the amber band.
5. **Rules:** **+ Add rule** picks from the toolbox. Each rule's card has its settings, its reason key (which picks the fail message) and whether it is a must or a bonus. Order matters: the first failing rule chooses the message.

## 4. Endings

- **Endings to set up:**
  - **Success** starts from your demonstrated answer.
  - **Any wrong answer** covers every failure.
  - You can give a single reason its own ending.
- Add the **Child's answer** block to replay what the child did (their run, their passes) before the rest.
- **Opponents react:** make a defender follow, press, hold the line or cover a zone during the ending.

## 5. Texts

- Georgian is required; English is optional.
- **Task:** one short sentence, up to 60 characters.
- **Fail messages:** say what went wrong in football words, up to 90 characters.
- **Lesson details:** topic, level, ages, difficulty, XP, time limit, status and id.

## 6. Play-test

- The real player runs on a small and a large phone. Play it with the mouse.
- Each phone shows its layout check (overlapping text, hidden players, small buttons).
- **Random child** drops 20 answers near your solution and lists how each is judged.

## Saving and sharing

- **Saving:** the Studio autosaves every 10 seconds to this browser. **Save** saves now (Ctrl+S).
- **Opening:**
  - **Open** lists saved lessons and the five examples.
  - **New** starts blank or from a template, and can save the current lesson as a template.
- **Import JSON** opens any lesson file, including one written by an AI. Invalid parts are dropped or reset, and a note says what changed, so you can fix the rest in the editor.
- **Export** downloads the lesson JSON for SteadyBall.
- **Undo / Redo:** Ctrl+Z and Ctrl+Shift+Z, 200 steps.
