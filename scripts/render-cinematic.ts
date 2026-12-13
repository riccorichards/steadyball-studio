// Render a cinematic reel from its shot list, with no code of its own (docs/pm/specs/studio-library.md):
//
//   pnpm render-cinematic <cinematic.json> [ka] [en] [ru] [tr] [--html-only] [--draft]
//
// No language named: every language copy.json carries (ka, en, ru, and tr when it has a tr block).
//
// 1. copy.json -> assets/copy/<id>.js (build-copy.mjs) and the shot list -> assets/shots/<id>.js
//    (a render may not fetch files, but it can run a local script);
// 2. the library (packages/cinema) -> assets/cinema.js;
// 3. per language, the root file cinema-<id>.html: the library's compositions (compositions/cinema/
//    stage, titles, captions; live-open.html or open.html, and corner.html, or brand.html; endcard.html), each voice line at its beat with its measured
//    length, and the library's sounds; then the HyperFrames CLI renders it.
// Output: cinematic/<series>/renders/cinematic/<id>-<lang>.mp4. Local only: the voice takes are the
// files already in assets/voice/<id>/; no AI and no paid call.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { CINE_LANGS, isCineLang, parseCinematic } from "../packages/schema/src/index";
import { compile, type Program } from "../packages/cinema/src/index";
import { loadCinematic, root } from "./cinematic-io";

const CLI = "C:/Users/user/.claude/plugins/cache/hyperframes/hyperframes/0.10.15/skills/hyperframes/scripts/plugin-cli.mjs";
const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--") && !isCineLang(a));
if (!file) {
  console.error("Usage: pnpm render-cinematic <cinematic.json> [ka] [en] [ru] [tr] [--html-only] [--draft]");
  process.exit(2);
}
const io = loadCinematic(file);
const asked = args.filter(isCineLang);
const langs: string[] = asked.length ? asked : io.langs;
const missing = langs.filter((l) => !io.langs.includes(l as never));
if (missing.length) {
  console.error(`copy.json has no ${missing.join(", ")} block: run pnpm translate-copy first`);
  process.exit(1);
}
const parsed = parseCinematic(io.raw);
if (!parsed.ok) {
  for (const i of parsed.issues) console.error(`✗ ${i.path}: ${i.message}`);
  console.error(`The shot list doesn't match the schema: run pnpm check-cinematic ${file}`);
  process.exit(1);
}
const list = parsed.value;
const project = io.project;
const run = (cmd: string, a: string[], cwd = project) => execFileSync(cmd, a, { stdio: "inherit", cwd, shell: cmd !== process.execPath });

// 1. words and shots as local scripts (a reel's copy.json via build-copy.mjs; a test shot list's
// copy, outside reels/, written here the same way)
if (resolve(io.dir, list.copy) === resolve(root, "reels", list.id, "copy.json")) run(process.execPath, ["build-copy.mjs", list.id]);
else {
  mkdirSync(join(project, "assets/copy"), { recursive: true });
  const copy = Object.fromEntries(Object.entries(io.copy).filter(([k]) => !k.startsWith("_")));
  writeFileSync(join(project, "assets/copy", `${list.id}.js`), `// Generated from ${relative(root, join(io.dir, list.copy)).replace(/\\/g, "/")} by pnpm render-cinematic. Edit copy.json, not this file.\nwindow.SB_COPY = ${JSON.stringify(copy, null, 2)};\n`);
}
mkdirSync(join(project, "assets/shots"), { recursive: true });
writeFileSync(
  join(project, "assets/shots", `${list.id}.js`),
  `// Generated from reels/${list.id}/cinematic.json by pnpm render-cinematic. Edit cinematic.json, not this file.\nwindow.SB_SHOTS = ${JSON.stringify(list, null, 2)};\n`,
);
// 2. the library for the browser
run("pnpm", ["--silent", "--filter", "@pss/cinema", "bundle"], root);

