#!/usr/bin/env node
/**
 * Render a lesson story as reels, one MP4 per language (E280):
 *
 *   pnpm reel <lesson.json> [--lang ka,en,ru] [--out out/] [--voice <dir>]
 *
 * The lesson plays with the app's own code (vendor/steadyball, pinned by the git submodule).
 * --voice: a folder holding the lesson's voice files under their paths in the lesson (as in the
 * lesson-audio bucket); beats without a file are silent and hold long enough to read.
 */
import { execFileSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { findChrome } from "./find-chrome.mjs";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const pkg = join(root, "packages/reels");
// Remotion's CLI run with this Node (no npx: spawning npx.cmd without a shell fails on Windows).
const remotionCli = join(pkg, "node_modules/@remotion/cli/remotion-cli.js");
const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : dflt;
};
const file = args.find(
  (a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"),
);
if (!file) {
  console.error(
    "usage: pnpm reel <lesson.json> [--lang ka,en,ru] [--out out/] [--voice <dir>]",
  );
  process.exit(1);
}
const lesson = JSON.parse(readFileSync(resolve(file), "utf8"));
const langs = opt("lang", "ka").split(",");
const out = resolve(opt("out", "out"));
const voiceDir = opt("voice", null);
mkdirSync(out, { recursive: true });

// The pitch's sounds come from the app, so they are the same as the app's.
const sfxFrom = join(root, "vendor/steadyball/apps/mobile/assets/sfx");
mkdirSync(join(pkg, "public/sfx"), { recursive: true });
for (const f of readdirSync(sfxFrom))
  copyFileSync(join(sfxFrom, f), join(pkg, "public/sfx", f));

const story =
  lesson.steps.find((s) => s.kind === "animation" && Array.isArray(s.story))
    ?.story ?? [];
const seconds = (p) =>
  Number(
    execFileSync("ffprobe", [
      "-v",
      "error",
      "-show_entries",
      "format=duration",
      "-of",
      "csv=p=0",
      p,
    ])
      .toString()
      .trim(),
  );

// A Chrome already on this machine (Remotion's own download stalls here, E318).
const chrome = findChrome();
console.log(
  chrome
    ? `rendering with ${chrome}`
    : "no Chrome found: Remotion will try to download one",
);

for (const lang of langs) {
  const voices = {};
  if (voiceDir) {
    mkdirSync(join(pkg, "public/voice"), { recursive: true });
    story.forEach((beat, i) => {
      // a path, or { file, ms, keyMs } as `pnpm voice` writes it (E314)
      const ref = beat.voice?.[lang];
      const path = typeof ref === "string" ? ref : ref?.file;
      if (!path) return;
      const src = join(resolve(voiceDir), path);
      if (!existsSync(src))
        return console.warn(`no voice file for beat ${i + 1}: ${path}`);
      const name = `${lang}-${i}-${basename(path)}`;
      copyFileSync(src, join(pkg, "public/voice", name));
      const ms =
        typeof ref === "object" && ref.ms
          ? ref.ms
          : Math.round(seconds(src) * 1000);
      const keyMs = typeof ref === "object" ? ref.keyMs : undefined;
      voices[i] = {
        src: `voice/${name}`,
        ms,
        ...(keyMs !== undefined ? { keyMs } : {}),
      };
    });
  }
  // E315: each question's own voice, played when the question appears
  const asks = {};
  if (voiceDir)
    story.forEach((beat, i) => {
      const ref = beat.predict?.voice?.[lang];
      const path = typeof ref === "string" ? ref : ref?.file;
      if (!path) return;
      const src = join(resolve(voiceDir), path);
      if (!existsSync(src))
        return console.warn(`no question voice for beat ${i + 1}: ${path}`);
      const name = `${lang}-${i}-q-${basename(path)}`;
      copyFileSync(src, join(pkg, "public/voice", name));
      asks[i] = { src: `voice/${name}` };
    });
  const props = join(out, `.props-${lang}.json`);
  writeFileSync(props, JSON.stringify({ lesson, lang, voices, asks }));
  const dest = join(out, `${lesson.id}.${lang}.mp4`);
  const tmp = join(out, `.${lesson.id}.${lang}.tmp.mp4`);
  const browser = chrome ? ["--browser-executable", chrome] : [];
  console.log(`rendering ${basename(dest)} …`);
  execFileSync(
    process.execPath,
    [
      remotionCli,
      "render",
      "src/index.tsx",
      "Reel",
      tmp,
      `--props=${props}`,
      "--crf=20",
      "--x264-preset=veryfast",
      ...browser,
    ],
    { cwd: pkg, stdio: "inherit" },
  );
  console.log(`✓ ${place(tmp, dest)}`);
}

/**
 * Put the finished reel in place. On Windows a file open in a video player can't be replaced: try
 * for a few seconds, then keep the new reel beside it ("<name> (new).mp4") and say so.
 */
function place(from, to) {
  for (let i = 0; i < 10; i++) {
    try {
      renameSync(from, to);
      return to;
    } catch (e) {
      if (!["EPERM", "EBUSY", "EACCES"].includes(e.code)) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 300);
    }
  }
  const alt = to.replace(/\.mp4$/, " (new).mp4");
  rmSync(alt, { force: true });
  renameSync(from, alt);
  console.warn(
    `${basename(to)} is open in another program, so the new reel is ${basename(alt)}`,
  );
  return alt;
}
