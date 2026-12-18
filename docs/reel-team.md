# The reel team

Agreed with Ricco, 7 December 2026. This file says who makes a SteadyBall reel and lesson, what each
role does, and why the role exists. Where it differs from older notes, this file wins.

## Why a team

One agent used to do everything: pick the idea, plan the play, write the words, and write the reel's
code. The results were poor. In the cover-shadow reel the idea was right (the 9 stops the
centre-backs switching the ball), but the players were wrong. The 9 should curve his run to close
the goalkeeper so his body blocks the pass to the other centre-back. Instead he ran to the goal, and
the 8, standing in front of goal, passed back to him to score. No coach would teach that.

A team fixes this in four ways:

- **Each role does one job** and is judged on that job only.
- **Nobody checks their own work.** The person who plans the play is not the person who approves
  it.
- **Football knowledge is written down** in a playbook, checked by a reviewer. No agent invents
  tactics.
- **Ricco is not a checkpoint** (Ricco, 7 December 2026: "I let you create as many agents as you
  need to do this simple job perfectly"). Agents decide and review each other's work. Ricco only
  watches the finished reel and tells the product manager what he thinks; he can overrule anything
  at any time.

## The format (18 December 2026)

Every new reel follows `docs/reel-format.md`, "One Pass Ahead": cold open on the mistake, the
brand line at the rewind, a freeze with numbered options, the right way explained by a
storyteller coach (never a commentator), a rule worth saving, and a question about the viewer,
in 25–30 s. It replaces the brand open (11 Dec) and the live open (14 Dec) for new reels.

## Four rules for everyone

1. **One engine, no code per reel.** The Studio renders every reel and lesson from one lesson JSON.
   The team's only product is that JSON. If a reel needs something the engine can't draw, the
   engine gets that feature once, so every later reel can use it. The engine's promise: **any lesson
   JSON the validator accepts renders correctly**, whatever the topic or reel: captions and every
   drawing inside the safe zone, nothing covering what the beat is about. A reel that renders badly
   from a valid JSON is an engine bug, fixed in the engine and never worked around in the JSON. The
   Engineer owns the engine and makes these fixes. The hand-written HyperFrames
   reels in `steadyball-reels/` are kept only as a reference for the look. **Cinematic reels** (the
   Pitch Map series) follow the same rule: one shot list, `reels/<id>/cinematic.json`, read by the
   cinema library in `packages/cinema` and checked by `pnpm check-cinematic`
   (`docs/pm/specs/studio-library.md`).
2. **The playbook is the heart.** Every player movement in a reel, and every interactive challenge,
   comes from a playbook page. A play the playbook doesn't describe is not allowed.
3. **Every rejection is written down.** A reviewer never just says "no". Ricco can read the
   reasons and overrule them.
4. **Decide, don't ask.** No agent sends Ricco questions; only the product manager talks to him. When unsure, an agent picks what a good
   youth coach would teach, the simplest version, and writes it under **Decisions** with one line
   of reason; the next reviewer checks it. Only when a reviewer has rejected the same work three
   times does the pipeline stop and tell Ricco, in at most three lines.

## The pipeline

```
Content strategist → content plan → Ricco approves it
Ricco gives a topic (from the plan)
 → Playbook writer → Playbook reviewer       (only when the topic has no approved page)
 → Coach → Brief reviewer
 → Tactics designer → Tactics reviewer
 → Hook writer → Scriptwriter → Localizer → Language reviewer
 → Producer
 → Content strategist (the post folder `reels/<id>/post/`: TikTok, Meta, YT Shorts, ka/en/ru)
 → Ricco watches the finished reel → tells the product manager: pass, or feedback
     (the product manager sends each point to the role that owns it, or has the reel rebuilt)
```

**Cinematic series** (Pitch Map):
```
PM brief → Playbook writer → Playbook reviewer   (only for movements the page lacks)
 → Hook writer → Scriptwriter → Localizer → Language reviewer
 → Shot-list writer (`cinematic.json` from the kit, `packages/cinema/CATALOG.md`; passes check-cinematic)
 → PM runs `pnpm make-cinematic reels/<id>/cinematic.json` (check, voice only for changed lines, render)
 → Ricco watches
```
A block the cinema library lacks goes to the Engineer as `reels/<id>/library-request.md`, never as
code in the reel. Small exact fixes from a reviewer (one line, wording given) are applied by the PM
instead of a new round.

Each arrow into a reviewer loops back to the maker until the reviewer passes the work. The
reviewers approve: the Playbook reviewer sets the page's `Status: approved`, the Brief reviewer the
brief's.

## The roles

### Ricco: director and football authority

**Does:** chooses the topics, watches the finished reel and judges it: it passes if it looks good,
otherwise he tells the product manager what is wrong. He can overrule any agent at any time.
**Why:** Ricco is the coach, and his time goes to the football, not to routine checks. The team
does every step and checks itself; Ricco sees the result.

### Product manager: the assistant Ricco talks to

**Who:** Claude in the conversation with Ricco (not a sub-agent). It runs `/reel`.
**Does:**
- Runs the pipeline: starts each role, runs the maker-reviewer loops, commits each step that
  passes, and hands Ricco the finished reel in a few lines.
- Takes Ricco's feedback. It writes it down as `reels/<id>/feedback-<n>.md`, one numbered point
  each, with the owner of each point, then acts on it:
  - **a small issue** (one caption, one word, one position): only the role that owns it fixes it,
    then that role's reviewer, then every later step that depends on it, then the Producer;
  - **a wrong idea or a wrong play**: the reel is rebuilt from the first step the feedback touches
    (the brief, or the play), and every step after it runs again.
- Turns every football error Ricco flags into a line in `reels/known-errors.md`, so the reviewers
  catch it next time; records Ricco's overrides in `reels/<id>/decisions.md` and fixes the agent
  file of a reviewer he overruled.
- Never writes code (Ricco, 8 December 2026: "you are product manager … you are not coder").
  When a reel looks wrong because of the engine, or the team needs a tool, it writes a spec in
  `docs/pm/specs/`, sends it to the Engineer, and accepts or rejects the result against the spec.
- Keeps its notebook, `docs/pm/README.md`: status, backlog and every decision with its reason, so a
  new chat continues where the last one stopped. Reads it first in every session.
- Watches the team's numbers on the team dashboard and fixes the agent files of the roles that
  score badly.
- Is the only one who talks to Ricco, and keeps it short: what was made, what changed, what is
  waiting on him.
**Why:** Ricco needs one person to talk to who knows the whole team, not eleven agents. Ricco's
eyes replaced the Critic (8 December 2026): he watches every reel anyway, and an agent judging
still frames added a render and a review round without catching more than he does.

### Content strategist

**Input:** the topic catalogue, the product-marketing context, what the team has already made,
and after posting, the numbers Ricco gives.
**Output:** the content plan (`marketing/content-plan.md`: the next 10-20 reels, ranked, each with
topic, level, idea, hook angle and format), each reel's post (`reels/<id>/post.md`), and audits
(`marketing/audit-<date>.md`).
**Responsibilities:** choose what comes next and in what order, so a kid's learning builds; pick
each reel's format (`full` is the main one; `split`, question in the morning and answer in the
evening, is a test on 2-3 reels, Ricco 8 December 2026); write the caption and hashtags; read the
results and feed the lessons back to the Hook writer.
**Why:** Ricco, 8 December 2026: the team plans its own content instead of waiting for a separate
marketing team. Ricco approves the plan; the team builds from it.

