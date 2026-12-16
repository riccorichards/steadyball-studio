// Make a first draft of a reel from its director file (docs/pm/specs/reel-director.md, phase 5):
//
//   pnpm draft-reel reels/<id>/director.json [--json]
//
// No AI, no voices, no paid call. Writes next to the director file a shot list and a placeholder
// copy.json in one default format (packages/cinema/src/draft.ts): the live open, one beat per take
// and per note (the notes as captions, the camera from their tags, the takes' drawings), the rule,
// the ask and the end card. Never over a hand-made file: a cinematic.json (or copy.json) without
// "_madeBy": "draft-reel" stays, and the draft goes to cinematic.draft.json (copy.draft.json).
// Fails (exit 1) when check-director fails. Then: pnpm check-cinematic <the shot list>, and
// pnpm render-cinematic <the shot list> en --draft (the render is <id>-draft-en.mp4).
// --json prints { cinematic, copy, id } (the paths written, the draft's id) for the Studio.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { checkDirector, draftReel, draftTargets, formatDirectorFindings } from "../packages/cinema/src/index";
import { parseDirectorFile, parsePlayFile } from "../packages/schema/src/index";
import { PLAYS_DIR, readPlayFile } from "./play-io";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
if (!file) {
  console.error("Usage: pnpm draft-reel reels/<id>/director.json [--json]");
  process.exit(2);
}
const path = resolve(file), dir = dirname(path), id = basename(dir);
const fail = (lines: string[]) => {
  for (const l of lines) console.error(l);
  process.exit(1);
};
if (!existsSync(path)) fail([`No director file ${file}`]);
const raw = JSON.parse(readFileSync(path, "utf8")) as unknown;
const dirs = [join(dir, "plays"), PLAYS_DIR].filter((d) => existsSync(d));
const load = (name: string) => {
  for (const d of dirs) {
    const j = readPlayFile(name, d);
    if (j !== undefined) return j;
  }
  return undefined;
};
const problems = checkDirector(raw, load).filter((f) => !f.warning);
if (problems.length) fail(["check-director fails: fix the director file first.", ...formatDirectorFindings(problems)]);
const director = parseDirectorFile(raw);
const play = parsePlayFile(load(director.ok ? director.value.play : ""));
if (!director.ok || !play.ok) fail(["The director file or its play doesn't parse"]);
if (!/^[a-z0-9][a-z0-9-]{0,57}$/.test(id)) fail([`The director file's folder "${id}" is no reel id (small letters, digits and dashes)`]);

const read = (f: string) => (existsSync(join(dir, f)) ? (JSON.parse(readFileSync(join(dir, f), "utf8")) as unknown) : undefined);
const to = draftTargets({ cinematic: read("cinematic.json"), copy: read("copy.json") });
const draft = draftReel(director.ok ? director.value : (undefined as never), play.ok ? play.value : (undefined as never), id, to.copy);
writeFileSync(join(dir, to.cinematic), `${JSON.stringify(draft.cinematic, null, 2)}\n`);
writeFileSync(join(dir, to.copy), `${JSON.stringify(draft.copy, null, 2)}\n`);
const rel = (f: string) => relative(process.cwd(), join(dir, f)).replace(/\\/g, "/");
if (args.includes("--json")) console.log(JSON.stringify({ cinematic: rel(to.cinematic), copy: rel(to.copy), id: draft.cinematic.id }));
else {
  const total = draft.cinematic.beats.reduce((s, b) => s + b.d, 0);
  console.log(`Draft ${draft.cinematic.id}: ${draft.cinematic.beats.length} beats, ${total.toFixed(1)} s (${draft.cinematic.beats.map((b) => b.id).join(", ")})`);
  for (const f of [to.cinematic, to.copy]) console.log(`-> ${rel(f)}${f.includes(".draft.") ? " (a hand-made file is next to it: left as it was)" : ""}`);
  console.log(`Next: pnpm check-cinematic ${rel(to.cinematic)} && pnpm render-cinematic ${rel(to.cinematic)} en --draft`);
}
