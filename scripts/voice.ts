// Make a lesson story's voices with Gemini TTS (E314 in the app's decisions):
//
//   pnpm voice <lesson.json> [--lang ka,en,ru] [--voice Achird] [--model gemini-3.8-flash-tts]
//                            [--out voices/] [--only 0,3] [--no-align] [--force]
//
// For each beat and language it speaks the caption (without its key stars), saves a WAV under
// voices/<lesson id>/<beat>.<lang>.wav, measures its length, and finds when the key word starts
// (scripts/align.py, forced alignment). It writes voices/<lesson id>/<lesson id>.json: the lesson
// with `voice: { <lang>: { file, ms, keyMs } }` on every beat, ready for `pnpm reel --voice` and
// for the app's lesson-audio bucket (the file paths are the bucket paths).
//
// The key comes only from the GEMINI_API_KEY environment variable and is sent only in the request
// header; it is never printed, logged or written to a file. Files already made with the same text,
// voice, model and style are kept (no second charge); --force makes them again.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseCaption } from "../vendor/steadyball/packages/content/src/caption.ts";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name: string, dflt: string | null = null) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? (args[i + 1] ?? dflt) : dflt;
};
const flag = (name: string) => args.includes(`--${name}`);
const file = args.find(
  (a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"),
);
if (!file) {
  console.error(
    "usage: pnpm voice <lesson.json> [--lang ka,en,ru] [--voice Achird] [--model …] [--out voices/] [--only 0,3] [--no-align] [--force]",
  );
  process.exit(2);
}
const KEY = process.env.GEMINI_API_KEY;
if (!KEY) {
  console.error(
    "GEMINI_API_KEY is not set (set it in your Windows environment, then open a new terminal).",
  );
  process.exit(2);
}

const langs = (opt("lang", "ka,en,ru") ?? "ka").split(",");
const voiceName = opt("voice", "Achird")!;
const model = opt("model", "gemini-3.8-flash-tts")!;
const only = opt("only")?.split(",").map(Number) ?? null;
/** How the coach sounds: the same direction in every language. */
const STYLE =
  "a warm, encouraging youth football coach talking to 9 to 13 year olds: clear, friendly, upbeat, a little slow";

type Json = Record<string, unknown>;
const lesson = JSON.parse(readFileSync(resolve(file), "utf8")) as Json & {
  id: string;
  steps: Json[];
};
const step = lesson.steps.find(
  (s) => s.kind === "animation" && Array.isArray(s.story),
);
if (!step) {
  console.error(`${lesson.id}: no story to voice`);
  process.exit(1);
}
const story = step.story as (Json & {
  say: Record<string, string>;
  voice?: Record<string, unknown>;
  predict?: {
    question: Record<string, string>;
    voice?: Record<string, unknown>;
  };
})[];
const dir = resolve(opt("out", join(root, "voices"))!, lesson.id);
mkdirSync(dir, { recursive: true });
const manifestPath = join(dir, "manifest.json");
const manifest: Record<string, { hash: string; ms: number; keyMs?: number }> =
  existsSync(manifestPath)
    ? (JSON.parse(readFileSync(manifestPath, "utf8")) as Record<
        string,
        { hash: string; ms: number; keyMs?: number }
      >)
    : {};

/** A WAV's length from its header (the data chunk's size over the byte rate). */
function wavMs(buf: Buffer): number {
  const byteRate = buf.readUInt32LE(28);
  let p = 12;
  while (p + 8 <= buf.length) {
    const id = buf.toString("ascii", p, p + 4);
    const size = buf.readUInt32LE(p + 4);
    if (id === "data")
      return Math.round((Math.min(size, buf.length - p - 8) / byteRate) * 1000);
    p += 8 + size + (size % 2);
  }
  throw new Error("not a WAV file (no data chunk)");
}

async function speak(text: string): Promise<Buffer> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": KEY! },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text, speech_metadata: { style: STYLE } }],
          },
        ],
        generationConfig: {
          responseModalities: ["AUDIO"],
          speechConfig: { voiceConfig: { voice: voiceName } },
        },
      }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      candidates?: {
        content?: {
          parts?: { inlineData?: { data?: string; mimeType?: string } }[];
        };
      }[];
      error?: { message?: string; status?: string };
    };
    if (res.ok) {
      const part = body.candidates?.[0]?.content?.parts?.find(
        (p) => p.inlineData?.data,
      );
      if (!part?.inlineData?.data) throw new Error("the answer has no audio");
      return Buffer.from(part.inlineData.data, "base64");
    }
    // Busy or rate-limited: wait and try again (a few times).
    if ((res.status === 429 || res.status >= 500) && attempt < 5) {
      await new Promise((r) => setTimeout(r, 2000 * attempt));
      continue;
    }
    throw new Error(
      `Gemini ${String(res.status)} ${body.error?.status ?? ""}: ${body.error?.message ?? "no details"}`,
    );
  }
}