### Engineer

**Input:** a spec from the product manager (`docs/pm/specs/<name>.md`), or a reel that renders
wrong from a valid lesson JSON.
**Output:** working, tested code, committed, and a short report to the product manager.
**Responsibilities:** the render engine, the checker and its platform targets, the scripts
(`translate`, `voice`, `create-reel`, `measure-story`) and the team dashboard. Every fix is made
once in the engine, for every reel, never in one lesson JSON. It never changes football, words or
the play.
**Why:** the product manager's time goes to the team and the reels, not the code (Ricco, 8 December
2026). The engine's promise, any valid JSON renders correctly, needs one owner.

### 1. Playbook writer

**Input:** a topic from the catalogue (`docs/taxonomy.md` in the app).
**Output:** one playbook page for that topic, `playbook/<concept>.md`, using the template below
(`playbook/README.md` holds the same template, ready to copy).
**Responsibilities:**
- Write the page only when the topic has none. Pages are reused, never rewritten for each reel.
- Describe each player's job **by number**: where he goes, how he runs, what his body blocks.
- Write the rules so the engine can measure them (positions, lines, distances), not only describe
  them.
- List the moves that are never allowed and the mistakes kids usually make.
- Follow the node's levels: Introduction, Defender, Attacking, Final mission (`playbook/README.md`).
  The beta teaches concepts, not strategy: no system or formation, and the Introduction uses only
  the few players the idea needs, usually in midfield.

**Why:** the reel went wrong because nothing told the agent where the 9 belongs. Writing it down once,
and having it reviewed, means every reel and challenge on that topic agrees and is correct. One topic
at a time keeps it small: the beta needs one page per beta topic, not a full book.

**Playbook page template**

| Part | What it holds |
| --- | --- |
| Levels | Introduction, Defender, Attacking, Final mission: the principle shown at each (no strategy in the beta) |
| Trigger | When the principle applies (e.g. the goalkeeper has the ball and we press) |
| Jobs by number | Each involved player: position, run, body shape, what he blocks or opens |
| Measurable rules | e.g. "at the press, the 9 is on the line between the GK and the far CB" |
| Never | Moves that break the principle (e.g. "the 9 runs to the goal while we press") |
| Kid mistakes | Common errors. They become the reel's "wrong way" beat and the challenges' wrong answers |
| Kid words | How we say it simply, in en and ka |

