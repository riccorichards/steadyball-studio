// Renders one MP4 per reel and language through the library (pnpm render-cinematic): every reel of
// build-copy.mjs REELS that has a reels/<id>/cinematic.json. Local only, no AI and no paid call.
//   node render-all.mjs                                   every reel, ka en ru
//   node render-all.mjs pitch-map-02-thirds               one reel, ka en ru
//   node render-all.mjs pitch-map-02-thirds en ru         one reel, some languages
// Output: renders/cinematic/<id>-<lang>.mp4 (1080 x 1920).
import { execSync } from "node:child_process";
import { existsSync } from "node:fs";
import { REELS } from "./build-copy.mjs";

const repo = new URL("../../", import.meta.url);
const [one, ...langs] = process.argv.slice(2);
for (const id of one ? [one] : REELS) {
  const list = `reels/${id}/cinematic.json`;
  if (!existsSync(new URL(list, repo))) {
    console.log(`== ${id}: no ${list}, skipped`);
    continue;
  }
  execSync(`pnpm -s render-cinematic ${list} ${langs.join(" ")}`, { stdio: "inherit", cwd: repo });
}
