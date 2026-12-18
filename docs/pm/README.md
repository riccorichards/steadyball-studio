# Product manager's notebook

The head product manager of the reel team (Claude, the one Ricco talks to) keeps this file so any
new chat picks up where the last one stopped. Read it, then `docs/reel-team.md`, before any team
work. Newest first in each section. Ricco's words are quoted where they set a rule.

## Status (update at the end of every session)
- **18 Dec 2026.** New format agreed with Ricco: `docs/reel-format.md` ("One Pass Ahead"). The
  data: `pitch-map-02-thirds` (no title card) kept 51 % at 5 s and got 28k views, 235 saves, 134
  followers; `create-space-01` (live open) kept about 10 %. Engineer spec written,
  `specs/one-pass-ahead.md` (cold open, brand chip, freeze with options, storyteller voice, close-up
  checks). Next: the Engineer builds it, then `create-space-02` is the first reel in the format
  (feedback in `reels/create-space-01/feedback-1.md`).
- **11 Dec 2026.** Brand open built (09b8b87; spec `specs/brand-open.md`): still 1.5 s card, corner
  logo, slogan spoken on the end card. Half-space part 1 remade with it and `box-to-box-01` made
  (new page `playbook/box-to-box.md`, series `box-to-box` 40-50 s, 0f3e302); both rendered in ka/en/ru/tr,
  waiting for Ricco to watch.
- **9 Dec 2026 (later).** Reel 2 (`pitch-map-02-thirds`) passes and is posted. The trailer: 7k views,
  +39 followers; Ricco has 30 reels posted. The plan to make the Studio one library for both kinds of
  reel is written (`specs/studio-library.md`) and waits for Ricco's OK; nothing is built.
- **9 Dec 2026.** Pitch Map series agreed (10 cinematic reels, before the content plan); its pilot
  plan waits for Ricco's OK. Recorded plays decided (see the log): Ricco records each level's play in the
  Studio. Docs updated only; nothing built yet. The spec `specs/playbook-recorder.md` is the next
  step when Ricco says go. Now: Ricco and the PM discuss the next 10 reel ideas (he brings the topics).
- **8 Dec 2026.** `cover-shadow-d1` is finished: Ricco approved it and posted it. The pilot is done.
- **Next reel:** comes from the content plan. The Content strategist is writing
  `marketing/content-plan.md` (approved by Ricco); he approves the plan, then picks the topic.
- **Engineer:** platform targets (`06cd725`) and the team dashboard (`7fb8515`) are built and
  accepted by the PM, and so is `specs/no-cover.md` (`fc5ea53`): the pilot passes `check-reel`
  clean in all three languages. The team is ready for the next reel.

