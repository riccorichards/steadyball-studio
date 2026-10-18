// Check lesson files from the command line:
//   pnpm check:lesson fixtures                      (every *.json in a folder)
//   pnpm check:lesson my-lesson.json other.json
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { checkLesson, formatReport } from "@pss/checker";

// Folders expand here because Windows cmd does not expand wildcards.
const files = process.argv.slice(2).flatMap((arg) =>
  statSync(arg, { throwIfNoEntry: false })?.isDirectory()
    ? readdirSync(arg)
        .filter((f) => f.endsWith(".json"))
        .sort()
        .map((f) => join(arg, f))
    : [arg],
);
if (files.length === 0) {
  console.error("Usage: pnpm check:lesson <lesson.json> [more…]");
  process.exit(2);
}

let failed = 0;
for (const file of files) {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(file, "utf8"));
  } catch (e) {
    console.log(`\n✗ ${file}: not valid JSON (${(e as Error).message})`);
    failed++;
    continue;
  }
  const r = checkLesson(raw);
  const v = r.verdicts?.solution;
  console.log(`\n${r.ok ? "✓" : "✗"} ${file}  ${r.errors.length} error(s), ${r.warnings.length} warning(s)${v ? `  · solution: ${v.result}` : ""}${r.pxPerM ? `  · ${r.pxPerM.toFixed(1)} px/m` : ""}`);
  if (r.errors.length || r.warnings.length) console.log(formatReport(r));
  if (!r.ok) failed++;
}
process.exit(failed ? 1 : 0);
