// The team dashboard's numbers (docs/pm/specs/team-dashboard.md):
//
//   pnpm team-stats [--transcripts <dir>] [--out out/team-stats.json]
//
// Reads every sub-agent run from Claude Code's transcripts (~/.claude/projects/<this repo>/), the
// review, feedback and decision files, reels/known-errors.md and the git log, and writes one JSON
// with each role's KPIs and points, per reel and overall. The Studio's Team page shows it.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { collect, transcriptsDir } from "../packages/team-stats/src/index.ts";

const root = fileURLToPath(new URL("..", import.meta.url));
const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const transcripts = opt("transcripts") ?? transcriptsDir(root);
const out = resolve(opt("out") ?? join(root, "out/team-stats.json"));
const stats = collect(root, { transcripts });
mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, `${JSON.stringify(stats, null, 2)}\n`);

const k = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : `${Math.round(n / 1e3)}k`);
console.log(`${stats.runs.length} runs from ${transcripts}`);
console.log(
  `${stats.reviews.length} reviews, ${stats.feedback.length} feedback points, ${stats.overrides.length} overrides\n`,
);
console.log("role                score runs  1st pass  rej esc catch overr missed  tokens    cost");
for (const r of stats.roles) {
  const a = r.all;
  console.log(
    [
      r.role.padEnd(19),
      String(a.score ?? "-").padStart(5),
      String(a.runs).padStart(4),
      (a.firstPass.of ? `${a.firstPass.passed}/${a.firstPass.of}` : "-").padStart(9),
      String(a.rejections.length).padStart(4),
      String(a.escapes.length).padStart(3),
      String(a.catches.length).padStart(5),
      String(a.overruled.length).padStart(5),
      String(a.missed.length).padStart(6),
      k(a.tokens).padStart(7),
      (a.cost === null ? "?" : `$${a.cost.toFixed(2)}`).padStart(7),
    ].join(" "),
  );
}
if (stats.unassigned.length) console.log(`\nNot counted (no role): ${stats.unassigned.join("; ")}`);
console.log(`\nWrote ${out}`);
