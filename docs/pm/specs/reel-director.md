# Spec: Studio Reel Director (record, draw, explain, preview), phase by phase

> **How to use phase 5** (built 16 Dec 2026). `pnpm studio`, `/playbook.html`, open a reel.
> - **Vision** box: two new choices, **Series** (default `pitch-map`; it sets the page and the length
>   range) and **Accent** (default: the library's cyan).
> - **Make draft reel** (in the Vision box): saves the play and the director file, then runs
>   `pnpm draft-reel`, `pnpm check-cinematic` and a fast English render, showing each step in plain
>   words (the scripts' output under *Output*). The MP4 then plays on the page. Change a note, a tag,
>   the takes or their order and press it again. A check problem is shown in gold; the render still runs.
> - From a terminal: `pnpm draft-reel reels/<id>/director.json`, then
>   `pnpm check-cinematic reels/<id>/cinematic.json` and `pnpm render-cinematic reels/<id>/cinematic.json en --draft`.
>   The MP4 is `cinematic/pitch-map/renders/cinematic/<id>-draft-en.mp4` (the draft's id is `<id>-draft`,
>   so it never replaces a posted reel's render).
> - **The default format** (`packages/cinema/src/draft.ts`, numbers in `DRAFT`): the live open (topic and
>   hook question) with the first take already playing under it; the takes in the vision's order as one
>   play, a wrong take followed by another ending with the rewind into it; one beat per take and one per
>   note (at least 1.6 s; a note closer than that starts with the beat before), the note's words as the
>   caption. Tags: follow #N = `follow`, close-up = `push-in` on his spot, wide view = `establish`,
>   slow-mo = a slow motion from just before the note, freeze = a 1.2 s freeze, rewind to here = at the
>   take's end, back to the note and again in slow motion. No tag: a take starts on the play's camera, a
>   note keeps the camera. The takes' drawings come with them. Then the rule (what kids learn, as a card),
>   the ask (the hook again) and the end card. No voices, no AI.
> - **Words**: `copy.json` gets en from the vision and the notes (`notes.<note id>`); ka, ru and tr are the
>   en words marked `"_draft": true`. The words writer replaces them.
> - **Never over a hand-made file**: draft-reel marks what it writes `"_madeBy": "draft-reel"` and only
>   overwrites files with that mark. A `cinematic.json` or `copy.json` without it stays; the draft goes to
>   `cinematic.draft.json` / `copy.draft.json` next to it. To take a draft over by hand, delete `_madeBy`.
> - **Length**: check-cinematic doesn't hold a shot list marked `_madeBy: "draft-reel"` to its series'
>   length (the words and voices set it later); once `_madeBy` is deleted, the length counts again.
> - Engine: a `follow` shot on a beat with no play of its own follows a player of the play still on the
>   pitch from an earlier beat (compile and check).
>
> **Check-list for Ricco (phase 5)**
> 1. Open the play `half-space/sweet-spot`, open your reel (or a new id such as `half-space-02-test`), fill the vision.
> 2. Takes `wing`, then `half`. Add a note on `half` with `slow-mo` and `close-up on` #10, and one with `follow` #8.
> 3. Press **Make draft reel**: the three steps show, then the draft plays on the page (about 1-2 minutes).
> 4. Watch: the topic and the question over the first take, the rewind from `wing` into `half`, your notes as captions, the slow motion and the close-up on 10, the camera following 8, then the rule, the question and the end card.
> 5. Move a note, swap a tag, press the button again: the new draft plays.
> 6. On a reel that already has a hand-made `cinematic.json` (e.g. `half-space-01-sweet-spot`): the button leaves it as it was and writes `cinematic.draft.json`.

> **How to use phase 1** (built 16 Dec 2026). `pnpm studio`, then open `/playbook.html`.
> - **Quick start** (Start tab): `+ Their back four`, `+ Their back four + 2 midfielders`,
>   `+ Our front three` add the shape (a player with the same id moves to the shape's spot);
>   `⇆ Mirror` swaps left/right for the start and every take; `Copy the start from…` takes the
>   players and ball of another play.
> - **Record** a take as before. While recording, the other takes show as faint trails (red wrong,
>   green right) and their offside line is a faint gold dashed line.
> - **Timeline** under the pitch: `▶ Play` / `❚❚ Pause`, drag to scrub, the time to 0.1 s, the ball
>   events as ticks (blue pass, gold dribble, red shot); click a tick to jump there.
> - **Fix a run**: click its line or a point on the pitch (or its button under *Edit the take*).
>   Drag a point to move it; `◀ 0.5` `◀ 0.1` `0.1 ▶` `0.5 ▶` start it earlier or later; `slower` /
>   `faster` change only that run (10% a click); `Delete run`. Ball events have their own `Delete`.
> - **Undo / Redo**: Ctrl+Z / Ctrl+Y (or the buttons by Save). A drag is one step.
> - **Save** writes the file and runs `pnpm check-play`. A play saved with no edit stays as it was
>   on disk (no new date). The edits are pure functions in `packages/studio/src/playEdit.ts`.
>
> **Check-list for Ricco (phase 1)**
> 1. New play. Add their back four + 2 midfielders and our front three; add the ball next to a player.
> 2. Record the channels play: set the start, record `wrong` and `right`, and a third take with
>    `+ take` (e.g. `wide`; `start` is the start position, not a take name). Time it: under 5 minutes.
> 3. While recording `right`, see the faint trails of `wrong` and the offside line.
> 4. Play `right` on the timeline, pause, scrub back; the ticks sit on the pass and the shot.
> 5. Fix one run without recording again: drag a point, start it 0.5 s later, make it faster.
> 6. Delete a ball event, then Ctrl+Z (it comes back) and Ctrl+Y (it goes again).
> 7. Mirror the play, check it, then Ctrl+Z.
> 8. Save: check-play passes. Open `half-space/sweet-spot` and Save with no edit: the file is unchanged.

> **How to use phase 2** (built 16 Dec 2026). Open a take (not Start); the **Draw** tools are under
> *Edit the take*. A new drawing starts at the timeline's head and lasts 2 s, in the chosen colour.
> - **Space box**: `▭ Space box` and drag a rectangle, or `⬠ Space shape` and click the corners
>   (click the first corner, or `Done`, to close). To make it move with two players: select it, pick
>   the two players under *Pin between*, `Pin`; `Fix on the grass` undoes that.
> - **Offside line**: `⎯ Offside line` (follows their last outfield player); `Fix it here` / `Make it automatic`.
> - **Run arrow**: `➜ Run arrow` and drag a curve, or `Use this player's run…` (follows the recording, timed on the run).
> - **Pass line**: `⇢ Pass line`, choose straight / curve left / curve right, click the passer, then the spot.
> - **Spotlight** and **? Question**: pick the tool, click a player (tick *number tag* for the ring plus number).
> - **Label**: type 1-3 words, then click a spot.
> - **Colour**: the swatches (accent, red = wrong, green = right, the zone colours) set the next
>   drawing's colour and the selected one's.
> - **Select** a drawing on the pitch or in the list; **move** it by dragging; **times**: under the
>   timeline each drawing has a bar: drag its middle to slide it, an end to set in or out; **Delete**
>   (button or the Delete key); **Copy to take…**. Ctrl+Z / Ctrl+Y undo and redo all of it. Esc puts the tool down.
> - Saved as `takes.<name>.drawings[]`; `check-play` has a new line, **drawings** (on the pitch the
>   whole time, inside the take, its players there, a palette colour). The geometry and edits are
>   pure functions in `packages/cinema/src/drawings.ts`.
>
> **Check-list for Ricco (phase 2)**
> 1. Open `half-space/sweet-spot`, take `half`. Draw a space box between their 5 and their 4, then pin it to t5 and t4 and drag its bar to about 2-5 s; play: it moves with them.
> 2. Add the offside line; play: it follows their last defender. Fix it, then make it automatic again.
> 3. Draw a free run arrow, then add one with `Use this player's run…` on 10.
> 4. Add a curved pass line from 8 to a spot, a spotlight with the number tag on 10, a "?" on t8, and the label `sweet spot`.
> 5. Colour the free run arrow red and the recorded one green.
> 6. Drag two bars on the timeline (slide one, shorten one); scrub: each drawing shows only between its in and out.
> 7. Move the label, delete the "?", copy the label to `wing`; Ctrl+Z three times, then Ctrl+Y three times.
> 8. Save: check-play passes (the drawings line ✓). Open another play, open this one again: all seven kinds come back the same. *Done when* this is true.

> **How to use phase 3** (built 16 Dec 2026). A beat that plays a take (`"play": "<topic>/<name>#<take>"`,
> also in parts) now brings that take's drawings by itself, timed on the take's action seconds, so
> slow motion, a freeze and a rewind move them with the play.
> - **Keep only some:** on the beat (or the play object, or a part) `"drawings": false` (none), or
>   `"drawings": ["run1", 0]` (ids, or indexes from 0).
> - **Words:** a label's words are the copy key `labels.<its text, dashed>` ("sweet spot" ->
>   `labels.sweet-spot`); the words writer adds it to copy.json in ka, en, ru (and tr). To use
>   another key, or to put a plate on a space box: `"labels": {"label1": "halfspace", "box1": "space"}`.
> - **Look** (in the reel's `accent`, or the drawing's colour): space box = a zone of its own (edge
>   draws in 0.6 s, glow, breathes, moves with its two pinned players); offside line = bright line
>   with a glow across the whole pitch at their last outfield player; run arrow = green/accent curve
>   with a soft trail and a head, drawn just ahead of the runner (a free curve over 70% of its time,
>   at most 1.5 s); pass line = dashed; spotlight and "?" = the `spotlight` and `doubt` marks;
>   label = a plate like a zone label. Sizes are in one place: `DRAW_LOOK` in `packages/cinema/src/compile.ts`.
> - `pnpm check-cinematic` checks them (players in the play, words in every language, palette
>   colour, plates and "?" in the safe area and over no text, run-arrow heads and pass-line ends in
>   the safe area). make-cinematic's pre-check is now the same function (`preCheck`), and the "?"
>   bubble and a spotlight tag are checked against each other from when the frames show them.
> - Test reel: `pnpm check-cinematic packages/cinema/test/fixtures/reel-director/cinematic.json`,
>   `pnpm render-cinematic packages/cinema/test/fixtures/reel-director/cinematic.json en ka --draft`
>   (a test shot list may carry its own plays in `plays/` next to it).
>
> **Check-list for Ricco (phase 3)**: look at the frames in
> `cinematic/pitch-map/renders/cinematic/reel-director-test-frames/` (en and ka, at 1.2, 1.8, 2.8, 4.0, 6.5 s)
> or the two MP4s next to them, and say yes or no to each:
> 1. The space box: size, glow and the breathing (1.2 s, 1.8 s); its plate "SPACE".
> 2. The offside line: brightness and thickness; it slides with their last defender.
> 3. The run arrow (green): thickness, the trail, the head; it draws on as 10 runs, slower in the slow motion (2.8-6.5 s).
> 4. The pass line: dashed, curved (4.0 s, 6.5 s).
> 5. The spotlight with "10" and the "?" over their 6 (1.2 s).
> 6. The label plate "THE CHANNEL" / "არხი" (4.0 s, 6.5 s).
> 7. Then try it on a real reel: draw on a take in the Studio, play that take in a shot list, render a draft.

> **How to use phase 4** (built 16 Dec 2026). `pnpm studio`, `/playbook.html`.
> - **Reel**: type a reel id (or pick one of the `reels/` folders) and `Open reel` (or Enter). A reel
>   with a `reels/<id>/director.json` opens it and its play; a reel without one starts a new one on
>   the play on the pitch. Opening another play closes the reel (it belongs to one play).
> - **Vision** box (under Reel): topic, kids learn (one sentence), hook question, famous player
>   (optional), and **Takes, in order**: `+ take…` adds one, `◀ ▶` move it, `✕` leaves it out.
> - **Notes**: open a take; click a moment on the **Notes** lane under the timeline (or `+ Note at …`
>   in the panel), type what happens and why. Markers are numbered gold flags: drag one to move it,
>   click it to select it and jump there; `Delete note` or the Delete key.
> - **Camera tags** on the selected note (buttons): `slow-mo`, `freeze`, `rewind to here`, `wide view`;
>   `close-up on` / `follow` with *pick a player*. Close-up and wide view replace each other; press a
>   lit button to turn it off.
> - Ctrl+Z / Ctrl+Y undo and redo the play and the reel together (in a text box they undo the typing).
> - **Save** writes the play, then `reels/<id>/director.json`, and runs `pnpm check-director` on it
>   (shown under check-play). An unchanged file stays byte for byte. From a terminal:
>   `pnpm check-director reels/<id>/director.json`: the play and the takes exist, note times inside
>   their take (to its end plus the tail), tagged players in the play, the vision filled. The edits
>   and the check are pure functions in `packages/cinema/src/director.ts`; the schema is
>   `DirectorFileSchema` in `@pss/schema`.
>
> **Check-list for Ricco (phase 4)**
> 1. Open the play `half-space/sweet-spot`, type the reel id `half-space-01-sweet-spot`, `Open reel`: a new director file starts.
> 2. Fill the vision: topic, one sentence kids learn, the hook question, a famous player.
> 3. Set the takes to `wing`, then `half` (leave out `centre`; use `◀ ▶`).
> 4. Open take `half`, click the Notes lane at about 2.1 s and type "9 drops, 4 follows, space opens behind for 10".
> 5. Tag it `slow-mo` and `close-up on` #10; then press `wide view`: the close-up goes. Press `close-up on` again.
> 6. Add two more notes (one on `wing`), drag one marker to a new time, delete one, then Ctrl+Z (back) and Ctrl+Y (gone).
> 7. Save: check-director passes. Save again with no edit: `reels/half-space-01-sweet-spot/director.json` doesn't change.
> 8. Open another play, then type the reel id and `Open reel`: the vision, the take order, the notes and their tags come back. *Done when* this is true.

Owner: Engineer. Written by the PM, 16 Dec 2026. Status: **all five phases built.** Phase 1 accepted by Ricco 16 Dec 2026; phase 2 built (4441f1b); phase 3 built, waiting for his look at the frames; phase 4 built (dfaacb5: notes, camera tags, vision box, `check-director`); phase 5 built 16 Dec 2026 (`pnpm draft-reel`, "Make draft reel" and the preview in the Studio).
Builds on `playbook-recorder.md` (stages 1-2 built: `apps/studio/src/playbook.tsx`,
`playbook/plays/<topic>/<name>.json`, `pnpm check-play`). No AI in this spec. The script
assistant comes later, in its own spec.

## Why
On channels-01 the agents spent about 1M tokens: the Playbook writer and reviewer alone used
about 0.5M inventing a play in coordinates. Ricco is the football authority, and he wants to
**show** the reel: move the players, draw the space, the offside line and the runs, and write
what matters and when. Then the cinema library makes it cinematic. Every phase ends with Ricco
using it in the Studio and saying OK before the next phase starts.

## Rules for every phase
- Everything saved is data in the play file (or the reel's director file in phase 4), validated
  by `@pss/schema` and checked by `pnpm check-play`. The Studio never writes code or HTML.
- Old play files and every posted reel keep working (new fields are optional).
- Each phase ends with: tests, a short "how to use" block at the top of this spec, and a
  check-list for Ricco to try in the Studio.

---

## Phase 1: a recorder you can trust (timeline and editing)
Today a mistake means recording the whole take again.
- **Timeline** under the pitch for the open take: play/pause, scrub, time readout (0.1 s), the
  ball events shown as ticks (pass, dribble, shot).
- **Edit after recording:** select a player's run and drag a point of its path; make a run start
  later or earlier, or make it faster or slower (only that run); delete a run or a ball event;
  undo/redo (Ctrl+Z / Ctrl+Y).
- **Quick start:** shape presets (their back four, their back four plus two midfielders, our
  front three), mirror left/right, copy the start from another play.
- **Show while recording:** ghost trails of the other takes; the offside line as a faint guide.
- *Done when:* Ricco records the channels play (start, wrong, right) in under 5 minutes, fixes one
  run without re-recording, and `check-play` passes.

## Phase 2: drawing tools (in the Studio, saved in the take)
A tool bar with these drawings. Each one belongs to a take, has an **in and out time** (set on
the timeline by dragging its bar), and a colour from a short palette: the reel's accent, the
zone colours, red for wrong, green for right.
| Tool | What Ricco does | Options |
|---|---|---|
| **Space box** | drag a rectangle, or click points for a shape | fixed on the grass, or **pinned between players** (e.g. between their 5 and their 2), so it moves with them |
| **Offside line** | click "offside line" | follows their last outfield player automatically, or fixed |
| **Run arrow** | draw a curve by dragging | free curve, or "use this player's run", which takes the path from the recording |
| **Pass line** | click from player to spot | straight or curved, dashed |
| **Spotlight** | click a player | ring, ring plus number tag |
| **Question mark** | click a player | the "?" bubble |
| **Label** | click a spot and type | short text (1-3 words); it becomes a copy key later |
- Select, move, delete and copy drawings to another take.
- Saved as `takes.<name>.drawings[]` in the play file; `check-play` checks each one: in the
  pitch, times inside the take, pinned players exist.
- In the Studio they show as simple flat drawings. The cinematic look comes in phase 3.
- *Done when:* Ricco draws all seven kinds on a recorded take, saves, reloads, and they come back
  the same.

## Phase 3: the reel renders the drawings (the cinematic look)
- A shot list that plays a take (`"play": "<topic>/<name>#right"`) brings its drawings
  automatically. A beat can switch them off (`"drawings": false`) or keep only some.
- The cinematic style of each kind, in the reel's accent colour:
  - **space box:** a glowing zone; the edge draws itself in, then it breathes, with a label plate;
  - **offside line:** a bright line across the pitch that moves with their last defender;
  - **run arrow:** a curved arrow that draws on along the grass as the player runs, with a soft
    trail;
  - **pass line:** a dashed line;
  - **spotlight and question mark:** the existing `spotlight` and `doubt` marks;
  - **label:** a plate, like a zone label.
- `check-cinematic` covers them: safe area and no overlap, in every language.
- *Done when:* a test reel from one recorded play shows every kind. Frames are rendered for Ricco,
  and he approves the look (the size of the boxes, the thickness of the arrows, the glow).

## Phase 4: notes, camera tags and the vision box
- **Timed notes** on the timeline: Ricco clicks a moment and types what happens and why, e.g. at
  2.1 s "9 drops, 4 follows, space opens behind for 10".
- **Camera tags** on a note (buttons, not typing): *slow-mo*, *freeze*, *close-up on #N*,
  *follow #N*, *wide view*, *rewind to here*.
- **Vision box** for the reel: topic (title), what kids should learn (one sentence), the hook
  question, a famous player (optional), and which takes to use in which order (e.g. wrong, then
  right).
- Saved as `reels/<id>/director.json` (vision, take order, notes and tags; it references the
  play file).
- *Done when:* Ricco fills a director file for a reel in the Studio, and it validates.

## Phase 5: "Make draft reel" (no AI) and preview in the Studio
- A button in the Studio. A script turns the director file into a first `cinematic.json`, using one
  default format:
  - the live open (topic, hook question);
  - one beat per note, timed from the notes;
  - the camera from the tags (no tag: a sensible default per beat);
  - the drawings at their times;
  - the rule and question beats;
  - the end card.
- The note texts go in as the on-screen captions (placeholders for the words writer), and there
  are no voices yet. It renders a **draft preview** (fast, low quality) that plays inside the
  Studio.
- Ricco can retime a beat or change a tag and press the button again.
- *Done when:* Ricco goes from an empty pitch to a watchable draft reel in the Studio without any
  agent. After that, the team only writes the words (en, ka, ru; Gemini for tr), records the voices
  and renders the final version.

---

## Not in this spec
The AI script assistant, puzzle generation, recording from video, and changes to the lesson app.
