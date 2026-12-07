# The reel team

Agreed with Ricco, 7 December 2026. This file says who makes a SteadyBall reel and lesson, what each
role does, and why the role exists. Where it differs from older notes, this file wins.

## Why a team

One agent used to do everything: pick the idea, plan the play, write the words, and write the reel's
code. The results were poor. In the cover-shadow reel the idea was right (the 9 stops the
centre-backs switching the ball), but the players were wrong. The 9 should curve his run to close
the goalkeeper so his body blocks the pass to the other centre-back. Instead he ran to the goal, and
the 8, standing in front of goal, passed back to him to score. No coach would teach that.

A team fixes this in three ways:

- **Each role does one job** and is judged on that job only.
- **Nobody checks their own work.** The person who plans the play is not the person who approves
  it.
- **Football knowledge is written down** in a playbook that Ricco signs off. No agent invents
  tactics.

## Three rules for everyone

1. **One engine, no code per reel.** The Studio renders every reel and lesson from one lesson JSON.
   The team's only product is that JSON. If a reel needs something the engine can't draw, the
   engine gets that feature once, so every later reel can use it. The hand-written HyperFrames
   reels in `steadyball-reels/` are kept only as a reference for the look.
2. **The playbook is the heart.** Every player movement in a reel, and every interactive challenge,
   comes from a playbook page. A play the playbook doesn't describe is not allowed.
3. **Every rejection is written down.** A reviewer never just says "no". Ricco reads the reasons
   and can overrule them.

## The pipeline

```
Ricco gives a topic
 → Playbook writer   (only when the topic has no page yet)
 → ✋ Ricco approves the playbook page
 → Coach
 → ✋ Ricco approves the brief
 → Tactics designer → Tactics reviewer   (back to the designer until it passes)
 → Hook writer → Scriptwriter → Localizer
 → ✋ Ricco checks the Georgian
 → Producer
 → Critic   (back to the role that owns the problem, until it passes)
 → Ricco watches the finished reel
```

✋ marks where the work stops for Ricco. These checkpoints sit early, where a change is cheap.

## The roles

### Ricco: director and football authority

**Does:** chooses the topics, signs off every playbook page and every brief, checks the Georgian,
watches the finished reel, and can overrule any reviewer.
**Why:** Ricco is the coach. Correct football and the right teaching start with him. The team saves
him the production work, not the decisions.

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
with Ricco's approval, means every reel and challenge on that topic agrees and is correct. One topic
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
words. Ricco approves the brief before anything is built, because changing a brief costs a minute
and changing a finished reel costs a render.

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
- Write natural Russian and Georgian, not word-for-word translation.
- Keep each caption short enough for its beat.
- Write numbers so the voice reads them correctly (Georgian ordinals: მე-9 → მეცხრე).

**Why:** a reel works only in the viewer's own language. Ricco checks the Georgian himself and edits
the JSON directly if needed. If he changes ka text after the voice is made, only ka is re-voiced.

### 8. Producer

**Input:** the finished lesson JSON.
**Output:** the three MP4s (ka, en, ru) and the `<id>.zip` for the admin import.
**Responsibilities:** run the existing pipeline (`pnpm create-reel` or the Studio's Create MP4 button):
one voice take per language, alignment, render, pack.
**Why:** this is a script, not an agent, because it needs no creativity. It never changes the JSON.

### 9. Critic

**Input:** the rendered reels, as still frames and the video. It never sees the brief or anyone's
reasoning.
**Output:** pass, or a rejection written to `reels/<id>/reviews/critic-<n>.md`.
**Responsibilities:** check the finished reel against a fixed checklist:
- The hook works in the first 1.5 seconds.
- The play matches the playbook (a second look after the Tactics reviewer).
- Every caption fits and is readable, and the key word lights as it's said.
- Captions stay inside the social safe zone (E320).
- The reel ends on the real logo, the slogan "Think one pass ahead." and the `reel.cta` text.
- Every error Ricco has flagged before is gone. They are listed in `reels/known-errors.md`; Ricco
  adds a line whenever he flags a new one.

**Why:** the people who made a reel see what they meant, not what's on screen. A critic that only
sees the result judges it like a viewer. It sends each problem back to the role that owns it.

## Reviews and overrides

Every reel has its own folder:

```
playbook/<concept>.md     one page per topic, shared by every reel on it
reels/known-errors.md     every error Ricco has flagged; the Critic checks each one
reels/<id>/
  brief.md                the Coach's brief, as Ricco approved it
  hooks.md                the five hooks and the one chosen
  lesson.json             the team's product
  reviews/
    tactics-1.md          one file per review round
    critic-1.md
  frames/                 the Critic's still frames (not committed)
  decisions.md            Ricco's overrides
```

A rejection names **the rule it broke**, **the time in the reel or the frame**, **a screenshot**, and
**which role must fix it**.

When Ricco overrules a reviewer, the override goes into the reel's `decisions.md`, and the reviewer's
rules are updated so the same false rejection doesn't return. A reviewer that is often overruled has
rules that need fixing.

## Still open

- **The beta topics.** The catalogue has 175 topics. The ones chosen for the beta's first three
  months aren't written down anywhere yet. Once they are, they get recorded, and each gets its
  playbook page when it's first used.
- **The agent files.** Each role above becomes an agent in `.claude/agents/`, plus a `/reel <topic>`
  command that runs the pipeline and stops at Ricco's checkpoints. The pilot is cover shadow,
  redone from its playbook page.
