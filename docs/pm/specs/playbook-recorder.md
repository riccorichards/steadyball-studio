# Spec: Playbook mode, Ricco records the plays

> **How to record a play (Ricco).** Run `pnpm studio`, open **http://localhost:5173/playbook.html**.
> 1. Type the play's name top right (`topic/name`, e.g. `half-space/cut-back`); pick the zone it teaches.
> 2. **start** tab: + Home, + Away, keepers, + Ball. Drag them into place; click a player to set his shirt number.
> 3. **wrong** tab: ● Record, then drag. Drag a player = run. Drag the ball onto a player = pass, onto their goal = shot,
>    onto grass = pass into space. Drag the player who has the ball = dribble. Stop. ▶ Play to watch it back.
> 4. **right** tab: the same. Every take starts from the start. Record again to redo; the Speed slider slows or speeds it.
>    Add W/C/H-style takes with "+ take".
> 5. **Save**: writes `playbook/plays/<topic>/<name>.json` and shows `pnpm check-play`'s result (yellow = a warning you may accept).
> 6. In a shot list: `"play": "half-space/cut-back#right"` (or in a part: `{ "play": "…#wrong", "at": 0.2 }`).

Owner: Engineer. Written by the PM, 10 Dec 2026. Stage 4 of `studio-library.md`, backlog #3.
Status: **approved by Ricco 11 Dec 2026; stages 1-2 in progress (Engineer).**

## Why
Every reel's football (the start, the wrong way, the right way) is now invented by the Playbook
writer, then measured by the Playbook reviewer. That is 80–130k tokens a reel and two or three
rounds. Ricco is the football authority: he can show a play in a minute by dragging players.
Recording replaces both agents. Only a script checks the numbers.

## What exists
- `packages/studio/src/recorder.ts` turns drags into timeline steps: straight moves or smoothed runs
  (RDP 0.8 m, Catmull-Rom). It is used today for lesson intros and endings.
- The cinema library already plays **plays as data**: players, runs and ball events (pass,
  dribble, touch, shot, save), with the ball path computed by the engine (`packages/cinema`).

## What Ricco does (the whole flow)
1. In the Studio, open **Playbook** and pick or name a play, e.g. `half-space/cut-back`.
2. **Set the start.** Place our players and theirs on a 105 × 68 m pitch. Lanes, thirds, the box
   and the zone being taught are drawn faintly, so he sees where each player stands. Shirt numbers
   and kits come with each player; there's also the ball and the keepers.
3. **Record a take:** press Record. The clock runs, and he drags players. **To pass, he drags the
   ball from one player to another.** Dropping it on a player is a pass; dragging it with a player
   is a dribble; dropping it on the goal is a shot. Release, then Stop.
4. Takes: **start** (the shared position), **wrong**, **right**, and optional **extra** takes
   (W/C/H-style routes). Each take starts from the same start position. Re-record any take; a slider
   slows or speeds the whole take afterwards.
5. **Save.** The Studio writes `playbook/plays/<topic>/<name>.json`.

## What is saved (one file per play)
- `start`: every player with id, team (`home`/`away`), shirt number, kit and spot in metres (mx
  from the left touchline, my from our goal line, we attack up, as on the page).
- `takes.<name>`: runs per player (time and path), and ball events with times (`pass from → to`,
  `dribble`, `shot`, `save`). These are **in the cinema library's play format**, so a shot list
  uses a take directly: `"play": "half-space/cut-back#right"`.
- `meta`: who recorded it and the date, plus the zone it teaches.

## The check, instead of the Playbook reviewer
`pnpm check-play playbook/plays/<topic>/<name>.json` fails when:
- a run is faster than kid speed (more than about 5.5 m/s), or a pass is outside 6–14 m/s, as a
  warning that Ricco can accept;
- a player stands within 0.5 m of a lane edge at a key moment, so the viewer can't tell his lane;
- the take's **rules** don't hold. Rules are optional lines in the same file (`count_in_zone`,
  `lane_open`, `in_shadow`, `gap_width`, `min_distance`, `max_distance`), checked at the times
  named. The **right** take must pass them all, and the **wrong** take must fail at least one;
- the play would leave the 9:16 social safe area from its suggested camera. This uses the same
  check as `check-cinematic`.

## What the team does then
- The **Playbook writer** only writes the words around a recording: what it shows and why the
  wrong way is wrong, in kid words. That's a short page entry, and it's optional.
- The **Playbook reviewer** is retired for recorded plays.
- The **shot-list writer** references the takes by name and never copies metres again.

## Stages
1. Data and check: the play file format, `check-play`, and the cinema library loading a play
   file by name. *Done when:* reel 1's W/C/H, rewritten as one play file, renders the same.
2. Studio Playbook mode: the start editor, recording takes (players and ball), save.
   *Done when:* Ricco records a 2-take play in under 5 minutes, and it renders in a shot list.
3. Polish, only if Ricco asks: editing a single run after recording, and a time slider per take.

## Not in this spec
Recording from video. AI reading a recording. Lesson (app) playback of play files; that comes
later and reuses the same format.
