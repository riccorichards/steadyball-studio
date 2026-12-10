// Voice a cinematic reel from copy.json (no temporary lesson JSON):
//
//   pnpm voice-cinematic <cinematic.json> [ka] [en] [ru] [tr] [--force] [--adopt] [--dry]
//
// One Gemini take per language, of the lines whose text changed since the last take (takes.json);
// unchanged lines are kept, at no cost. No language named: every language copy.json carries (tr only
// when it has a tr block). The cut files go where render-cinematic reads them:
// cinematic/<series>/assets/voice/<reel id>/<line>.<lang>.m4a.
//   --force  record every line again (a paid call per language)
//   --adopt  no call: mark the files that exist as made from today's text (takes made before takes.json)
//   --dry    no call: only say what would be recorded
// The key comes only from GEMINI_API_KEY, and is needed only when a line must be recorded.
import { relative } from "node:path";
import { isCineLang, parseCinematic } from "../packages/schema/src/index";
import { loadCinematic, root } from "./cinematic-io";
import { adoptVoice, takesFile, masterDirOf, planVoice, realDeps, recordVoice, voiceLines } from "./cinematic-voice";

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--") && !isCineLang(a));
if (!file) {
  console.error("Usage: pnpm voice-cinematic <cinematic.json> [ka] [en] [ru] [tr] [--force] [--adopt] [--dry]");
  process.exit(2);
}
const io = loadCinematic(file);
const asked = args.filter(isCineLang);
const langs: string[] = asked.length ? asked : io.langs;
const parsed = parseCinematic(io.raw);
if (!parsed.ok) {
  console.error(`✗ the shot list doesn't match the schema: run pnpm check-cinematic ${file}`);
  process.exit(1);
}
const lines = voiceLines(parsed.value, io.copy, langs, io.voiceDir);
if (args.includes("--adopt")) {
  const a = adoptVoice(lines, io.voiceDir);
  console.log(`✓ adopted ${a.length} of ${lines.length} line(s), no call: ${relative(root, takesFile(io.voiceDir))}`);
  process.exit(0);
}
const { record, kept } = planVoice(lines, io.voiceDir, { force: args.includes("--force") });
console.log(`${kept.length} line(s) unchanged, kept; ${record.length} to record${record.length ? `: ${record.map((l) => `${l.line}.${l.lang}`).join(", ")}` : ""}`);
if (!record.length || args.includes("--dry")) process.exit(0);
const key = process.env.GEMINI_API_KEY;
if (!key) {
  console.error("GEMINI_API_KEY is not set (set it in your Windows environment, then open a new terminal).");
  process.exit(2);
}
const { written, missed } = await recordVoice(record, { reel: parsed.value.id, voiceDir: io.voiceDir, masterDir: masterDirOf(parsed.value.id), deps: realDeps(key), log: console.log });
for (const l of written) console.log(`✓ ${relative(root, l.file)}`);
for (const l of missed) console.error(`✗ ${l.line}.${l.lang}: not found in the recording`);
process.exit(missed.length ? 1 : 0);
