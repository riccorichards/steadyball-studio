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

### Passing into space
Choose **Pass into space** as what the child does, and tick the teammates who may run onto the ball. Click the pitch to set where the pass should go. The **race readout** shows who gets there first and by how many metres, and whether a defender can cut the pass out. Tick **Lofted pass** for a ball over the top, and set the **Longest pass** the child may aim. Useful rules: *Gets to the ball first*, *Pass is not cut out*, *Pass breaks a line*, *Pass in front of him* (so a pass to the feet fails).

### Dribbling
Choose **Dribble**. The player with the ball is the carrier. In **At the end of the carry** choose *Keep the ball*, *Pass to a teammate* (tick who) or *Pass into space*. On the pitch, press on the carrier and draw the carry; then click the teammate or the spot for the pass. The readout says whether he keeps the ball and how close the defenders get. Give the defender **Engages the ball carrier** in *Endings → Opponents react*: he covers the pass to the player you choose, steps out when the carrier gets close and tackles if the carrier keeps coming. Useful rules: *Keeps the ball*, *Draws the defender*, *Pass is not cut out*.

### Puzzles
In **Help level** choose *Guided practice*, *Challenge* or *Puzzle*. In a puzzle the child's player isn't highlighted and there is no hint button. Tick **Opponents react before the answer is judged** so moved players run and opponents follow for a moment before the rules judge (good for decoy runs). **Most players the child may move** limits how many of the ticked players can be moved.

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

- **The phone is the app itself:** the same puzzle screen, animations, live hints, sounds and scoring that children get. Play it with the mouse.
- Above the phone: the language (ქართული, English, Русский, Türkçe), the phone size, the sound, and **Restart**.
- Every Check shows its result at the bottom left, with the reason key of a wrong answer.
- Points and Energy show 0: nothing is saved in a test.
- Story lessons (section 7) have no puzzle in the app, so they still play in the Studio's own player on two phones.
- **Random child** drops 20 answers near your solution and lists how each is judged.

## 7. Story lessons (stages, director, hints)

Example: open **Open → Examples → “გაიხსენი, მიაწოდე გაჭრილს”** (`story-run-behind`).

**Stages.** The strip at the top shows `Stage 1 2 + Finale`.
- **+** adds a stage. It starts where the last stage's success ending finishes. Double-click a stage number to rename it; **✕** removes the open stage.
- In stage 2 and later you set the camera in Scene, but you don't move players there: they start where the stage before ended. To move them, edit that stage's success ending.
- Shirt numbers, roles and behaviours are shared by every stage.

**Director** (Intro and Endings, second bar of the timeline):
- **+ Camera**: whole pitch, task view, an area you draw, or follow a player.
- **+ Spotlight**: dims everything except an area or some players. It stays on into the task until another spotlight switches it off.
- **+ Pulse**: players glow.
- **+ Reveal**: shows an area. It stays for the task, which helps younger children.
- **+ Slow-mo** and **+ Caption** (a big word on screen).

Select a block to edit it on the right. **Draw** puts the area on the pitch. The yellow “Phone” frame shows what the child sees at the playhead.

**Opponents react** (Endings): set a follow speed (e.g. 4.5 m/s, so the runner gets in first). Tick **Also during the intro** if they should move before the freeze.

**Finale**: click **Finale** in the strip. Add a shot, **Slow-mo** and a close **Camera**. The victory card shows after it.

**Hints** (Task → Hints): add up to 5 levels. Each level has:
- the number of wrong tries before it shows;
- a text;
- optionally: show the target zones, glowing players, a spotlight (drawn), extra areas, or the answer as a moving ghost.

Every level used costs 25 % of the XP, never below 25 %. To see the hints, go to Play-test and pick **Start after N mistakes**.

**Play-test** plays the whole story. Tick **Only stage N** to practise one stage.

## Saving and sharing

- **Saving:** the Studio autosaves every 10 seconds to this browser. **Save** saves now (Ctrl+S).
- **Opening:**
  - **Open** lists saved lessons and the five examples.
  - **New** starts blank or from a template, and can save the current lesson as a template.
- **The app's puzzle files** (the ones with `"schemaVersion": 2`) open with **Import JSON** too:
  - Pick several at once (Ctrl+A in the folder), then walk through them with **◀ ▶** at the top. Your changes are saved in this browser when you move on.
  - The checker also runs the app's own checks. They show as **App check**.
  - **Export** gives the file back in the app's format. Only what you changed is different.
  - Live hints, drawings and the app's search details can't be edited here yet; they stay as they were. The app's question formats (tap the mistake, flash scan, pictures) can be played, but their Task tab is off.
- **Import JSON** opens any lesson file, including one written by an AI. Invalid parts are dropped or reset, and a note says what changed, so you can fix the rest in the editor.
- **Export** downloads the lesson JSON.
- **Undo / Redo:** Ctrl+Z and Ctrl+Shift+Z, 200 steps.
