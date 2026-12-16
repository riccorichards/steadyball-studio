// Check a reel's layout against the platforms it is posted to (docs/pm/specs/platform-targets.md):
//
//   pnpm check-reel <lesson.json> [--target social|tiktok|reels|shorts|app] [--lang en,ka,ru] [--step 100]
//
// social (the default) checks TikTok, Instagram/Facebook Reels and YouTube Shorts at once: the area
// safe on all three. The profiles are data: docs/pm/data/platforms.json. On every sampled frame of the
// planned reel (packages/reels, the layout the renderer paints): the words inside the safe area, the
// key drawings, the beat's players and the ball inside it, nothing the beat is about under a caption,
// title or answer, and the end card inside it. --target app runs the app's own validator instead
// (vendor/steadyball, with the lesson's seed folder when there is one) and no social rules.
// Exits 1 on any failure.
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join, relative, resolve } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import type { Lang } from "../vendor/steadyball/packages/i18n/src/index.ts";
import {
  RULES,
  checkReel,
  formatFindings,
  profilesFor,
  type PlatformsFile,
} from "../packages/reels/src/safe-area.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const file = args.find((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
const target = opt("target") ?? "social";
if (!file) {
  console.error("Usage: pnpm check-reel <lesson.json> [--target social|tiktok|reels|shorts|app] [--lang en,ka,ru] [--step 100]");
  process.exit(2);
}
const path = resolve(file);
const lesson = JSON.parse(readFileSync(path, "utf8")) as { id?: string };

if (target === "app") {
  // The app plays the lesson in its own frame, with none of the platforms' UI: its own rules only.
  const vendor = join(root, "vendor/steadyball");
  const id = lesson.id ?? basename(dirname(path));
  const seed = join(vendor, "supabase/seed/content", id);
  const inputs = [relative(vendor, path), ...(existsSync(seed) ? [relative(vendor, seed)] : [])];
  console.log(`check-reel --target app: the app's validator on ${inputs.join(" ")}`);
  const r = spawnSync("pnpm", ["--silent", "validate", ...inputs], { cwd: vendor, stdio: "inherit", shell: true });
  process.exit(r.status ?? 1);
}

const platforms = JSON.parse(readFileSync(join(root, "docs/pm/data/platforms.json"), "utf8")) as PlatformsFile;
let profiles;
try {
  profiles = profilesFor(platforms, target);
} catch (e) {
  console.error(`${(e as Error).message}. Targets: app, ${[...Object.keys(platforms.groups), ...Object.keys(platforms.profiles)].join(", ")}`);
  process.exit(2);
}
const langs = (opt("lang")?.split(",") ?? ["en", "ka", "ru"]) as Lang[];
const stepMs = Number(opt("step") ?? 100) || 100;
const findings = checkReel(lesson, { profiles, langs, stepMs });

console.log(
  `check-reel --target ${target} (${Object.values(profiles).map((p) => p.name).join(", ")}), ${langs.join(", ")}, every ${stepMs} ms`,
);
for (const [rule, text] of Object.entries(RULES)) {
  const n = new Set(findings.filter((f) => f.rule === rule).map((f) => `${f.where}|${f.element}`)).size;
  console.log(`${n ? "✗" : "✓"} ${rule}: ${text}${n ? ` (${n})` : ""}`);
}
if (findings.length) {
  console.log("");
  for (const line of formatFindings(findings)) console.log(line);
}
console.log(`\n${findings.length ? `${findings.length} problem(s)` : "No problems"} in ${relative(process.cwd(), path)}`);
process.exit(findings.length ? 1 : 0);
