// Make a cinematic reel end to end, from its shot list:
//
//   pnpm make-cinematic <cinematic.json> [--draft] [--target social]
//
// 1. check (as pnpm check-cinematic; voice lengths are not known yet, so the voice rule waits);
// 2. voice, only the lines whose text changed since the last take (pnpm voice-cinematic): a re-run
//    after a camera fix makes no paid call;
// 3. check again, with the measured voice lengths;
// 4. render ka, en, ru, and tr when copy.json has a tr block (pnpm render-cinematic).
// It prints only the problems and the MP4 paths; it stops at the first step with a problem.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join, relative } from "node:path";
import { formatCineFindings } from "../packages/cinema/src/index";
import { parseCinematic } from "../packages/schema/src/index";
import { checkLoaded, forgetLengths, loadCinematic, root } from "./cinematic-io";
import { masterDirOf, planVoice, realDeps, recordVoice, voiceLines } from "./cinematic-voice";

const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const file = args.find((a, i) => !a.startsWith("--") && args[i - 1] !== "--target");
if (!file) {
  console.error("Usage: pnpm make-cinematic <cinematic.json> [--draft] [--target social]");
  process.exit(2);
}
const target = opt("target") ?? "social";
const stop = (lines: string[]) => {
  for (const l of lines) console.error(l);
  process.exit(1);
};
const io = loadCinematic(file);
const LANGS: string[] = io.langs;

// 1. check before any paid call: a missing voice file counts as 0 s, and the voice rule waits for the takes
const first = checkLoaded(io, { target, voiceSeconds: (l, lang) => io.voiceSeconds(l, lang) ?? 0 }).filter((f) => f.rule !== "voice");
if (first.length) stop(formatCineFindings(first));
const parsed = parseCinematic(io.raw);
if (!parsed.ok) stop(["✗ schema"]);
const list = parsed.ok ? parsed.value : (undefined as never);

// 2. voice: only the changed lines
const { record } = planVoice(voiceLines(list, io.copy, LANGS, io.voiceDir), io.voiceDir);
if (record.length) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) stop([`✗ voice: ${record.length} line(s) changed (${record.map((l) => `${l.line}.${l.lang}`).join(", ")}) and GEMINI_API_KEY is not set`]);
  const { missed } = await recordVoice(record, { reel: list.id, voiceDir: io.voiceDir, masterDir: masterDirOf(list.id), deps: realDeps(key!) });
  if (missed.length) stop(missed.map((l) => `✗ voice: ${l.line}.${l.lang} was not found in the recording`));
  forgetLengths();
}

// 3. check with the measured lengths
const second = checkLoaded(io, { target });
if (second.length) stop(formatCineFindings(second));

// 4. render
for (const lang of LANGS) {
  const r = spawnSync(process.execPath, ["--import", "tsx", "--conditions=source", join(root, "scripts/render-cinematic.ts"), io.path, lang, ...(args.includes("--draft") ? ["--draft"] : [])], { cwd: root, encoding: "utf8" });
  const mp4 = join(io.project, "renders/cinematic", `${list.id}-${lang}.mp4`);
  if (r.status !== 0 || !existsSync(mp4)) stop([`✗ render ${lang} failed:`, ...`${r.stdout ?? ""}${r.stderr ?? ""}`.trim().split("\n").slice(-15)]);
  console.log(relative(process.cwd(), mp4));
}