const LANG_LABEL: Record<string, string> = { ka: "ქართული", en: "English", ru: "Русский", tr: "Türkçe" };
const n = (v: number) => +v.toFixed(3);
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function rootHtml(prog: Program, lang: string): string {
  const voices = prog.voices.map((v) => ({ ...v, src: relative(project, io.voiceFile(v.line, lang)).replace(/\\/g, "/"), d: io.voiceSeconds(v.line, lang) }));
  for (const v of voices) if (v.d == null) throw new Error(`No voice file ${v.src} (beat ${v.beat})`);
  const vars = [
    { id: "lang", type: "enum", label: "Language", default: lang, options: CINE_LANGS.filter((l) => io.langs.includes(l)).map((l) => ({ value: l, label: LANG_LABEL[l] })) },
    ...voices.map((v) => ({ id: `voice-${v.line}`, type: "string", label: `Voice: ${v.line}`, default: v.src })),
  ];
  const end = prog.brand.endcard;
  const clip = (id: string, src: string, start: number, d: number, track: number, z: number, kind = "graphics") =>
    `      <div id="${id}" data-composition-id="${id}" data-composition-src="${src}"\n        data-start="${n(start)}" data-duration="${n(d)}" data-track-index="${track}" data-track-kind="${kind}" data-width="1080" data-height="1920" style="z-index: ${z}"></div>`;
  return `<!doctype html>
<!-- GENERATED by pnpm render-cinematic from reels/${list.id}/cinematic.json (${lang}). Edit cinematic.json, not this file. -->
<html
  lang="${lang}"
  data-composition-variables='${JSON.stringify(vars).replace(/'/g, "&#39;")}'
>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=1080, height=1920" />
    <script>window.SB_REEL = ${JSON.stringify({ id: list.id, ...(end?.title ? { endTitle: end.title } : {}) })};</script>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
    <script src="assets/copy/${list.id}.js"></script>
    <script src="assets/shots/${list.id}.js"></script>
    <script src="assets/i18n.js"></script>
    <script src="assets/cinema.js"></script>
    <style>
      * { margin: 0; padding: 0; box-sizing: border-box; }
      html, body { width: 1080px; height: 1920px; overflow: hidden; background: #1b1446; }
      #root { position: relative; width: 100%; height: 100%; }
      #sky { position: absolute; inset: 0; background: linear-gradient(180deg, #120c33 0%, #1b1446 45%, #2a1f66 100%); }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${n(prog.total)}" data-width="1080" data-height="1920">
      <div id="sky"></div>
${[
  clip("stage", "compositions/cinema/stage.html", 0, prog.stageEnd, 0, 1),
  ...(prog.brand.hook ? [clip("brand", "compositions/brand.html", prog.brand.hook.start, prog.brand.hook.d, 1, 2)] : []),
  ...(prog.brand.open ? [clip("open", "compositions/open.html", prog.brand.open.start, prog.brand.open.d, 1, 6)] : []),
  ...(prog.brand.liveOpen ? [clip("live-open", "compositions/live-open.html", prog.brand.liveOpen.start, prog.brand.liveOpen.d, 9, 6)] : []),
  ...(prog.brand.corner ? [clip("corner", "compositions/corner.html", prog.brand.corner.start, prog.brand.corner.end - prog.brand.corner.start, 8, 5)] : []),
  clip("titles", "compositions/cinema/titles.html", 0, prog.wordsEnd, 2, 3),
  clip("captions", "compositions/cinema/captions.html", 0, prog.wordsEnd, 3, 4, "captions"),
  ...(end ? [clip("endcard", "compositions/endcard.html", end.start, end.d, 1, 5)] : []),
].join("\n")}

      <!-- Voice: each beat's line, at its beat, for its measured length (${lang}). -->
${voices.map((v) => `      <audio id="vo-${esc(v.beat)}" class="clip" src="${v.src}" data-var-src="voice-${v.line}" data-start="${n(v.start)}" data-duration="${n(v.d!)}" data-track-index="5" data-volume="1"></audio>`).join("\n")}

      <!-- Sounds (the library's): a swoosh on each new shot, a slowed swoosh into each slow motion, a kick on each strike, a ding on the "?", the end card's. -->
${prog.sfx.map((s, i) => `      <audio id="sfx-${i}" class="clip" src="${s.src}" data-start="${n(s.start)}" data-duration="${n(s.d)}" data-track-index="${6 + (i % 2)}" data-volume="${s.volume}"${s.rate ? ` data-playback-rate="${s.rate}"` : ""}></audio>`).join("\n")}
    </div>
    <script>
      // share the language with every scene (a scene cannot read the root variables itself)
      try { window.SB_LANG = window.__hyperframes.getVariables().lang || "${lang}"; } catch (e) { window.SB_LANG = "${lang}"; }
      document.documentElement.lang = window.SB_LANG;
      window.__timelines["main"] = gsap.timeline({ paused: true });
    </script>
  </body>
</html>
`;
}

const prog = compile(list);
const html = `cinema-${list.id}.html`;
mkdirSync(join(project, "renders/cinematic"), { recursive: true });
for (const lang of langs) {
  writeFileSync(join(project, html), rootHtml(prog, lang));
  console.log(`\n== ${list.id} ${lang}: ${html} (${prog.total.toFixed(2)} s, ${prog.beats.length} beats)`);
  if (args.includes("--html-only")) continue;
  const vars: Record<string, string> = { lang };
  for (const v of prog.voices) vars[`voice-${v.line}`] = relative(project, io.voiceFile(v.line, lang)).replace(/\\/g, "/");
  const out = `renders/cinematic/${list.id}-${lang}.mp4`;
  run(process.execPath, [CLI, "render", "-c", html, "--quality", args.includes("--draft") ? "draft" : "delivery", "--variables", JSON.stringify(vars), "-o", out]);
  if (!existsSync(join(project, out))) throw new Error(`The render wrote no ${out}`);
  console.log(`-> ${relative(root, join(project, out))}`);
}
