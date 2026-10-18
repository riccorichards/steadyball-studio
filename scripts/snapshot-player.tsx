// Renders each fixture's task screen to PNG for visual review (no browser needed).
// Run: pnpm snapshot [outDir]
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { createElement } from "react";
import { Resvg } from "@resvg/resvg-js";
import { validateLesson } from "@pss/schema";
import { LessonPlayer, COLORS, t, UI } from "@pss/player";
import { solutionAnswer } from "@pss/rules";

const out = process.argv[2] ?? "snapshots";
mkdirSync(out, { recursive: true });
const W = 360;
const H = 640;
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** Wrap text into lines of at most `max` characters. */
const wrap = (s: string, max: number) => {
  const words = s.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length > max) {
      lines.push(cur.trim());
      cur = w;
    } else cur += " " + w;
  }
  if (cur.trim()) lines.push(cur.trim());
  return lines;
};

for (const f of readdirSync("fixtures").filter((x) => x.endsWith(".json")).sort()) {
  const v = validateLesson(JSON.parse(readFileSync(join("fixtures", f), "utf8")));
  if (!v.ok) continue;
  const lesson = v.value;
  for (const variant of ["task", "solution"] as const) {
    let html = renderToStaticMarkup(createElement(LessonPlayer, { lesson, skipIntro: true }));
    let svg = html.match(/<svg[\s\S]*?<\/svg>/)![0];
    if (variant === "solution") {
      // Show the stored solution: move the solved players.
      const sol = solutionAnswer(lesson);
      if (sol.type !== "drag") continue;
      for (const [id, m] of Object.entries(sol.moves)) {
        svg = svg.replace(new RegExp(`(<g transform="translate\\()[^)]*(\\)" opacity="1" data-pss-token="${id}">[\\s\\S]*?<g transform="rotate\\()[^)]*`), `$1${(m.at.x * 0.68).toFixed(3)} ${((100 - m.at.y) * 1.05).toFixed(3)}$2${(m.facing ?? 0).toFixed(1)}`);
      }
    }
    // resvg crashes on CSS transform-origin inside a nested <svg>; it only drives the live net animation.
    svg = svg.replace(/ style="[^"]*"/g, "");
    // resvg can't draw a nested <svg> here; map the viewBox with a transform group instead.
    const vb = /viewBox="([^"]+)"/.exec(svg)![1]!.split(" ").map(Number) as [number, number, number, number];
    svg = svg
      .replace(/^<svg[^>]*>/, `<g transform="scale(${W / vb[2]} ${H / vb[3]}) translate(${-vb[0]} ${-vb[1]})">`)
      .replace(/<\/svg>$/, "</g>")
      .replace(/ class="[^"]*"/g, "");
    const banner = wrap(t(lesson.text.banner, "ka"), 30);
    const bannerH = 22 + banner.length * 22;
    const hud = `
      <rect x="8" y="8" width="${W - 16}" height="${bannerH}" rx="14" fill="${COLORS.navy}" fill-opacity="0.88"/>
      ${banner.map((l, i) => `<text x="22" y="${33 + i * 22}" font-family="DejaVu Sans" font-weight="bold" font-size="16" fill="#fff">${esc(l)}</text>`).join("")}
      <rect x="8" y="${H - 64}" width="${W - 16}" height="56" rx="16" fill="${COLORS.flood}"/>
      <text x="${W / 2}" y="${H - 30}" text-anchor="middle" font-family="DejaVu Sans" font-weight="bold" font-size="18" fill="${COLORS.navy}">${esc(t(UI.check, "ka"))}</text>`;
    const doc = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${svg.replace(/font-size="([\d.]+)"/g, 'font-family="DejaVu Sans" font-size="$1"')}${hud}</svg>`;
    if (process.env.DUMP) {
      writeFileSync(join(out, `${f.replace(".lesson.json", "")}-${variant}.svg`), doc);
      continue;
    }
    const png = new Resvg(doc, { fitTo: { mode: "width", value: W * 2 }, font: { loadSystemFonts: true, defaultFontFamily: "DejaVu Sans" } }).render().asPng();
    const name = `${f.replace(".lesson.json", "")}-${variant}.png`;
    writeFileSync(join(out, name), png);
    console.log("wrote", join(out, name));
  }
}
