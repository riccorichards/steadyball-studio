// Check a cinematic reel's shot list (docs/pm/specs/studio-library.md, "The check"):
//
//   pnpm check-cinematic <cinematic.json> [--target social|tiktok|reels|shorts] [--lang en,ka,ru] [--step 100]
//
// Fails (exit 1) when the file doesn't match the schema; a zone, play, shot, edge, brand block or
// copy key doesn't exist (in every language) or a voice file is missing; a voice line runs past the
// next one; a text or key drawing leaves the safe area of the target's platforms (the same profiles
// as check-reel: docs/pm/data/platforms.json); a page rule is broken; or the reel's length is outside
// its series' range. Every failure names the beat, the time and the element.
import { relative } from "node:path";
import { CINE_RULES, formatCineFindings } from "../packages/cinema/src/index";
import { checkLoaded, loadCinematic, profilesOf } from "./cinematic-io";

const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const file = args.find((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
if (!file) {
  console.error("Usage: pnpm check-cinematic <cinematic.json> [--target social|tiktok|reels|shorts] [--lang en,ka,ru] [--step 100]");
  process.exit(2);
}
const target = opt("target") ?? "social";
let profiles;
try {
  profiles = profilesOf(target);
} catch (e) {
  console.error((e as Error).message);
  process.exit(2);
}
const langs = opt("lang")?.split(",") ?? ["en", "ka", "ru"];
const stepMs = Number(opt("step") ?? 100) || 100;
const io = loadCinematic(file);
const findings = checkLoaded(io, { target, langs, stepMs });

console.log(`check-cinematic --target ${target} (${Object.values(profiles).map((p) => p.name).join(", ")}), ${langs.join(", ")}, every ${stepMs} ms`);
for (const [rule, text] of Object.entries(CINE_RULES)) {
  const n = findings.filter((f) => f.rule === rule).length;
  console.log(`${n ? "✗" : "✓"} ${rule}: ${text}${n ? ` (${n})` : ""}`);
}
if (findings.length) {
  console.log("");
  for (const line of formatCineFindings(findings)) console.log(line);
}
console.log(`\n${findings.length ? `${findings.length} problem(s)` : "No problems"} in ${relative(process.cwd(), io.path)}`);
process.exit(findings.length ? 1 : 0);
