// Check a recorded play (docs/pm/specs/playbook-recorder.md, "The check"):
//
//   pnpm check-play playbook/plays/<topic>/<name>.json [--target social] [--json]
//
// Fails (exit 1) when the file doesn't match the schema or a take doesn't compile; a player stands
// within 0.5 m of a lane edge at a key moment; the right take breaks a rule, or a wrong take keeps
// them all; or a player or the ball leaves the safe area from the suggested camera (check-cinematic's
// check). Runs over 5.5 m/s and passes outside 6-14 m/s are warnings (!): they don't fail it.
// --json prints the findings as JSON (the Studio's Playbook page shows them).
import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { PLAY_CHECK_RULES, checkPlay, formatPlayFindings, type PlayFinding } from "../packages/cinema/src/index";
import { textWidth } from "../packages/reels/src/safe-area";
import { plateWidthOf, profilesOf, projectOf } from "./cinematic-io";

function checkPlayFile(file: string, target = "social"): PlayFinding[] {
  let raw: unknown;
  try {
    raw = JSON.parse(readFileSync(resolve(file), "utf8"));
  } catch (e) {
    return [{ rule: "schema", take: "file", element: "file", message: (e as Error).message }];
  }
  return checkPlay(raw, { safe: { profiles: profilesOf(target), textWidth: (t, px) => textWidth(t, px), plateWidth: plateWidthOf(projectOf("half-space")), stepMs: 100 } });
}

{
  const args = process.argv.slice(2);
  const opt = (name: string) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? args[i + 1] : undefined;
  };
  const file = args.find((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--target"));
  if (!file) {
    console.error("Usage: pnpm check-play playbook/plays/<topic>/<name>.json [--target social] [--json]");
    process.exit(2);
  }
  const findings = checkPlayFile(file, opt("target") ?? "social");
  const fails = findings.filter((f) => !f.warning);
  if (args.includes("--json")) console.log(JSON.stringify({ ok: !fails.length, findings }, null, 2));
  else {
    for (const [rule, text] of Object.entries(PLAY_CHECK_RULES)) {
      const n = findings.filter((f) => f.rule === rule).length;
      console.log(`${n ? (findings.some((f) => f.rule === rule && !f.warning) ? "✗" : "!") : "✓"} ${rule}: ${text}${n ? ` (${n})` : ""}`);
    }
    if (findings.length) console.log(`\n${formatPlayFindings(findings).join("\n")}`);
    console.log(`\n${fails.length ? `${fails.length} problem(s)` : "No problems"}${findings.length - fails.length ? `, ${findings.length - fails.length} warning(s)` : ""} in ${relative(process.cwd(), resolve(file))}`);
  }
  process.exit(fails.length ? 1 : 0);
}
