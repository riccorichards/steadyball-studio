// Side-by-side frames of the approved render (left) and the shot-list render (right), at the start,
// middle and end of each key moment (docs/pm/specs/studio-library.md, stage 1 "Done when"):
//   node compare-moments.mjs pitch-map-01-trailer [ka en ru]
// Reads renders/<id>-<lang>.mp4 (approved) and renders/cinematic/<id>-<lang>.mp4 (pnpm render-cinematic);
// writes renders/compare/<id>-<lang>-<moment>-<start|mid|end>.png (not tracked). Also an extra frame
// at `settled` seconds into a moment that starts while the beat cut from before it still fades out.
import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";

// [moment, approved start, approved end, shot-list start, extra frames {name: seconds into the moment}]
const MOMENTS = {
  "pitch-map-01-trailer": [
    ["hook", 0, 3.4, 0],
    ["thirds", 3.45, 8.55, 3.45],
    ["half-space", 12.7, 16.95, 8.6],
    ["stop", 29.6, 34.8, 12.9],
    ["endcard", 34.6, 40.0, 17.9],
  ],
  "pitch-map-02-thirds": [
    ["buildup", 9.2, 18.95, 0, { slowmo: 2.0, ring: 3.2, freeze: 3.55, rewind: 4.3, pass: 6.0 }],
    ["finishing", 26.0, 32.95, 9.8, { cut: 2.0, shot: 3.7, dive: 4.6 }],
    ["rule", 33.0, 41.6, 16.8, { words: 1.6 }],
    ["endcard", 41.0, 45.0, 24.8],
  ],
};
const [id = "pitch-map-01-trailer", ...rest] = process.argv.slice(2);
const langs = rest.length ? rest : ["ka", "en", "ru"];
const dir = new URL("./renders/compare/", import.meta.url);
mkdirSync(dir, { recursive: true });
const frame = 1 / 30; // the renders are 30 fps: sample inside a frame, never on its edge
for (const lang of langs)
  for (const [name, a0, a1, b0, extra = {}] of MOMENTS[id]) {
    const at = { start: frame / 2, settled: 0.6, mid: (a1 - a0) / 2, end: a1 - a0 - frame, ...extra };
    for (const [k, dt] of Object.entries(at)) {
      const out = `renders/compare/${id}-${lang}-${name}-${k}.png`;
      execFileSync("ffmpeg", [
        "-v", "error", "-y",
        "-ss", (a0 + dt).toFixed(3), "-i", `renders/${id}-${lang}.mp4`,
        "-ss", (b0 + dt).toFixed(3), "-i", `renders/cinematic/${id}-${lang}.mp4`,
        "-filter_complex", "[0:v]scale=540:960[a];[1:v]scale=540:960[b];[a][b]hstack=inputs=2,pad=1090:960:0:0:white[o];[o]crop=1090:960",
        "-frames:v", "1", out,
      ], { cwd: new URL(".", import.meta.url) });
      console.log(out);
    }
  }
