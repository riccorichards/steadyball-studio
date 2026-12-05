// Make a lesson story's voices with Gemini TTS (E314, E316 in the app's decisions):
//
//   pnpm voice <lesson.json> [--lang ka,en,ru] [--voice Achird] [--model gemini-3.8-flash-tts]
//                            [--out voices/] [--force]
//
// Per language, ONE call reads the whole story as one script (every caption, and each question
// after its beat's caption), so the coach sounds the same from the first line to the last; line by
// line, every call came out a little different. scripts/align.py then finds every word in the
// recording (forced alignment: we know the text), cuts it into lines and finds when each line's
// key word starts. Each line becomes voices/<lesson id>/<beat>[.q].<lang>.<hash>.m4a, and the
// lesson is written with `voice: { <lang>: { file, ms, keyMs } }` on every beat (and on every
// question), ready for `pnpm reel --voice` and for the app's lesson-audio bucket.
//
// Georgian ordinals written with digits (მე-9, მე-6-ს) are read out in words (მეცხრე, მეექვსეს):
// the caption keeps the digits, the voice says the word (Gemini read "მე-9" as a number).
//
// The key comes only from the GEMINI_API_KEY environment variable and is sent only in the request
// header; it is never printed, logged or written to a file. A language whose script, voice, model
// and style haven't changed is not recorded again (no second charge); --force records it again.
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseCaption } from "../vendor/steadyball/packages/content/src/caption.ts";
import { spokenKa } from "./spoken-ka.ts";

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
    "usage: pnpm voice <lesson.json> [--lang ka,en,ru] [--voice Achird] [--model …] [--out voices/] [--force]",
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
/** How the coach sounds: the same direction in every language, for the whole script. */
const STYLE =
  "one warm, encouraging youth football coach explaining a move to 9 to 13 year olds: clear, friendly, calm and steady, a little slow, the same voice and energy from the first line to the last, a short pause between lines";

type Json = Record<string, unknown>;
type VoiceSet = Record<string, unknown>;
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
  voice?: VoiceSet;
  predict?: { question: Record<string, string>; voice?: VoiceSet };
})[];
const dir = resolve(opt("out", join(root, "voices"))!, lesson.id);
mkdirSync(dir, { recursive: true });

interface Cut {
  startMs: number;
  endMs: number;
  keyMs: number | null;
}
interface LangTake {
  hash: string;
  cuts: (Cut | null)[];
}
const manifestPath = join(dir, "manifest.json");
const manifest = (
  existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : {}
) as Record<string, LangTake | undefined>;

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
        content?: { parts?: { inlineData?: { data?: string } }[] };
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

interface Line {
  beat: number;
  ask: boolean;
  /** What the voice says (stars gone; Georgian ordinals in words). */
  text: string;
  keyStart: number | null;
}

// Every language: the ticked ones are recorded if their script changed; the others keep a saved
// take whose script is unchanged, so making one language never drops another's voices.
for (const lang of ["ka", "en", "ru"]) {
  const wanted = langs.includes(lang);
  const lines: Line[] = [];
  story.forEach((beat, i) => {
    const raw = beat.say[lang];
    if (raw) {
      const cap = parseCaption(lang === "ka" ? spokenKa(raw) : raw);
      lines.push({
        beat: i,
        ask: false,
        text: cap.text,
        keyStart: cap.key?.start ?? null,
      });
    }
    const q = beat.predict?.question[lang];
    if (q)
      lines.push({
        beat: i,
        ask: true,
        text: lang === "ka" ? spokenKa(q) : q,
        keyStart: null,
      });
  });
  if (!lines.length) continue;
  const script = lines.map((l) => l.text).join("\n\n");
  const hash = createHash("sha256")
    .update(JSON.stringify([script, voiceName, model, STYLE]))
    .digest("hex")
    .slice(0, 10);
  const master = join(dir, `script.${lang}.${hash}.wav`);
  let take = manifest[lang];

  const saved = take?.hash === hash && existsSync(master);
  if (!wanted && !saved) continue;
  if (wanted && (flag("force") || !saved)) {
    process.stdout.write(
      `recording the ${lang} script (${String(lines.length)} lines) … `,
    );
    const wav = await speak(script);
    writeFileSync(master, wav);
    console.log(`${String(wavMs(wav))} ms`);
    const req = join(dir, `.align.${lang}.json`);
    writeFileSync(
      req,
      JSON.stringify({
        wav: master,
        lang,
        lines: lines.map((l) => ({ text: l.text, keyStart: l.keyStart })),
      }),
    );
    console.log("cutting it into lines …");
    const out = execFileSync("python", [join(root, "scripts/align.py"), req], {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "inherit"],
      env: { ...process.env, PYTHONIOENCODING: "utf-8" },
    });
    take = { hash, cuts: JSON.parse(out) as (Cut | null)[] };
    manifest[lang] = take;
    writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  } else console.log(`${lang}: script unchanged, kept`);
  if (!take) continue;
  const cuts = take.cuts;

  // Each line: cut from the recording with a soft edge, AAC for the app (the WAV stays as master).
  lines.forEach((l, k) => {
    const cut = cuts[k];
    const where = l.ask ? story[l.beat]!.predict! : story[l.beat]!;
    if (!cut) {
      console.warn(
        `${lang} beat ${String(l.beat + 1)}${l.ask ? " question" : ""}: not found in the recording`,
      );
      return;
    }
    const name = `${String(l.beat)}${l.ask ? ".q" : ""}.${lang}.${hash}.m4a`;
    const dest = join(dir, name);
    const ms = cut.endMs - cut.startMs;
    if (!existsSync(dest))
      execFileSync("ffmpeg", [
        "-y",
        "-loglevel",
        "error",
        "-ss",
        (cut.startMs / 1000).toFixed(3),
        "-t",
        (ms / 1000).toFixed(3),
        "-i",
        master,
        "-af",
        `afade=t=in:d=0.02,afade=t=out:st=${Math.max(0, ms / 1000 - 0.08).toFixed(3)}:d=0.08`,
        "-c:a",
        "aac",
        "-b:a",
        "64k",
        dest,
      ]);
    const keyMs =
      cut.keyMs !== null && cut.keyMs >= 0 && cut.keyMs < ms
        ? cut.keyMs
        : undefined;
    where.voice = {
      ...(where.voice ?? {}),
      [lang]: {
        file: `${lesson.id}/${name}`,
        ms,
        ...(keyMs !== undefined ? { keyMs } : {}),
      },
    };
    if (l.keyStart !== null && keyMs === undefined)
      console.warn(`${lang} beat ${String(l.beat + 1)}: no key timing`);
  });
}

const outLesson = join(dir, `${lesson.id}.json`);
writeFileSync(outLesson, JSON.stringify(lesson, null, 2) + "\n");
console.log(`✓ ${outLesson}`);
