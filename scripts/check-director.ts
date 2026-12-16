// Check a reel's director file (docs/pm/specs/reel-director.md, phase 4):
//
//   pnpm check-director reels/<id>/director.json [--json]
//
// Fails (exit 1) when the file doesn't match the schema; the vision has no topic, learn line or hook;
// the play file (playbook/plays/<play>.json) is missing or doesn't parse; a chosen take isn't in the
// play (or is chosen twice); or a note has no words, sits outside its take, or tags a player who
// isn't in the play. Warnings (!) don't fail it. --json prints the findings as JSON (the Studio
// shows them). Like a test shot list, a test director file may carry its plays in plays/ next to it.
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { DIRECTOR_CHECK_RULES, checkDirector, formatDirectorFindings, type DirectorFinding } from "../packages/cinema/src/director";
import { PLAYS_DIR, readPlayFile } from "./play-io";

function checkDirectorFile(file: string): DirectorFinding[] {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(resolve(file), "utf8"));
  } catch (e) {
    return [{ rule: "schema", element: "file", message: (e as Error).message }];
  }
  const dirs = [join(dirname(resolve(file)), "plays"), PLAYS_DIR].filter((d) => existsSync(d));
  return checkDirector(raw, (name) => {
    for (const d of dirs) {
      const json = readPlayFile(name, d);
      if (json !== undefined) return json;
    }
    return undefined;
  });
}

{
  const args = process.argv.slice(2);
  const file = args.find((a) => !a.startsWith("--"));
  if (!file) {
    console.error("Usage: pnpm check-director reels/<id>/director.json [--json]");
    process.exit(2);
  }
  const findings = checkDirectorFile(file);
  const fails = findings.filter((f) => !f.warning);
  if (args.includes("--json")) console.log(JSON.stringify({ ok: !fails.length, findings }, null, 2));
  else {
    for (const [rule, text] of Object.entries(DIRECTOR_CHECK_RULES)) {
      const mine = findings.filter((f) => f.rule === rule);
      console.log(`${mine.length ? (mine.some((f) => !f.warning) ? "✗" : "!") : "✓"} ${rule}: ${text}${mine.length ? ` (${mine.length})` : ""}`);
    }
    if (findings.length) console.log(`\n${formatDirectorFindings(findings).join("\n")}`);
    console.log(`\n${fails.length ? `${fails.length} problem(s)` : "No problems"}${findings.length - fails.length ? `, ${findings.length - fails.length} warning(s)` : ""} in ${relative(process.cwd(), resolve(file))}`);
  }
  process.exit(fails.length ? 1 : 0);
}
