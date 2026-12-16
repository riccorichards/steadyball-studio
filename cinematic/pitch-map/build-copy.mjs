// reels/<id>/copy.json -> assets/copy/<id>.js, which a reel's root file loads
// (a render may not fetch files, but it can run a local script). The words are never edited here:
// the Scriptwriter, Localizer and Language reviewer own reels/<id>/copy.json.
//   node build-copy.mjs                      (every reel in REELS)
//   node build-copy.mjs pitch-map-01-trailer
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
export const REELS = ["pitch-map-01-trailer", "pitch-map-02-thirds"];
const ids = process.argv.slice(2).length ? process.argv.slice(2) : REELS;
mkdirSync(new URL("./assets/copy/", import.meta.url), { recursive: true });
for (const id of ids) {
  const copy = JSON.parse(readFileSync(new URL(`../../reels/${id}/copy.json`, import.meta.url), "utf8"));
  for (const k of Object.keys(copy)) if (k.startsWith("_")) delete copy[k];
  writeFileSync(
    new URL(`./assets/copy/${id}.js`, import.meta.url),
    `// Generated from reels/${id}/copy.json by build-copy.mjs. Edit copy.json, not this file.\nwindow.SB_COPY = ${JSON.stringify(copy, null, 2)};\n`,
  );
  console.log(`assets/copy/${id}.js written:`, Object.keys(copy).join(", "));
}
