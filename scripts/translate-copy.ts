// Write a cinematic reel's Turkish from its English, with Gemini (the same client and model as
// pnpm translate):
//
//   pnpm translate-copy <copy.json> --to tr [--keep] [--dry] [--model gemini-3.8-flash]
//
// ONE call: every English line of copy.json (same keys; one *star* per screen line; voice numbers
// as words), with the series glossary (cinematic/pitch-map/glossary.md) as reference. The answer
// becomes copy.json's `tr` block. When the glossary has no `tr` column yet, the same call drafts it
// and it is written once; after that the glossary is only read.
//   --keep  fill only the lines the tr block lacks (nothing else is sent or changed)
//   --dry   print, write nothing
// Then it prints a short "check by hand" list: missing lines, stars, digits in the voice, length,
// and Gemini's own doubts. The key comes only from GEMINI_API_KEY.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { TEXT_MODEL, askJson } from "./gemini-text";
import { TARGETS, jsonLike, translateCopy } from "./copy-translate";
import { projectOf } from "./cinematic-io";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : undefined;
};
const file = args.find((a, i) => !a.startsWith("--") && !["--to", "--model"].includes(args[i - 1] ?? ""));
const to = opt("to");
if (!file || !to) {
  console.error("Usage: pnpm translate-copy <copy.json> --to tr [--keep] [--dry] [--model …]");
  process.exit(2);
}
if (!TARGETS[to]) {
  console.error(`translate-copy writes ${Object.keys(TARGETS).join(", ")}, not "${to}"`);
  process.exit(2);
}
const copyPath = resolve(file);
const original = readFileSync(copyPath, "utf8");
const copy = JSON.parse(original) as Record<string, unknown>;

// the series' glossary: the reel's cinematic.json names the series (default pitch-map)
const shots = join(dirname(copyPath), "cinematic.json");
const series = existsSync(shots) ? ((JSON.parse(readFileSync(shots, "utf8")) as { series?: string }).series ?? "pitch-map") : "pitch-map";
const glossaryPath = join(projectOf(series), "glossary.md");
if (!existsSync(glossaryPath)) {
  console.error(`No glossary at ${relative(root, glossaryPath)}`);
  process.exit(2);
}
const glossary = readFileSync(glossaryPath, "utf8");

const KEY = process.env.GEMINI_API_KEY;
const model = opt("model") ?? TEXT_MODEL;
const today = new Date().toISOString().slice(0, 10);
const r = await translateCopy({
  copy, to, keep: args.includes("--keep"), glossary,
  glossaryNote: `The **${to}** column is Gemini's draft (pnpm translate-copy, ${today}): not yet settled by a ${TARGETS[to]!.name} speaker's review. ${to === "tr" ? "Turkish is capitalised the Turkish way (i → İ, ı → I), automatically; in voice lines tr writes numbers as words (iki, on dört)." : ""}`.trim(),
  ask: (prompt) => {
    if (!KEY) throw new Error("GEMINI_API_KEY is not set (set it in your Windows environment, then open a new terminal).");
    return askJson(prompt, { key: KEY, model });
  },
}).catch((e: Error) => {
  console.error(e.message);
  process.exit(1);
});

for (const [path, text] of r.written) console.log(`${path}\n  en ${String(path.split(".").reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], copy.en))}\n  ${to} ${text}`);
console.log(`\n${relative(root, copyPath)}: ${r.written.size} ${to} line(s) written with ${model}${args.includes("--dry") ? " (dry run, nothing written)" : ""}`);
if (!args.includes("--dry")) {
  writeFileSync(copyPath, jsonLike(original, r.copy));
  if (r.glossary) {
    writeFileSync(glossaryPath, r.glossary);
    console.log(`${relative(root, glossaryPath)}: ${to} column added (Gemini's draft)`);
  }
}
if (r.check.length) console.log(`\nCheck by hand:\n- ${r.check.join("\n- ")}`);
