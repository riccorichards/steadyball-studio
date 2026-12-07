#!/usr/bin/env node
/**
 * "Create MP4" (E318): a lesson in, everything for it out, in one go:
 *
 *   pnpm create-reel <lesson.json> [--lang ka,en,ru] [--voice Achird] [--out out/]
 *
 *   1. voices: one Gemini take per language, cut into lines (scripts/voice.ts; a take whose script
 *      hasn't changed is reused from voices/, so running it again costs nothing);
 *   2. the reels: one MP4 per language (scripts/reel.mjs);
 *   3. the app's files: out/<id>/<id>.zip (the lesson and its voices: drop it into Admin → Content
 *      → Import, E319), and the same unpacked: out/<id>/<id>.json and
 *      out/<id>/lesson-audio/<id>/*.m4a (under their paths in the lesson-audio bucket).
 *
 * Progress lines start with "▸ " (a step) so the Studio's Reels page can show them; the last line
 * is "✓ done <folder>" or "✗ <reason>".
 */
import { spawn } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { zipSync } from "fflate";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name, dflt) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? (args[i + 1] ?? dflt) : dflt;
};
const file = args.find(
  (a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"),
);
if (!file) {
  console.error(
    "usage: pnpm create-reel <lesson.json> [--lang ka,en,ru] [--voice Achird] [--out out/]",
  );
  process.exit(2);
}
const langs = opt("lang", "ka,en,ru");
const voice = opt("voice", "Achird");
const lesson = JSON.parse(readFileSync(resolve(file), "utf8"));
const id = lesson.id;
const out = resolve(opt("out", join(root, "out")), id);
const cache = join(root, "voices");

/** Run a step with this Node, its output passed through line by line. */
function run(label, script, argv) {
  console.log(`▸ ${label}`);
  const cmd = script.endsWith(".ts")
    ? [join(root, "node_modules/tsx/dist/cli.mjs"), script, ...argv]
    : [script, ...argv];
  return new Promise((ok, fail) => {
    const p = spawn(process.execPath, cmd, {
      cwd: root,
      stdio: ["ignore", "inherit", "inherit"],
    });
    p.on("error", fail);
    p.on("close", (code) =>
      code === 0
        ? ok()
        : fail(new Error(`${label} stopped (exit ${String(code)})`)),
    );
  });
}

try {
  mkdirSync(out, { recursive: true });
  await run(`voices (${langs})`, join(root, "scripts/voice.ts"), [
    resolve(file),
    "--lang",
    langs,
    "--voice",
    voice,
    "--out",
    cache,
  ]);
  const voiced = join(cache, id, `${id}.json`);
  await run(`reels (${langs})`, join(root, "scripts/reel.mjs"), [
    voiced,
    "--lang",
    langs,
    "--voice",
    cache,
    "--out",
    out,
  ]);

  console.log("▸ files for the app");
  copyFileSync(voiced, join(out, `${id}.json`));
  // only the voice files this lesson uses, under their bucket paths
  const audio = join(out, "lesson-audio");
  rmSync(audio, { recursive: true, force: true });
  const story =
    JSON.parse(readFileSync(voiced, "utf8")).steps.find((s) =>
      Array.isArray(s.story),
    )?.story ?? [];
  const refs = story.flatMap((b) => [
    ...Object.values(b.voice ?? {}),
    ...Object.values(b.predict?.voice ?? {}),
  ]);
  let n = 0;
  // E319: one zip for the admin's Content import: the lesson and its voices (already AAC, so stored)
  const zip = { [`${id}.json`]: [readFileSync(voiced), { level: 6 }] };
  for (const ref of refs) {
    const path = typeof ref === "string" ? ref : ref?.file;
    if (!path || !existsSync(join(cache, path))) continue;
    mkdirSync(dirname(join(audio, path)), { recursive: true });
    copyFileSync(join(cache, path), join(audio, path));
    zip[`lesson-audio/${path}`] = [
      readFileSync(join(cache, path)),
      { level: 0 },
    ];
    n += 1;
  }
  console.log(`  ${String(n)} voice files in lesson-audio/${id}/`);
  writeFileSync(join(out, `${id}.zip`), zipSync(zip));
  for (const l of langs.split(","))
    rmSync(join(out, `.props-${l}.json`), { force: true });
  console.log(
    `  ${id}.zip: the lesson and its voices, for Admin → Content → Import`,
  );
  console.log(`✓ done ${out}`);
} catch (e) {
  console.log(`✗ ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
}
