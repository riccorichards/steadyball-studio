# Spec: the Studio as one library for both kinds of reel

Owner: Engineer. Written by the product manager, 9 December 2026. Priority 1.
Status: **plan, waiting for Ricco's OK.** Nothing is built until he says go.

## Why
We make two kinds of reel:
- **Lesson reels.** They use the app's look. One `lesson.json` per reel goes into one engine, `packages/reels`.
- **Cinematic reels**, the Pitch Map series. They have a 3D camera, zone colours, slow motion and a voice. The trailer got 7k views and 39 new followers. Reel 2 has passed and is posted.

Lesson reels already follow rule 1: one engine, no code per reel. Cinematic reels don't. Each one
has about 190 lines of hand-written choreography (`cinematic/pitch-map/compositions/<id>/stage.html`):
- camera keys;
- when each zone lights up;
- above all, every player and ball path, worked out by hand for each pass, touch and rewind.

Writing that code is most of the cost of a cinematic reel.

Ricco's goal (9 Dec): "pay now ... to create such reel machine and then just use cheapest JSON file
to generate a tons of reels." The Studio becomes the **library** and each reel is a small JSON file.

## Decision (PM)
1. **One library, two kinds of reel file.**
   - `lesson.json` stays exactly as it is.
   - A new `cinematic.json` (the **shot list**) describes a cinematic reel as beats.
   - Both read from the same library: zones, plays, brand blocks and voice.
2. **The approved look is kept by moving its code, not redrawing it.**
   - `cinematic/pitch-map/assets/pitch-map.js` is a pure function of time. It moves into the repo as a package, `packages/cinema`, in TypeScript, with the same maths and the same colours.
   - The Studio previews it in the browser.
   - The render keeps using HyperFrames, which already makes the approved MP4s. The Studio's local runner starts the render, as it does for lesson MP4s now.
   - Changing the renderer is not part of this spec.
3. **Plays are data, not code.** A play is:
   - the players' start spots;
   - their runs;
   - ball events: pass A→B, dribble, touch, shot, save.

   The engine works out the ball's path from the events, so no beat writes ball maths again. Plays come from three places:
   - (a) the movements on an approved playbook page (`zones.js` today);
   - (b) **recordings from the Studio's Playbook mode** (backlog #3);
   - (c) plays written by hand in the same JSON.

   This is where the two directions meet. One recording becomes a lesson reel's scene and a slow-motion beat in a cinematic reel.
4. **A missing block is built once, in the library.**
   - When a reel needs something the library doesn't have (a shot, an effect), the shot-list writer files a request.
   - The PM routes it to the Engineer, who adds it to the library for every later reel.
   - No reel ever gets its own code again.

