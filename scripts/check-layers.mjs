// D1: packages may only import from layers below them. Run: pnpm check:layers
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));

/** Layer rank per package. A package may import packages of a lower rank, plus the explicit extras. */
const LAYERS = {
  geometry: { rank: 0, layer: "core" },
  schema: { rank: 1, layer: "core", allow: ["geometry"] },
  sim: { rank: 2, layer: "logic" },
  rules: { rank: 3, layer: "logic" },
  checker: { rank: 4, layer: "logic" },
  compiler: { rank: 4, layer: "logic", allow: ["checker"] },
  "checker-render": { rank: 5, layer: "logic", dom: true },
  player: { rank: 6, layer: "ui", dom: true },
  studio: { rank: 7, layer: "ui", dom: true },
  // E280: reels use only the app's packages (@steadyball/*, from vendor/), never the Studio's own.
  reels: { rank: 7, layer: "ui", dom: true, only: [] },
  // the reel team's dashboard numbers: Node only, reads files, imports no other package
  "team-stats": { rank: 7, layer: "tools", only: [] },
  // the cinematic reel library (studio-library spec): the Pitch Map scene draws SVG, reads only the shot-list schema
  cinema: { rank: 7, layer: "ui", dom: true, only: ["schema"] },
  "adapter-local": { rank: 2, layer: "adapters", only: ["schema"] },
  "adapter-supabase": { rank: 2, layer: "adapters", only: ["schema"] },
};

const files = (dir) =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx|mts)$/.test(f) ? [p] : [];
  });

const problems = [];
const pkgsDir = join(root, "packages");
for (const name of readdirSync(pkgsDir)) {
  const src = join(pkgsDir, name, "src");
  if (!existsSync(src)) continue;
  const me = LAYERS[name];
  if (!me) {
    problems.push(`packages/${name}: not in the layer table (scripts/check-layers.mjs)`);
    continue;
  }
  const pkg = JSON.parse(readFileSync(join(pkgsDir, name, "package.json"), "utf8"));
  const declared = new Set(Object.keys({ ...pkg.dependencies, ...pkg.peerDependencies }));
  for (const file of files(src)) {
    const text = readFileSync(file, "utf8");
    const rel = file.slice(root.length);
    for (const m of text.matchAll(/from\s+["']@pss\/([\w-]+)["']/g)) {
      const dep = m[1];
      const them = LAYERS[dep];
      const allowed = me.only
        ? me.only.includes(dep)
        : them && (them.rank < me.rank || (me.allow ?? []).includes(dep));
      if (!allowed) problems.push(`${rel}: ${name} (${me.layer}) may not import @pss/${dep}`);
      if (!declared.has(`@pss/${dep}`)) problems.push(`${rel}: imports @pss/${dep} but package.json does not list it`);
    }
    if (!me.dom && /\b(document|window|navigator|localStorage)\./.test(text.replace(/\/\/.*$|\/\*[\s\S]*?\*\//gm, ""))) {
      problems.push(`${rel}: ${name} must run without a DOM`);
    }
  }
}

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("Layer rules OK");
