// The CLI's check, snapshot and preview read index.html only. This writes one reel's root file through
// the library (pnpm render-cinematic --html-only, from reels/<id>/cinematic.json) and copies it to
// index.html, so those tools look at that reel:
//   node use-reel.mjs pitch-map-02-thirds        (Georgian)
//   node use-reel.mjs pitch-map-02-thirds en
// index.html is generated: edit reels/<id>/cinematic.json, never index.html.
import { execSync } from "node:child_process";
import { copyFileSync } from "node:fs";
const [id = "pitch-map-02-thirds", lang = "ka"] = process.argv.slice(2);
execSync(`pnpm -s render-cinematic reels/${id}/cinematic.json ${lang} --html-only`, { stdio: "inherit", cwd: new URL("../../", import.meta.url) });
copyFileSync(new URL(`./cinema-${id}.html`, import.meta.url), new URL("./index.html", import.meta.url));
console.log(`index.html <- cinema-${id}.html (${lang})`);
