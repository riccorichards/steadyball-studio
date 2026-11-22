// Builds @pss/player as one self-contained package for apps outside this repo (SteadyBall).
// Everything except React is bundled in, so the app needs no other @pss packages.
//
//   pnpm bundle:player [copy-to-dir]      e.g. pnpm bundle:player ../steadyball2/vendor/pss-player
import { build } from "tsup";
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const out = resolve("dist-player");
rmSync(out, { recursive: true, force: true });
const version = JSON.parse(readFileSync("packages/player/package.json", "utf8")).version;

await build({
  entry: { index: "scripts/steadyball/entry.ts" },
  outDir: out,
  format: ["esm"],
  target: "es2020",
  dts: { resolve: [/^@pss\//] },
  minify: true,
  tsconfig: "scripts/steadyball/tsconfig.json",
  clean: true,
  splitting: true,
  treeshake: true,
  external: ["react", "react-dom", "react/jsx-runtime"],
  noExternal: [/^@pss\//, "zod", "howler", "canvas-confetti"],
  esbuildOptions(o) {
    o.conditions = ["source"];
    o.jsx = "automatic";
  },
  silent: true,
});

writeFileSync(
  `${out}/package.json`,
  JSON.stringify(
    {
      name: "@pss/player",
      version,
      description: "Pitch Scenario Studio lesson player (bundled). Plays any lesson JSON exported from the Studio.",
      type: "module",
      main: "./index.js",
      types: "./index.d.ts",
      exports: { ".": { types: "./index.d.ts", import: "./index.js", default: "./index.js" } },
      sideEffects: false,
      peerDependencies: { react: "^18.3.0 || ^19.0.0", "react-dom": "^18.3.0 || ^19.0.0" },
      // Only for the type declarations (the code has its own copy bundled in).
      dependencies: { zod: JSON.parse(readFileSync("packages/schema/package.json", "utf8")).dependencies.zod },
    },
    null,
    2,
  ) + "\n",
);
writeFileSync(
  `${out}/README.md`,
  `# @pss/player (bundled)\n\nBuilt from Pitch Scenario Studio with \`pnpm bundle:player\`. Do not edit by hand: rebuild it there.\n\n\`\`\`tsx\nimport { LessonPlayer, validateLesson } from "@pss/player";\nconst r = validateLesson(json);\nif (r.ok) <LessonPlayer lesson={r.value} lang="ka" onComplete={...} onNext={...} />;\n\`\`\`\n`,
);

const target = process.argv[2];
if (target) {
  rmSync(target, { recursive: true, force: true });
  mkdirSync(target, { recursive: true });
  cpSync(out, target, { recursive: true });
  console.log(`copied to ${target}`);
}
console.log(`built ${out}`);
