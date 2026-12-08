# Spec: the checker learns platforms (`--target`)

Owner: Engineer. Written by the product manager, 8 December 2026. Priority 1.

## Why
A reel is posted to TikTok, Instagram/Facebook Reels and YouTube Shorts; the same lesson also
plays inside the SteadyBall app. The platforms put their buttons, username, description and
progress bar in slightly different places, and the app has none of them. Today the only check is
the caption line at y 1440 (E320), and only for captions: Critic round 1 of `cover-shadow-d1`
found the shadow cone, the reel's key drawing, drawn down to y 1890, under Instagram's UI.
Ricco watches the reel now, and he must not be the one catching layout problems.

## Decision (PM)
The layouts differ, but we post **one MP4 to all three platforms**. So:
- Each platform is a **profile** (data, not code): the rectangles its UI covers on a 1080x1920
  frame, top, bottom and right side. Profiles: `tiktok`, `reels` (Instagram and Facebook),
  `shorts`.
- `--target social` (the default for reels) checks against **all three at once**: the area that is
  safe on every platform. `--target tiktok` (or `reels`, `shorts`) checks one, for the day we
  render per platform.
- `--target app` checks the lesson as the app plays it: the app's rules only, none of the social
  ones (no UI overlays, its own frame and look).
- The existing E320 caption line stays the caption limit where it is stricter than the profile.

## What is checked (social targets)
On every frame of the planned reel (`packages/reels` plan, the same layout the renderer uses):
1. Captions, titles, answers, tags: fully inside the safe area.
2. **Key drawings**: shadows, lanes, arrows, highlights, the ball, and the players the beat is
   about: inside the safe area. A drawing may run under the UI only if it is not what the beat is
   about (e.g. pitch lines).
3. Nothing the beat is about is covered by a caption, title or answer box (Critic round 1: the
   answer boxes hid our 10 during the question; the ka subtitle covered the 4's badge).
4. The end card (logo, slogan, CTA) is inside the safe area.

Every failure names the beat, the time, the element, the platform whose UI covers it, and the
pixels. Exit code non-zero on any failure, so `/reel` stops before the Producer.

## Profiles
Research the current UI of each platform on a 1080x1920 frame (official creative specs first;
creator guides agree on roughly 900x1400 centred as safe on all three, with platform figures
around 900x1492 TikTok, 996x1400 Reels, 984x1500 Shorts). Put each profile in one data file with
its source and date, so the PM can update it without code.

## Where
This repo's checker (`packages/checker`), run as `pnpm check-reel <lesson.json> [--target …]`.
Don't change the app's validator in `vendor/steadyball`: the app doesn't need social rules.

## Done when
- `pnpm check-reel reels/cover-shadow-d1/lesson.json --target social` reports the shadow-cone
  problem of Critic round 1 if it is still there, and nothing that isn't a real problem.
- `--target app` passes the same lesson with no social rules.
- Tests for each rule, with a lesson that breaks it.
- `docs/reel-team.md`'s Tactics designer and `/reel` name the command (the PM edits the doc; you
  tell the PM the exact command).