## The library (what moves in, from the trailer and reel 2)
| Family | Blocks |
|---|---|
| Camera shots | `establish` (high, whole pitch); `sweep` (low to high along the pitch); `push-in` on a zone; `low-angle` behind a goal; `top-down` hold (to read a rule); `orbit`; `follow` a player; `pull-back` (the ask). Each has a target (zone, play or spot), a yaw, a duration and an optional `hold` |
| Zones | Every zone and edge on an approved page, with its colour. Actions: `light`, `halo`, `label`, `dim`, `off`, `outline`. The page's rules are applied by the engine: about 35% fill, red is never a zone colour, and no thirds are drawn under Zone 14 or the golden zone |
| Plays | Named plays (above). Players are shown in kits (home, away, keeper), with trails and pass lines (dashed white, or the zone colour) |
| Time | `slowmo` window (speed), `rewind` (play back to a moment), `freeze` |
| Marks | `ring` (red: the loss), `tick` (green: the right way), a word painted on the grass, a line drawn along the grass, `?` (the mystery zone) |
| Brand | `hook` (logo and slogan, ka/en/ru), `endcard`, `next-part` tease |
| Words | Title bar, rule frame and captions. Every text is a key into the reel's `copy.json` in ka/en/ru, never written in the shot list |
| Voice | One voice line per beat, from `copy.json`, with a `style`: `calm` (today's) or `lively` (hooks and shouts; this needs the voice-style option, stage 5) |

## The shot-list format (sketch; the Engineer fixes the details in the schema)
```json
{
  "kind": "cinematic",
  "id": "pitch-map-03-lanes-attack",
  "series": "pitch-map",
  "page": "playbook/pitch-map.md",
  "copy": "copy.json",
  "beats": [
    { "id": "hook", "d": 3.5, "brand": "hook",
      "shot": { "type": "sweep", "from": "our-goal", "to": "middle" },
      "voice": { "line": "hook", "style": "lively" }, "title": "hook" },
    { "id": "half-space", "d": 6,
      "shot": { "type": "push-in", "on": "half-space-left", "yaw": -30 },
      "zones": [{ "id": "half-space-left", "do": "light", "label": "halfSpace" }],
      "play": { "id": "pitch-map/half-space", "slowmo": { "at": 2.0, "for": 1.5, "speed": 0.35 } },
      "voice": { "line": "halfSpace" }, "caption": "halfSpace" },
    { "id": "ask", "d": 4, "shot": { "type": "pull-back" }, "brand": "next-part", "caption": "ask" }
  ]
}
```
Beat times follow from the durations. The voice files are measured, and a beat that is shorter than its
voice line is an error, not a cut.

## The check (`pnpm check-cinematic <cinematic.json>`)
It fails when:
- the file doesn't match the schema;
- a zone, play, shot or copy key doesn't exist in the library or in `copy.json`, in every language;
- a beat is shorter than its voice line, in any language;
- a text or a key drawing leaves the social safe area. It uses the same profiles as `--target social` (`platform-targets.md`);
- a page rule is broken: a red zone, or thirds drawn under Zone 14 or the golden zone;
- the reel is longer than its series allows (Pitch Map: 35–45 s).

Like `check-reel`, every failure names the beat, the time and the element, and the exit code is non-zero.

## The Studio
- **Reels page** (`apps/studio/src/reels.tsx`) lists both kinds. It has the same "Create MP4" button, the same per-language ticks and the same voice step.
- **Cinematic preview.** Open a shot list, scrub the timeline, and step beat by beat in any language.
- **Library page.** Browse zones, plays, shots and effects, each with a short preview. This is how Ricco and the team see what already exists before asking for something new.
- **Playbook mode** (backlog #3, its own spec). Record a scenario, the wrong way and the right way, and save them as plays in the library. Later the preview can also set a beat's camera by dragging it, then save it to the JSON. That is not part of the first stages.

## Stages (each one is checked by the PM before the next starts)
The approved reels are the test, not new videos: they are posted and are not posted again.
Ricco's call (9 Dec): rebuild only **the key moments**, not the whole reels. Together they
use every block in the library table above.

1. **Move the scene in.** `packages/cinema` (the scene in TypeScript), the shot-list schema and the
   check. Plays and ball events go in as data. Then rebuild these **trailer moments** from one
   `cinematic.json` (`reels/pitch-map-01-trailer/cinematic.json`):
   - the hook, 0–3.4 s: brand block, the mystery zone already glowing;
   - the thirds, 3.45–8.55 s: the sweep up, the three colours lit in turn;
   - the half-space, 12.7–16.95 s: push-in, a diagonal pass into the box, slow motion;
   - the stop, 29.6–34.8 s: Zone 14 in orange with the big "?";
   - the end card.

   *Done when:* the rendered moments match the approved MP4 side by side, at the start, middle and end
   of each moment, in ka, en and ru. Any visible difference is a fail. If the scene moved in unchanged,
   only the beat times may shift.
2. **Rewind, wrong/right, rule frame, keepers.** Rebuild these **reel 2 moments**
   (`reels/pitch-map-02-thirds/cinematic.json`):
   - the build-up, 9.2–18.95 s: (a) the wrong way in slow motion with the red ring, the rewind, then (b) the right way;
   - the finishing, 26.0–32.95 s: their goalkeeper dives too late;
   - the rule, 33.0–41.6 s: all three thirds lit, one word on each, a top-down hold.

   *Done when:* they match the approved MP4 in the same way. The old per-reel code
   (`compositions/<id>/`) stays in git history. Once the PM accepts this stage, it is deleted from
   the working tree, and from then on reels are made only from JSON.
3. **Studio pages.** The Reels page covers both kinds, with the cinematic preview and the Library page.
   *Done when:* Ricco can open reel 2 in the Studio, scrub it and press Create MP4.
4. **Playbook mode** (#3). Recordings are saved as plays.
   *Done when:* one recorded play is used in a lesson reel and in a cinematic beat.
5. **Voice style `lively`** in `scripts/voice.ts`, for hooks and shouts.
   *Done when:* reel 2's hook ("Dribble! Don't dribble!") is voiced lively in ka, en and ru. **This uses paid Gemini calls** (a few test lines per language).

Stages 1–3 use the voice files we already have and make no paid calls.

## What changes in the team (`docs/reel-team.md`, the PM edits it after stage 2)
- The **Motion designer** becomes the **shot-list writer**. It writes only `cinematic.json`, from the brief and `copy.json`, and runs `check-cinematic`. It moves to a cheaper model, as do the other routine roles.
- A block the library lacks goes to the Engineer as a request (`reels/<id>/library-request.md`), never as code in the reel.
- The Tactics designer and the shot-list writer can both start from a recorded play.

## Not in this spec
- Music, which waits for Ricco's call.
- A new renderer.
- The creative post-copy role (#12).
- Changes inside `vendor/steadyball`. The app doesn't need any of this.
