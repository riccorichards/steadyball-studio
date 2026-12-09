// Renders one MP4 per reel and language. Runs locally; no AI and no paid call (the voice takes are
// already in assets/voice/<id>/, made once with `pnpm voice`).
//   node render-all.mjs                                   every reel in build-copy.mjs REELS, ka en ru
//   node render-all.mjs pitch-map-01-trailer              one reel, ka en ru
//   node render-all.mjs pitch-map-01-trailer en ru        one reel, some languages
// Output: renders/<id>-<lang>.mp4 (1080 x 1920).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { REELS } from "./build-copy.mjs";

const CLI = "C:/Users/user/.claude/plugins/cache/hyperframes/hyperframes/0.10.15/skills/hyperframes/scripts/plugin-cli.mjs";
const [one, ...rest] = process.argv.slice(2);
const reels = one ? [one] : REELS;
const langs = rest.length ? rest : ["ka", "en", "ru"];
const run = (args) => execFileSync(process.execPath, args, { stdio: "inherit", cwd: new URL(".", import.meta.url) });

mkdirSync(new URL("./renders/", import.meta.url), { recursive: true });
for (const id of reels) {
  run(["build-copy.mjs", id]);
  for (const lang of langs) {
    console.log(`\n== ${id} ${lang}`);
    // the CLI renders index.html: point it at this reel and language
    run(["use-reel.mjs", id, lang]);
    const vars = { lang };
    // every voice line of this language: assets/voice/<id>/<line>.<lang>.m4a -> variable voice-<line>
    const vdir = new URL(`./assets/voice/${id}/`, import.meta.url);
    if (existsSync(vdir))
      for (const f of readdirSync(vdir)) {
        const m = f.match(/^(.+)\.(ka|en|ru)\.m4a$/);
        if (m && m[2] === lang) vars[`voice-${m[1]}`] = `assets/voice/${id}/${f}`;
      }
    run([CLI, "render", "--quality", "delivery", "--variables", JSON.stringify(vars), "-o", `renders/${id}-${lang}.mp4`]);
  }
  run(["use-reel.mjs", id, "ka"]);
}