### 1b. Playbook reviewer

**Input:** the draft playbook page. It does not see the writer's reasoning.
**Output:** `Status: approved` on the page, or a rejection in `playbook/reviews/<concept>-<n>.md`.
**Responsibilities:**
- Is this what a good youth coach teaches? Is every job by number correct football?
- Does it follow the node's levels, teach the concept and not a strategy, and keep the
  Introduction to the few players the idea needs?
- Check every example position and run with the geometry (shadow, distances, lanes) instead of
  trusting the numbers.
- Check the writer's Decisions; settle any that are wrong.

**Why:** Ricco no longer signs off pages, so a second football mind must. The page is the heart of
every reel on the topic; a mistake here repeats in all of them.

### 2. Coach

**Input:** Ricco's topic and its approved playbook page.
**Output:** a one-page brief: the mistake kids make, the moment that shows the right way, the one
thing to remember, and the level (d1 Introduction, d2 Defender, d3 Attacking).
**Responsibilities:**
- One idea per reel. If a second idea appears, it becomes its own reel.
- Explain the topic naturally, following the playbook and SteadyBall's teaching approach (hook,
  theory, animation, practice), never inventing beyond it.
- Pick the "wrong way" from the playbook's kid mistakes.

**Why:** what to teach and how to teach it is a separate skill from planning the play or writing
words. The brief is reviewed before anything is built, because changing a brief costs a minute
and changing a finished reel costs a render.

### 2b. Brief reviewer

**Input:** the brief and the approved playbook page.
**Output:** `Status: approved` on the brief, or a rejection in `reels/<id>/reviews/brief-<n>.md`.
**Responsibilities:** one idea; everything comes from the page; it fits the level; a 10-year-old
could repeat the thing to remember; the wrong way is a real kid mistake, never a known error.
**Why:** the Coach can't approve its own brief.

### 3. Tactics designer

**Input:** the approved brief and the playbook page.
**Output:** the scene and story in the lesson JSON: players, starting positions, runs, passes,
camera and story beats.
**Responsibilities:**
- Every movement follows the playbook's jobs by number and measurable rules.
- Keep the play realistic: real distances, real speeds, no player in a spot a real team would never
  leave him in.
