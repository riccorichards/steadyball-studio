// The voice of a cinematic reel, straight from copy.json's voice lines (pnpm voice-cinematic,
// pnpm make-cinematic). Same coach as pnpm voice: one Gemini take per language (the lines to record,
// read as one script, so they sound alike), cut into lines by scripts/align.py, each line written
// where render-cinematic reads it: assets/voice/<reel id>/<line>.<lang>.m4a.
//
// takes.json, next to the cut files, keeps each line's hash (its spoken text, voice, model, style
// prompt: the calm coach, or the lively coach with the line's mood). A line whose hash is unchanged
// and whose file exists is never recorded again: a re-run after a camera fix makes no paid call, and
// a changed mood re-records that line only. Lines are recorded one take per language and style (the
// lines of one mood read as one script). A line with no style and no mood keeps a take the posted
// reels made with the calm coach (until its words change, or --force). The WAV masters go to
// voices/<reel id>/ (not committed).
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Cinematic } from "../packages/schema/src/index";
import { copyAt } from "../packages/cinema/src/index";
import { STYLE, TTS_MODEL, TTS_VOICE, speak, voiceStyle } from "./gemini-tts";
import { spokenKa } from "./spoken-ka";

const root = fileURLToPath(new URL("..", import.meta.url));

export interface VoiceLine {
  /** the copy key, and the file's name */
  line: string;
  lang: string;
  /** what the voice says (no stars; Georgian ordinals in words) */
  text: string;
  hash: string;
  file: string;
  /** the style prompt it is spoken with (gemini-tts.ts voiceStyle) */
  style: string;
  /** a calm take of the same words is still good (the line names no style and no mood: a posted reel's take) */
  calmOk: boolean;
}
export interface Cut {
  startMs: number;
  endMs: number;
  keyMs: number | null;
}
/** The paid and the heavy parts, so a test can mock them: the Gemini take, the aligner, ffmpeg. */
export interface VoiceDeps {
  speak: (script: string, style: string) => Promise<Buffer>;
  align: (wav: string, lang: string, texts: string[]) => (Cut | null)[];
  cut: (master: string, cut: Cut, dest: string) => void;
}

export const spokenText = (raw: string, lang: string) => (lang === "ka" ? spokenKa(raw) : raw).replace(/\*/g, "").trim();
/** A take's hash: its words, voice, model and style prompt (default the calm STYLE: the posted takes' hash, unchanged). */
export const lineHash = (text: string, style: string = STYLE) =>
  createHash("sha256").update(JSON.stringify([text, TTS_VOICE, TTS_MODEL, style])).digest("hex").slice(0, 12);

/** Every voice line of the shot list, per language, in the reel's order (each line once). */
export function voiceLines(list: Cinematic, copy: Record<string, unknown>, langs: string[], voiceDir: string): VoiceLine[] {
  // each line once, with the style and mood of its first beat
  const voices = new Map<string, NonNullable<Cinematic["beats"][number]["voice"]>>();
  for (const b of list.beats) if (b.voice && !voices.has(b.voice.line)) voices.set(b.voice.line, b.voice);
  const out: VoiceLine[] = [];
  for (const lang of langs)
    for (const [line, v] of voices) {
      const raw = copyAt(copy[lang], `${line}.voice`);
      if (typeof raw !== "string" || !raw.trim()) throw new Error(`copy.json has no ${lang} voice line "${line}.voice"`);
      const text = spokenText(raw, lang), style = voiceStyle(v.style, v.mood);
      out.push({ line, lang, text, hash: lineHash(text, style), file: join(voiceDir, `${line}.${lang}.m4a`), style, calmOk: !v.style && !v.mood });
    }
  return out;
}

