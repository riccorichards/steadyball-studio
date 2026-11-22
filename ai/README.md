# AI lesson writer: a Claude Project

Claude writes lessons as JSON; the Studio checks them, you play-test, then they go to SteadyBall.

## Set it up once (claude.ai)

1. **Projects → Create project** → name it *SteadyBall Lesson Writer*.
2. **Project instructions:** paste the whole of `PROJECT_INSTRUCTIONS.md`.
3. **Project knowledge:** upload
   - `LESSON_FORMAT.md`
   - `PITCH_GUIDE.md`
   - `CINEMATIC_GUIDE.md`
   - every file in `examples/` (12 lessons that pass all checks)
   - `lesson.schema.json` (optional: large; the other files are enough most of the time)
4. When the format or the guides change, replace the files in the project.

## Use it

Start a chat in the project and send a request from `REQUESTS.md`:

| You want | MODE / STYLE |
|---|---|
| one simple lesson | `lesson` / `simple` |
| one cinematic story | `lesson` / `story` |
| a series, easy → hard | `curriculum` / `simple`, `story` or `mixed` → Claude sends a plan, you answer `next` |
| repair a lesson | `fix` + the JSON + the checker's messages |
| harder / easier / mirrored copy | `variant` |

## From the chat to the app

1. Save each JSON block as `NN-name.lesson.json`.
2. **Studio → Import JSON.** The Checker lists any problems. Click one to jump to it, use **Apply fix**, or paste the messages back to Claude with `MODE: fix`.
3. **Play-test** on both phones; for stories, try **Start after N mistakes** to see the hints.
4. Read the Georgian texts and correct them if needed, set the status to *Ready for review*, then **Export**.
5. Put the exported file in SteadyBall's `lessons/` folder and run `npm run dev`.

You can also check a whole folder at once in the Studio repo: `pnpm check:lesson path/to/folder`.

## What to expect

Claude is good at the football idea, the story and the texts. Exact geometry (cover shadows, lanes, offside, camera) is where it slips. The checker always catches it, and one `fix` round usually solves it. Keep a note of repeated mistakes: they will become the automatic repairs in M6.