## Backlog
| # | Item | Owner | State |
| --- | --- | --- | --- |
| 1 | Checker platform targets: `pnpm check-reel <lesson> --target social/tiktok/reels/shorts/app` | Engineer | done, accepted |
| 2 | Team dashboard: `pnpm team-stats`, Studio `/team.html` | Engineer | done, accepted |
| 7 | No text over the beat's players (`specs/no-cover.md`) | Engineer | done, accepted |
| 8 | Camera framing: the play sits in the middle third, the bottom ~quarter of the frame is empty grass, so text shrinks instead of the play moving. Frame the cast to use the height. Submodule work | Engineer | idea, after the next reel |
| 9 | Content plan, 10-20 reels (`marketing/content-plan.md`) | Content strategist | in progress |
| 10 | `split` format: render a question-only cut and an answer cut | Engineer | spec + Ricco's OK when the first split reel is due |
| 11 | App pocket drawing follows `playbook/pitch-map.md`: cyan (not gold), closed below 4 x 4 m (now opens from 2 m deep) | Engineer | from pitch-map review; spec waits for Ricco's OK |
| 12 | Post copy needs much more creativity (Ricco 9 Dec: "I don't like it" on the trailer's post); a new creative role for post copy, later | PM (design the role) | later, Ricco's call |
| 13 | The Studio as one library: cinematic shot lists (`cinematic.json`) beside lessons, plays as data, `check-cinematic`, Studio preview and Library page (`specs/studio-library.md`, stages 1-5) | Engineer | Ricco OK 9 Dec (key-moment rebuild); stage 1 done, accepted by PM (7994c76, f44d959, fc64bf1); stages 1-2 done, accepted by PM (0cddf3e, 77e731b); stages 3-5 wait for Ricco |
| 15 | "One Pass Ahead" format in the engine: cold open, brand chip, options freeze, STORY voice, close-up checks (`specs/one-pass-ahead.md`) | Engineer | spec written 18 Dec, Ricco agreed the direction |
| 14 | `check-cinematic`: only a beat's focus must be inside the safe area, not every player (`reels/pitch-map-03-lanes-attack/library-request.md`); unlocks closer push-ins | Engineer | done (7378519): `focus` on a beat or part |
| 3 | Recorded plays: Ricco records scenario / wrong / right per level in a Studio Playbook mode; export JSON; rule-check script replaces the Playbook reviewer | Engineer | built 11 Dec (df1ddef, 83bfd13) |
| 4 | Engine notes from Critic round 1 | Engineer | moved into #7 |
| 5 | Beta topic list: not written down anywhere yet | Content strategist (in the plan) | in #9 |
| 6 | Reel length budget (pilot ran ~53 s; aim 25-35 s) in the brief | PM | to decide with the next brief |

## Decisions log
- **18 Dec: "One Pass Ahead" (Ricco).** Every new reel follows `docs/reel-format.md`: cold open on
  the mistake (no still card, no title, no logo stack in the first 5 s; corner logo from frame 1),
  the brand line said once at the rewind (5–8 s) with a real reason to follow (Ricco: "SteadyBall,
  lesson 5" is not a CTA; e.g. "SteadyBall. Follow us, and be ready for your next match."), a
  freeze with 2–3 numbered options for comments, the right way told as a story by a coach who
  explains why (Ricco: it "looks like a commentator" now; it must be a mentor), a rule worth
  saving, a question about the viewer, 25–30 s. Replaces the brand open (11 Dec) and live open
  (14 Dec) for new reels. Paid views are never compared with organic; promote only organic
  winners, goal "followers", Georgia. Spec `specs/one-pass-ahead.md`.
- **11 Dec: the brand open (Ricco).** A reel had 20k views, but viewers can't tell it is SteadyBall
  (bare mark, name only on the end card at ~45 s, faint slogan, reel 2 had no brand at all). New
  format for every reel: a **still 1.5 s title card** in the centre (logo + "SteadyBall", the
  topic, the slogan, the question written under it for muted viewers) while the **voice asks a
  question naming a famous player** (Messi, Yamal, De Bruyne, Camavinga...: names only, never
  faces or photos, true claims only); a **small corner logo** for the rest of the reel; the **voice
  says "SteadyBall. Think one pass ahead."** on the end card. Spec `specs/brand-open.md`, Engineer.
  Half-space part 1 is remade with it (part 2 waits for Ricco's recording); new topic
  **box-to-box midfielder** (`box-to-box-01`, page `playbook/box-to-box.md`) is the first new reel.
- **11 Dec: the recorder is built** (df1ddef, 83bfd13), accepted by the PM on the Engineer's evidence:
  half-space reel 1's routes live in `playbook/plays/half-space/sweet-spot.json` and render the same,
  `check-play` is clean, and takes have an optional `focus`. Ricco tries it first. Half-space reel 2 is the
  first reel to be made from his recording. Open: the root `tsc -p .` fails in `packages/reels` and
  `scripts/measure-story.ts` (not from this work), Engineer later.
- **11 Dec: no full re-renders** of the trailer and reel 2 (Turkish channel still undecided). New
  reels keep getting tr. The Studio preview page for cinematic reels (stage 3) is off the plan:
  nobody but Ricco watches frames now, renders cost no tokens. Music: suggested to add trending
  in-app sounds at posting first; built-in music only if Ricco asks. Next build on the table: the
  recorder (`specs/playbook-recorder.md`), waiting for Ricco's OK.
- **10 Dec: half-space reel 1 kept** (Ricco: "weak but I will keep it"). **Turkish added** (next
  market; social accounts start now, to build an audience for the beta): `tr` in the cinema
  engine, Gemini drafts Turkish (`pnpm translate-copy`, Ricco trusts Gemini as for ka), glossary
  gets a tr column. Engineer building it. The recorder (Studio Playbook mode, #3 / stage 4) is
  **not built**; PM writes its spec next, Ricco approves before any build. Savings agreed: the PM
  applies reviewer fixes himself, always; plays reuse one base start per series; the shot list edits
  the previous reel's JSON.
- **10 Dec: reels 3 and 4 (lanes) are wrong (Ricco)**: not posted, not reused except as library
  plays. New direction: **the half-space only, attacking then defending**, one point per reel,
  40-50 s, explain interesting things. PM web research (FourFourTwo, Mastermind, Jobs in
  Football, Coaches' Voice, American Soccer Analysis, AnalyticsFC, FIFA TC): the half-space is
  "the best way into the box" (sources call the centre most dangerous but too crowded). Ricco: merge
  to fewer topics. Proposed attacking series (5): 1 the sweet spot; 2 the defender can't win
  (step or stay, nobody's player); 3 you see everything (half-turn, 4 pass directions, forward
  diagonal); 4 the cut-back (~1 in 4 into the golden zone scores); 5 the far post opens (curl or
  cut inside and shoot). 2v1 overlap dropped. Defending series after, same research. Waits for
  Ricco's pick.
- **10 Dec: reel 3 passes (Ricco). Lean team starts** (Ricco: giving every role the same context
  is "unprofessional"; reel 3 used ~12 agent runs). Each role reads only its kit: the PM writes
  `reels/<id>/kit.md`; a **words writer** does hook + en + ka + ru in one run (`words-writer.md`);
  the Language reviewer reads only copy.json + `cinematic/pitch-map/glossary.md`; the shot-list writer
  reads only the kit, the copy, the block catalog and one template, and **never renders or looks at
  frames**: Ricco watches. Feedback reruns only the role that owns it. No agent reads
  `docs/reel-team.md` any more. Engineer: block catalog, focus-only safe area (#14),
  `voice-cinematic` / `make-cinematic` (voice only re-made when words change). Reel 4
  `pitch-map-04-lanes-defend` started the lean way.
- **10 Dec: reel 3 rendered from a shot list only** (`a7caa12`, `7aabf05`), 43.4 s, check passes in
  ka/en/ru, one Gemini voice take per language. PM had the camera push in on the interception and
  the reception (players were ~25 px tall); the push-in is limited by the safe-area check (backlog #14).
- **10 Dec: studio-library stage 2 accepted (PM).** Reel 2's build-up (ring, rewind, right way),
  finishing (keeper dive) and rule moments rebuilt from `reels/pitch-map-02-thirds/cinematic.json`,
  match the approved MP4 (PM looked at ring and rule frames). Per-reel compositions of reels 1-2
  deleted (git history and test fixtures keep them); the full originals can no longer be
  re-rendered, only excerpts; approved MP4s untouched. Motion designer becomes the **shot-list
  writer** (same agent file, no code). Reel 3's words passed (language review 1; the PM applied its two
  one-line fixes) and its movements passed (playbook reviews 8-9).
- **10 Dec: stage 2 and reel 3 start together** (Ricco). Reel 3 `pitch-map-03-lanes-attack` is the
  first reel made only from a shot list. Brief written (PM): wrong way (everyone in the centre,
  intercepted), rewind, right way (winger stays wide); no thirds in any frame. Playbook writer adds
  the two movements to the lanes section; Hook writer works from the brief at the same time.
- **9 Dec: studio-library stage 1 accepted (PM).** The trailer's key moments (hook, thirds,
  half-space, Zone 14 "?", end card) are rebuilt from `reels/pitch-map-01-trailer/cinematic.json`
  (114 lines, no per-reel code) and match the approved MP4 side by side in ka/en/ru (PM looked at
  the frames). Commands: `pnpm check-cinematic`, `pnpm render-cinematic`. Known: the new check
  flags the posted trailer's "Build-up" plate under the platforms' bottom UI at 6.1-6.8 s, a real
  miss in the old reel; kept in the excerpt, new reels must pass. Voice rule changed: a line must
  end before the next line starts (not inside its beat). Sounds are now placed by library rules.
- **9 Dec: reel 2 passes; Ricco posted it.** "reel 2 is perfect". The trailer's results: 7k views
  and 39 new followers, "the best" so far; the cinematic format is the right direction. Ricco asked
  for a plan to make the Studio "a big library that will handle both directions" (lesson reels and
  cinematic reels): `specs/studio-library.md`. PM calls in it: keep the approved look by moving
  `pitch-map.js` into a package (not redrawing it), keep HyperFrames as the cinematic renderer,
  plays as data shared by both kinds (incl. the Playbook-mode recordings), no code per reel.
- **9 Dec: Ricco posts the trailer himself** "in a few hours"; he did not like the post copy
  (backlog #12). Reel 2 (`pitch-map-02-thirds`) started.
- **9 Dec: `pitch-map-01-trailer` passes** (v2, after feedback 1). Ricco: "completely different. It
  is high quality, interesting and engaging." **Post folder** for every reel, `reels/<id>/post/`:
  one file per platform (TikTok, Meta, YT Shorts), all three languages, by the Content strategist
  (`marketing/post-template/README.md`).
- **9 Dec: the Pitch Map series goes first**, before the 15 reels in `marketing/content-plan.md`
  (Ricco: "first we need these series"). 10 reels: (1) trailer: zones light up, stop on Zone 14,
  "what's this zone called? write it in the comments", answer given in reel 6; (2) the 3 thirds:
  build-up, middle, finishing; (3) the 5 lanes, attacking; (4) the 5 lanes, defending; (5) the
  half-space; (6) Zone 14; (7) the pocket; (8) the gap (CB-FB); (9) the golden zone; (10) play-along
  quiz: 5 zones, "name it, 3-2-1", "write your score", same quiz interactive in the app. Words:
  "lanes" for the 5 vertical strips, "the gap" for CB-FB. Hooks start from what kids know, not
  from zone names (Ricco: kids don't know Zone 14 or the pocket). **Cinematic, not playbook**:
  geometry has no wrong/right play to record, so the series is made in HyperFrames from one
  reusable pitch-map scene, with one `playbook/pitch-map.md` page holding every zone's size in
  metres; a new Motion designer role replaces the Tactics designer and the Producer for it.
  Pilot = the trailer; Ricco approved the pilot plan 9 Dec ("Perfect"). **Brand in the hook**
  (Ricco): the SteadyBall logo (`vendor/steadyball/apps/mobile/assets/brand/mark.svg`) and the
  line "Think one pass ahead." show during the hook of every Pitch Map reel, so the brand sticks.
  PM advice given: logo small and in a corner, the hook words stay the biggest thing on screen.
  Georgian slogan: the founder writes it (product-marketing).
- **9 Dec: recorded plays, in the Studio.** Ricco: "we will use Studio, because it is almost ready
  for this." The Studio gets a Playbook mode; for each level of a topic Ricco records three plays:
  **scenario** (start position and trigger), **wrong way** (the kid mistake), **right way**. One
  button exports them to `playbook/<concept>/<level>-{scenario,wrong,right}.json`. They belong to
  the playbook page, not to one reel: every reel and challenge on that level reuses them. The
  **Playbook writer stays, smaller**: it no longer invents football; it describes the recordings
  (trigger, measurable rules, why the wrong way is wrong, kid words en/ka). The **Playbook reviewer
  is replaced by a script**: every rule must pass on the right recording, and at least one must
  fail on the wrong one. The Tactics designer stages reels from the recordings. Why: the Studio's
  recorder already has exact metres and times; reading video back is slower and less exact.
  Agent files change when the feature is built, not before.
- **9 Dec: no cost talk.** Ricco is on Claude Pro, no extra cost: "never mention cost here."
  Plans still come first; they just carry no token or $ estimate.
- **8 Dec: the team does its own marketing.** Ricco approved (all four): a **Content strategist**
  role instead of a separate marketing team; `full` video stays the main format and `split`
  (question in the morning, answer in the evening) is a test on 2-3 reels; the strategist writes
  the 10-20 idea plan; the playbook stays as it is (agent writes, reviewer checks), recorded plays
  later. Ricco also said agent tokens cost him nothing (subscription); only Gemini is paid, and it
  is tiny. Plan-first still holds.
- **8 Dec: plan first, then Ricco confirms, then build.** I launched two Engineer runs (about
  $7.59 at API prices) and a Gemini test call without asking; Ricco: "first always show me the
  plan/organize process, then I have to confirm if then starting to building." From now on, any new
  build, agent run or paid call gets a plan with its expected cost first. Cost is a priority: the
  pilot reel cost about $12.45 in agent tokens.
- **8 Dec: no-cover accepted.** Words shrink (floors: titles 72%, captions 85%, answers 80%) to
  stay clear of the beat's players; one size per chapter so nothing pulses; balanced caption lines.
  I looked at the ka beat-2 and ru answer frames: clear and readable (ru answers 31 px instead of
  38). Shrinking was chosen over moving the camera because the camera is in the submodule; #8 is
  the better long-term fix.
- **8 Dec: Engineer's work accepted.** I re-ran both tools: `check-reel` exits 1 on the 4 known
  overlaps; the team table works; Opus 5.5 prices checked against the docs ($4 in, $20 out, $0.20
  cache read). The check lives in `packages/reels` (the layer rules forbid the checker importing the
  planner), and the profiles are in `docs/pm/data/platforms.json` (sources, no official TikTok
  pixels). Points and prices are in `docs/pm/data/`. Known flaw: the Critic's "engine" problem
  counts as an Engineer rejection, from before the role existed.
- **8 Dec: `check-reel` gates the Producer.** words-safe goes to Scriptwriter/Localizer, key-safe to
  the Tactics designer, covered/end-safe to the Engineer. Reviews write "known error N", and
  feedback files write `Owner: <role>` and `done`, so the dashboard counts them.
- **8 Dec: the PM doesn't code.** Ricco: "you are product manager, that means first you have to do
  your job ONLY, you are not coder … create another role for it. I need you in this role to manage
  such an important project." So the **Engineer** role owns the engine, checker, scripts and the
  dashboard. The PM writes specs (`specs/`), dispatches, accepts or rejects the Engineer's work
  against the spec, and keeps this notebook.
- **8 Dec: one MP4, the strictest safe area.** Platforms differ a little, but we post the same file
  to TikTok, Reels and Shorts, so `social` checks all three at once; single-platform targets exist
  for later. `app` has none of the social rules. Why: one render, no surprises on any platform.
- **8 Dec: team dashboard.** Ricco wants points and KPIs per role (tokens, problems, quality). The
  most important number is **Escapes**: problems Ricco found that the team passed. Points formula
  lives in a data file so it can be tuned.
- **8 Dec: recorded plays, input still open.** Ricco suggested filming the screen while he plays
  the move (15-20 s) and a new role turning the video into the playbook's play. PM view: if he
  plays on the Studio's pitch, the Studio's existing recorder already has the exact positions and
  times, and exporting them is less work and more exact than reading them back from video. A
  video-reading role is right when he plays somewhere else (a tactics board, another app, real
  footage). Ask him which, when it comes up; build only that one.
- **8 Dec: the Critic is removed.** Ricco watches every reel; his feedback goes to the PM, who
  writes `reels/<id>/feedback-<n>.md` and routes each point to its owner, or has the reel rebuilt.
- **8 Dec: Gemini drafts ka and ru** (`pnpm translate`, default `gemini-3.8-flash`); the Localizer
  fixes the draft, the Language reviewer checks it. Ricco: Gemini's newest model translates both
  languages best.
- **7 Dec: the team exists** (`docs/reel-team.md`). Agents decide and review each other; Ricco is
  not a checkpoint. Ricco: "I let you create as many agents as you need to do this simple job
  perfectly."

## How Ricco works with the PM
- He talks only to the PM. Short answers: what was made, what changed, what waits on him.
- No routine questions or approvals; the PM decides and logs the decision here with one line of
  why. Ask only what only he can answer (the next topic, a football call, a taste call).
- He cares about the mission: the team teaches young players to think one pass ahead.