- Run the app's validator and fix what it reports before handing over:
  `pnpm --dir vendor/steadyball validate ../../reels/<id>/lesson.json supabase/seed/content/<id>`
  (the second path brings the lesson's challenges; leave it out when there is no seed folder).
  `pnpm check:lesson` is for the Studio's own lesson format, not this one.
- Run `pnpm check-reel reels/<id>/lesson.json --target social` and fix every key-safe failure:
  nothing the beat is about under a platform's buttons.

**Why:** planning the play is where the cover-shadow reel failed. A role that does only this, with
the playbook in hand, gets the football right.

### 4. Tactics reviewer

**Input:** the lesson JSON and the playbook page. It does not see the designer's reasoning.
**Output:** pass, or a rejection written to `reels/<id>/reviews/tactics-<n>.md`.
**Responsibilities:**
- Check every movement against the playbook page the lesson names, and only that page.
- Use the Studio's geometry (vision, lanes, distances) to measure the rules instead of guessing.
- Ask: would a coach watching this say "that's right"?

**Why:** a designer reviewing their own play defends it. A separate reviewer with measurable rules
catches what the designer missed. Because its reasons are written down, Ricco can see when it's
wrong.

### 5. Hook writer

**Input:** the brief and the approved play.
**Output:** five hooks for the first 1.5 seconds, ranked, each with the reason, in
`reels/<id>/hooks.md`.
**Responsibilities:**
- Use proven hook formulas (the `ig-reel` skill's 26 formulas).
- Promise only what the play actually shows. A hook that lies loses the viewer's trust.
- Write for the audience: kids aged 9–13, their parents and their coaches.

**Why:** the hook decides whether anyone watches the reel at all. It's a craft of its own, and it
deserves more than one try and a reasoned choice.

### 6. Scriptwriter

**Input:** the brief, the play and the chosen hook.
**Output:** the English captions for each beat, the question and its answers, in the lesson JSON.
**Responsibilities:**
- One short caption per beat, fitting the beat's time when read aloud.
- Follow SteadyBall's brand voice (`.agents/product-marketing.md` in the app) and the playbook's kid
  words.
- Mark each caption's key word with `*stars*`. The highlight stays for now; removing it later is
  agreed but not yet scheduled.
- Make the question's wrong answers the kid mistakes from the playbook.
- Run the words through the `ig-human` skill so they don't read as AI-written.

**Why:** words are a separate craft from tactics. Keeping them apart means a weak caption can be
fixed without touching the play, and the other way round.

### 7. Localizer

**Input:** the English captions.
**Output:** the ru and ka captions in the lesson JSON, with any doubts flagged.
**Responsibilities:**
- Draft with Gemini: `pnpm translate reels/<id>/lesson.json` sends every English text to Gemini's
  newest model in one call, with the Georgian glossary and the playbook page, and writes ka and ru
  (Ricco, 8 December 2026: Gemini translates both languages best). The Localizer then checks
  every line against the rules below and fixes by hand what Gemini got wrong.
- Write natural Russian and Georgian, not word-for-word translation.
- Keep each caption short enough for its beat.
- Write numbers so the voice reads them correctly (Georgian ordinals: მე-9 → მეცხრე).

**Why:** a reel works only in the viewer's own language. If ka text changes after the voice is
made, only ka is re-voiced.

### 7b. Language reviewer

**Input:** the ka and ru captions with their English.
**Output:** pass, or a rejection in `reels/<id>/reviews/language-<n>.md`.
**Responsibilities:** natural Georgian and Russian football language a child understands (the
glossary in `ai/PITCH_GUIDE.md`), no transliterated English, same meaning as the English, short
enough for the beat, numbers written as the voice should say them.
**Why:** Ricco no longer checks the Georgian, and the Localizer can't check its own.

### 8. Producer

**Input:** the finished lesson JSON.
**Output:** the three MP4s (ka, en, ru) and the `<id>.zip` for the admin import.
**Responsibilities:** run the existing pipeline (`pnpm create-reel` or the Studio's Create MP4 button):
one voice take per language, alignment, render, pack.
**Why:** this is a script, not an agent, because it needs no creativity. It never changes the JSON.
After it, Ricco watches the reel (there is no Critic any more).

## Reviews and overrides

Every reel has its own folder:

```
playbook/<concept>.md     one page per topic, shared by every reel on it
reels/known-errors.md     every error Ricco has flagged; the Playbook, Brief and Tactics reviewers check each one
reels/<id>/
  brief.md                the Coach's brief, as the Brief reviewer approved it
  hooks.md                the five hooks and the one chosen
  lesson.json             the team's product
  reviews/
    tactics-1.md          one file per review round
    brief-1.md
    language-1.md
  feedback-1.md           Ricco's feedback on the finished reel, one file per round, written by
                          the product manager with the owner of each point
  decisions.md            Ricco's overrides
```

A rejection names **the rule it broke**, **where it is** (the beat, or the time in the reel), and
**which role must fix it**.

When Ricco overrules a reviewer, the override goes into the reel's `decisions.md`, and the reviewer's
rules are updated so the same false rejection doesn't return. A reviewer that is often overruled has
rules that need fixing.

## Still open

- **The beta topics.** The catalogue has 175 topics. The ones chosen for the beta's first three
  months aren't written down anywhere yet. Once they are, they get recorded, and each gets its
  playbook page when it's first used.
- **The pilot**, cover shadow's Introduction (`cover-shadow-d1`), is done: Ricco approved and
  posted it on 8 December 2026.
- **Recorded plays: built 11 December 2026** (`docs/pm/specs/playbook-recorder.md`; Studio
  `/playbook.html`, files `playbook/plays/<topic>/<name>.json`, `pnpm check-play`; shot lists use
  `"play": "<topic>/<name>#<take>"`). Original decision, 9 December 2026: Ricco records the play in the
  Studio (not on video): a Playbook mode where, for each level of a topic, he records three plays:
  **scenario** (start position and trigger), **wrong way** (the kid mistake) and **right way**. One
  button exports them to `playbook/<concept>/<level>-{scenario,wrong,right}.json`, built on the
  Studio's recorder (`packages/studio/src/recorder.ts`). The recordings belong to the playbook
  page and are reused by every reel and challenge on that level. When it is built:
  - the **Playbook writer** no longer invents football; it describes Ricco's recordings: the
    trigger, the measurable rules, why the wrong way is wrong, and the kid words;
  - the **Playbook reviewer** is replaced by a script: every rule must pass on the right recording
    and at least one must fail on the wrong one;
  - the **Tactics designer** stages each reel from the recordings.
  Until then, roles 1 and 1b work as written above. The spec (`docs/pm/specs/playbook-recorder.md`)
  waits for Ricco's go.

## How to run it

`/reel <concept or reel id>` (`.claude/commands/reel.md`) runs the whole pipeline and picks up
where the reel's files say it stopped. Each role is an agent in `.claude/agents/`, named in kebab
case (`playbook-writer` … `language-reviewer`). `pnpm measure-story <lesson.json>` measures a story beat by
beat with the app's own playback, for the Tactics designer and reviewer.