interface Job {
  beat: number;
  lang: string;
  text: string;
  key: { start: number; end: number } | null;
  path: string;
  rel: string;
  /** E315: the question's voice, not the caption's. */
  ask?: boolean;
}
const jobs: Job[] = [];
story.forEach((beat, i) => {
  if (only && !only.includes(i)) return;
  for (const lang of langs) {
    const raw = beat.say[lang];
    if (!raw) continue;
    const cap = parseCaption(raw);
    const rel = `${lesson.id}/${String(i)}.${lang}.wav`;
    jobs.push({
      beat: i,
      lang,
      text: cap.text,
      key: cap.key,
      path: join(dir, `${String(i)}.${lang}.wav`),
      rel,
    });
    // E315: the question is read aloud too (no key word, so nothing to align)
    const q = beat.predict?.question[lang];
    if (q)
      jobs.push({
        beat: i,
        lang,
        text: q,
        key: null,
        path: join(dir, `${String(i)}.q.${lang}.wav`),
        rel: `${lesson.id}/${String(i)}.q.${lang}.wav`,
        ask: true,
      });
  }
});

let made = 0;
for (const j of jobs) {
  const hash = createHash("sha256")
    .update(JSON.stringify([j.text, voiceName, model, STYLE]))
    .digest("hex")
    .slice(0, 16);
  const have = manifest[j.rel];
  if (!flag("force") && have?.hash === hash && existsSync(j.path)) continue;
  process.stdout.write(
    `speaking beat ${String(j.beat)}${j.ask ? " question" : ""} ${j.lang} … `,
  );
  const wav = await speak(j.text);
  writeFileSync(j.path, wav);
  manifest[j.rel] = { hash, ms: wavMs(wav) };
  made += 1;
  console.log(`${String(manifest[j.rel]!.ms)} ms`);
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
}
console.log(
  `${String(made)} new voice file(s), ${String(jobs.length - made)} kept.`,
);

// When does the key word start? Forced alignment of the known caption against the audio.
if (!flag("no-align")) {
  const todo = jobs.filter(
    (j) => j.key && manifest[j.rel]?.keyMs === undefined,
  );
  if (todo.length) {
    const req = join(dir, ".align.json");
    writeFileSync(
      req,
      JSON.stringify(
        todo.map((j) => ({
          id: j.rel,
          wav: j.path,
          text: j.text,
          lang: j.lang,
          keyStart: j.key!.start,
        })),
      ),
    );
    console.log(`finding the key word in ${String(todo.length)} file(s) …`);
    const out = execFileSync("python", [join(root, "scripts/align.py"), req], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
      env: { ...process.env, PYTHONIOENCODING: "utf-8" },
    });
    const found = JSON.parse(out) as Record<string, number | null>;
    for (const [id, ms] of Object.entries(found))
      if (ms !== null && manifest[id]) manifest[id].keyMs = ms;
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  }
}

// The app gets AAC (.m4a, about a tenth of the WAV's size); the WAV stays here as the master.
const m4a = (j: Job) => j.path.replace(/\.wav$/, ".m4a");
for (const j of jobs) {
  if (
    !manifest[j.rel] ||
    (existsSync(m4a(j)) && statSync(m4a(j)).mtimeMs >= statSync(j.path).mtimeMs)
  )
    continue;
  execFileSync("ffmpeg", [
    "-y",
    "-loglevel",
    "error",
    "-i",
    j.path,
    "-c:a",
    "aac",
    "-b:a",
    "64k",
    m4a(j),
  ]);
}

// The lesson with its voices, ready for the reel and the app.
for (const j of jobs) {
  const m = manifest[j.rel];
  if (!m) continue;
  const beat = story[j.beat]!;
  const keyMs = m.keyMs !== undefined && m.keyMs < m.ms ? m.keyMs : undefined;
  const file = j.rel.replace(/\.wav$/, ".m4a");
  if (j.ask && beat.predict)
    beat.predict.voice = {
      ...(beat.predict.voice ?? {}),
      [j.lang]: { file, ms: m.ms },
    };
  else
    beat.voice = {
      ...(beat.voice ?? {}),
      [j.lang]: { file, ms: m.ms, ...(keyMs !== undefined ? { keyMs } : {}) },
    };
}
const outLesson = join(dir, `${lesson.id}.json`);
writeFileSync(outLesson, JSON.stringify(lesson, null, 2) + "\n");
console.log(`✓ ${outLesson}`);
const missing = jobs.filter(
  (j) => j.key && manifest[j.rel]?.keyMs === undefined,
);
if (missing.length && !flag("no-align"))
  console.warn(`no key timing for: ${missing.map((j) => j.rel).join(", ")}`);