type Takes = Record<string, string>;
const README = "Written by pnpm voice-cinematic: each voice line's hash (its spoken text, voice, model, style). A line whose hash is unchanged is not recorded again.";
export const takesFile = (voiceDir: string) => join(voiceDir, "takes.json");
export function readTakes(voiceDir: string): Takes {
  const f = takesFile(voiceDir);
  return existsSync(f) ? (JSON.parse(readFileSync(f, "utf8")) as Takes) : {};
}
function writeTakes(voiceDir: string, t: Takes) {
  const { _readme, ...lines } = t;
  const sorted = Object.fromEntries(Object.entries(lines).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(takesFile(voiceDir), JSON.stringify({ _readme: README, ...sorted }, null, 2) + "\n");
}
const takeKey = (l: VoiceLine) => `${l.line}.${l.lang}`;

/** Which lines need a new take: a changed text (or voice, model, style), or no file. */
export function planVoice(lines: VoiceLine[], voiceDir: string, o: { force?: boolean } = {}) {
  const takes = readTakes(voiceDir);
  const current = (l: VoiceLine) => takes[takeKey(l)] === l.hash || (l.calmOk && takes[takeKey(l)] === lineHash(l.text));
  const record = lines.filter((l) => o.force || !current(l) || !existsSync(l.file));
  return { record, kept: lines.filter((l) => !record.includes(l)) };
}

/** Mark the cut files that exist as made from today's text (no call): for takes made before takes.json. */
export function adoptVoice(lines: VoiceLine[], voiceDir: string): VoiceLine[] {
  const takes = readTakes(voiceDir);
  const adopted = lines.filter((l) => existsSync(l.file));
  for (const l of adopted) takes[takeKey(l)] = l.hash;
  writeTakes(voiceDir, takes);
  return adopted;
}

/**
 * Record the planned lines: one take per language, cut into lines, each written to its file; the
 * hash is saved after each language, so a failure later keeps what was paid for.
 */
export async function recordVoice(
  record: VoiceLine[],
  o: { reel: string; voiceDir: string; masterDir: string; deps: VoiceDeps; log?: (s: string) => void },
): Promise<{ written: VoiceLine[]; missed: VoiceLine[] }> {
  const log = o.log ?? (() => {});
  const written: VoiceLine[] = [], missed: VoiceLine[] = [];
  mkdirSync(o.voiceDir, { recursive: true });
  mkdirSync(o.masterDir, { recursive: true });
  // one take per language and style prompt: the lines of one mood read as one script
  const groups = [...new Set(record.map((l) => `${l.lang}\u0000${l.style}`))].map((k) => k.split("\u0000") as [string, string]);
  for (const [lang, style] of groups) {
    const lines = record.filter((l) => l.lang === lang && l.style === style);
    const script = lines.map((l) => l.text).join("\n\n");
    const master = join(o.masterDir, `cinematic.${lang}.${lineHash(script, style)}.wav`);
    log(`${lang}: recording ${lines.length} line(s): ${lines.map((l) => l.line).join(", ")}${style === STYLE ? " (calm)" : ""}`);
    writeFileSync(master, await o.deps.speak(script, style));
    const cuts = o.deps.align(master, lang, lines.map((l) => l.text));
    const takes = readTakes(o.voiceDir);
    lines.forEach((l, k) => {
      const c = cuts[k];
      if (!c) return void missed.push(l);
      o.deps.cut(master, c, l.file);
      takes[takeKey(l)] = l.hash;
      written.push(l);
    });
    writeTakes(o.voiceDir, takes);
  }
  return { written, missed };
}

/** The real Gemini, aligner and ffmpeg (the same as pnpm voice). */
export function realDeps(key: string): VoiceDeps {
  return {
    speak: (script, style) => speak(script, { key, style }),
    align: (wav, lang, texts) => {
      const req = `${wav}.align.json`;
      writeFileSync(req, JSON.stringify({ wav, lang, lines: texts.map((text) => ({ text, keyStart: null })) }));
      const out = execFileSync("python", [join(root, "scripts/align.py"), req], {
        encoding: "utf8", stdio: ["ignore", "pipe", "inherit"], env: { ...process.env, PYTHONIOENCODING: "utf-8" },
      });
      return JSON.parse(out) as (Cut | null)[];
    },
    cut: (master, c, dest) => {
      const s = (c.endMs - c.startMs) / 1000;
      execFileSync("ffmpeg", [
        "-y", "-loglevel", "error", "-ss", (c.startMs / 1000).toFixed(3), "-t", s.toFixed(3), "-i", master,
        "-af", `afade=t=in:d=0.02,afade=t=out:st=${Math.max(0, s - 0.08).toFixed(3)}:d=0.08`, "-c:a", "aac", "-b:a", "64k", dest,
      ]);
    },
  };
}
export const masterDirOf = (reel: string) => join(root, "voices", reel);
