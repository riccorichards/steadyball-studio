// The live open, the reel's accent colour and the retention marks chip and doubt (docs/pm/specs/live-open.md).
// The test shot list: fixtures/live-open (a live open following a running player, accent "gap", a chip,
// two "?" bubbles, a second chip that replaces the first). Copy: fixtures/live-open/copy.json.
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import { parseCinematic } from "@pss/schema";
import {
  ACCENT_DEFAULT, BRAND_BLOCKS, CORNER, DOUBT, LIVE, MARK_CHIP, PAGE, PLAYER_H, SERIES, accentColour, buildStage, camera, checkCinematic, chipBox, compile,
  cornerLayout, doubtBox, inkFor, inkOn, liveOpenLayout, liveOpenParts, openLayout, project, slamTimes, type BrandFace, type FaceMeasure,
} from "@pss/cinema";
import { readFont } from "../../../scripts/font-metrics";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..") + "/";
const read = (rel: string) => JSON.parse(readFileSync(`${root}${rel}`, "utf8"));
const raw = read("packages/cinema/test/fixtures/live-open/cinematic.json");
const copy = read("packages/cinema/test/fixtures/live-open/copy.json");
const LANGS = ["en", "ka", "ru", "tr"];
// the real fonts, as check-cinematic measures them (scripts/cinematic-io.ts brandWidthOf, plateWidthOf)
const fonts = `${root}cinematic/${SERIES["box-to-box"]!.project}/assets/fonts/`;
const FILE: Record<BrandFace, [string, string]> = {
  display: ["Exo2_900Black_Italic.ttf", "NotoSansGeorgianSemiCondensed-Black.ttf"], word: ["Exo2_900Black.ttf", "Exo2_900Black.ttf"],
  body: ["Exo2_700Bold.ttf", "NotoSansGeorgian_700Bold.ttf"], chip: ["Exo2_800ExtraBold_Italic.ttf", "NotoSansGeorgian_800ExtraBold.ttf"],
};
const faces = Object.fromEntries(Object.entries(FILE).map(([k, [en, ka]]) => [k, [readFont(fonts + en), readFont(fonts + ka)]]));
const bw: FaceMeasure = (face, text, px, lang) => faces[face]![lang === "ka" ? 1 : 0]!.width(text, px);
const plateWidth = (text: string, size: number, lang: string) => (lang === "ka" ? faces.chip![1]!.width(text, size) : faces.chip![0]!.width(text, size, 1));
const platforms = read("docs/pm/data/platforms.json");
const profiles = Object.fromEntries(platforms.groups.social.map((id: string) => [id, platforms.profiles[id]]));
const check = (l: unknown, o: Partial<Parameters<typeof checkCinematic>[1]> = {}) =>
  checkCinematic(l, { copy, voiceSeconds: () => 1, profiles, stepMs: 100, brandWidth: bw, plateWidth, langs: LANGS, ...o });
const clone = <T>(v: T): T => structuredClone(v);
const SAFE = { x0: 60, x1: 960, y0: 210, y1: 1600 };
const inside = (b: { x: number; y: number; w: number; h: number }) => b.x >= SAFE.x0 - 0.01 && b.x + b.w <= SAFE.x1 + 0.01 && b.y >= SAFE.y0 && b.y + b.h <= SAFE.y1;
const texts = (lang: string) => {
  const c = copy[lang];
  return { label: c.open.label, l1: c.open.l1, l2: c.open.l2, sub: c.open.sub, slogan: c.end.slogan };
};
function parseOk(r0: unknown) {
  const r = parseCinematic(r0);
  if (!r.ok) throw new Error(r.issues.map((i) => `${i.path}: ${i.message}`).join("; "));
  return r.value;
}
const list = parseOk(raw);
const prog = compile(list, { copy: copy.en });
const beat = (id: string) => prog.beats.find((b) => b.id === id)!;

describe("the test shot list", () => {
  it("passes check-cinematic in en, ka, ru and tr (real fonts)", () => {
    expect(check(raw)).toEqual([]);
  });
});

describe("1. the live open's layout (brand.ts liveOpenLayout)", () => {
  it.each(LANGS)("%s: inside the safe area, centred, the lockup at the top, the topic in the upper part, the question and slogan at the bottom, the middle free", (lang) => {
    const o = liveOpenLayout(texts(lang), lang, bw);
    expect(o.problems).toEqual([]);
    const parts = liveOpenParts(o);
    expect(parts.map(([n]) => n)).toEqual(expect.arrayContaining(["live-open logo", "live-open series chip", "live-open topic line 1", "live-open question line 1", "live-open slogan line 1"]));
    for (const [, b] of parts) expect(inside(b)).toBe(true);
    for (const [, b] of parts) expect(Math.abs(b.x + b.w / 2 - LIVE.cx)).toBeLessThan(0.01);
    for (let i = 1; i < parts.length; i++) expect(parts[i]![1].y).toBeGreaterThanOrEqual(parts[i - 1]![1].y + parts[i - 1]![1].h - 0.01);
    // the logo first, about 45 % of the frame wide
    expect(o.lockup.box.y).toBe(LIVE.top);
    expect(o.lockup.box.w / 1080).toBeGreaterThan(0.4);
    expect(o.lockup.box.w / 1080).toBeLessThanOrEqual(0.45 + 1e-9);
    // the topic is the biggest text; the question and slogan end at LIVE.bottom
    for (const l of [...o.sub, ...o.slogan, o.chip!]) expect(o.l1[0]!.size).toBeGreaterThan(l.size);
    expect(o.bottom.y + o.bottom.h).toBeCloseTo(LIVE.bottom, 6);
    // the middle of the frame is free for the play: at least 500 px between the groups, no shade over it
    expect(o.bottom.y - (o.top.y + o.top.h)).toBeGreaterThan(500);
    expect(o.shades.top.y).toBe(0);
    expect(o.shades.bottom.y + o.shades.bottom.h).toBe(1920);
    expect(o.shades.bottom.y - (o.shades.top.y + o.shades.top.h)).toBeGreaterThan(250);
    expect(o.shades.top.y + o.shades.top.h).toBeGreaterThan(o.top.y + o.top.h);
    expect(o.shades.bottom.y).toBeLessThan(o.bottom.y);
  });
  it("wraps then shrinks long Georgian lines, never past the safe band", () => {
    const long = { label: "ნახევარსივრცე · მე-1 ნაწილი · სერია", l1: "ნახევარსივრცე და საჯარიმო", l2: "საჯარიმოში შესვლის საუკეთესო და უსწრაფესი გზა", sub: "როგორ პოულობს დე ბრუინე ყოველთვის თავისუფალ სივრცეს საჯარიმოს წინ?", slogan: "იფიქრე ერთი პასით წინ, ყოველთვის." };
    const o = liveOpenLayout(long, "ka", bw);
    expect(o.fits).toBe(true);
    expect(o.l1.length + o.l2.length).toBeGreaterThan(2);
    expect(o.l1[0]!.size).toBeLessThan(LIVE.topic.maxKa);
    for (const [, b] of liveOpenParts(o)) expect(inside(b)).toBe(true);
  });
  it("says so when a word can't fit even at the smallest size, and the check names the language", () => {
    const o = liveOpenLayout({ ...texts("ka"), l1: "ნახევარსივრცეებისმაგვარისაჯარიმოსკენმიმავალი" }, "ka", bw);
    expect(o.fits).toBe(false);
    expect(o.problems[0]).toMatch(/topic/);
    const c = clone(copy);
    c.ka.open.l1 = "ნახევარსივრცეებისმაგვარისაჯარიმოსკენმიმავალი";
    expect(check(raw, { copy: c }).some((f) => f.rule === "overlap" && f.element === "live open" && f.langs?.join() === "ka")).toBe(true);
  });
  it("leaves the open card's layout as it was (same topic, question and slogan sizes)", () => {
    const o = openLayout(texts("en"), "en", bw);
    expect(o.fits).toBe(true);
    expect(o.lockup.box.w / 1080).toBeGreaterThan(0.5);
  });
  it("the topic slams in 60-80 ms apart, every word fully in by 0.4 s however long the topic", () => {
    for (let n = 2; n <= 5; n++) {
      const t = slamTimes(n);
      for (let i = 1; i < n; i++) expect(t[i]! - t[i - 1]!).toBeGreaterThanOrEqual(0.06 - 1e-9), expect(t[i]! - t[i - 1]!).toBeLessThanOrEqual(0.08 + 1e-9);
    }
    for (let n = 1; n <= 9; n++) expect(slamTimes(n).at(-1)! + LIVE.slam.fade).toBeLessThanOrEqual(LIVE.readableBy + 1e-9);
    expect(LIVE.slam.from).toBe(1.25);
    expect(LIVE.leave).toBe(0.2);
  });
});

describe("1. the live open in the reel", () => {
  it("is the first beat with a shot and a play: the players on the pitch from frame 1, the camera following", () => {
    expect(prog.brand.liveOpen).toEqual({ start: 0, d: 1.5 });
    expect(prog.brand.open).toBeUndefined();
    const p8 = prog.players.find((p) => p.beat === "open" && p.id === "8")!;
    expect(p8.show + 0.3).toBeLessThanOrEqual(0); // the 0.3 s fade-in is done by frame 1
    expect(p8.pos(1)).not.toEqual(p8.pos(0)); // he runs
    expect(prog.camera(1)).not.toEqual(prog.camera(0)); // the camera moves with him
  });
  it("the corner logo takes over at its end; a whoosh on the slam", () => {
    expect(prog.brand.corner).toEqual({ start: 1.5, end: prog.total });
    expect(prog.sfx.some((s) => s.src === "assets/sfx/swoosh.mp3" && s.start < 0.1)).toBe(true);
    expect(compile(parseOk({ ...clone(raw), cornerLogo: false })).brand.corner).toBeUndefined();
  });
  it("draws its own words: a title on the beat is not a beat title", () => {
    const l = clone(raw);
    l.beats[0].title = "where";
    expect(compile(parseOk(l)).titles).toEqual([]);
  });
  it("must be the first beat (and the only brand open), with a shot", () => {
    const l = clone(raw);
    l.beats = [l.beats[1], l.beats[0], l.beats[2]];
    expect(check(l).some((f) => f.rule === "library" && /first beat/.test(f.message))).toBe(true);
    const ns = clone(raw);
    delete ns.beats[0].shot;
    delete ns.beats[0].play;
    delete ns.beats[0].focus;
    const fs = check(ns);
    expect(fs.map((f) => f.rule)).toEqual(["library"]);
    expect(fs[0]!.message).toMatch(/needs a shot/);
  });
  it.each([[1.0, true], [1.2, false], [2.5, false], [2.6, true]])("its length: %s s fails = %s", (d, fails) => {
    const l = clone(raw);
    l.beats[0].d = d;
    l.beats[0].play.hide = d;
    const fs = check(l).filter((f) => f.rule === "length");
    expect(fs.length > 0).toBe(fails);
    if (fails) expect(fs[0]!.message).toMatch(/1\.2-2\.5/);
    expect(BRAND_BLOCKS["live-open"]).toMatchObject({ seconds: 1.5, min: 1.2, max: 2.5, built: true });
  });
  it("every live-open text is measured against the safe area", () => {
    const strict = { strict: { name: "strict", covers: [{ name: "top band", x: 0, y: 300, w: 1080, h: 30 }] } };
    expect(check(raw, { profiles: strict }).some((f) => f.rule === "safe" && f.element.startsWith("live-open "))).toBe(true);
  });
  it("its texts count against the plates on the moving pitch", () => {
    const l = clone(raw);
    // a label plate on the 8's path, right under the topic, during the live open
    const cam = camera(prog.camera(1));
    const o = liveOpenLayout(texts("en"), "en", bw), target = [510, o.l2.at(-1)!.box.y + 30];
    let best: [number, number] = [0, 0], dist = Infinity;
    for (let mx = 0; mx <= 68; mx += 0.25)
      for (let my = 0; my <= 105; my += 0.25) {
        const s = project(cam, [mx, my]);
        const d = s ? Math.hypot(s[0] - target[0]!, s[1] - target[1]!) : Infinity;
        if (d < dist) (dist = d), (best = [mx, my]);
      }
    l.beats[0].zones = [{ id: "lane-centre", do: "label", text: "where.label", spot: best, at: 0.1, until: 1.4 }];
    expect(check(l).some((f) => f.rule === "overlap" && f.element.includes("live-open topic"))).toBe(true);
  });
});

describe("2. the accent colour", () => {
  it("is a colour role, a hex, or today's cyan by default", () => {
    expect(ACCENT_DEFAULT).toBe("#45D6FF");
    expect(accentColour(undefined)).toBe("#45D6FF");
    expect(accentColour("gap")).toBe(PAGE.colour.gap);
    expect(accentColour("#ff9a3c")).toBe("#FF9A3C");
    expect(accentColour("magenta")).toBeUndefined();
    expect(compile(parseOk({ ...clone(raw), accent: undefined })).accent).toBe("#45D6FF");
    expect(prog.accent).toBe("#FF7AC6");
  });
  it("its ink is picked by contrast: navy on a light accent, white on a dark one (as the zones' own plates)", () => {
    expect(inkFor("#45D6FF")).toBe(PAGE.labelInk);
    expect(inkFor(PAGE.colour.gap)).toBe(PAGE.labelInk);
    expect(inkFor("#2A1F66")).toBe("#FFFFFF");
    // the zones' own plates agree, except the violet half-space, where navy reads slightly better (4.3:1 vs 3.9:1)
    for (const [role, c] of Object.entries(PAGE.colour)) if (role !== "half") expect(inkFor(c)).toBe(inkOn(c));
    expect(inkFor(PAGE.colour.half)).toBe(PAGE.labelInk);
    expect(prog.accentInk).toBe(PAGE.labelInk);
    expect(compile(parseOk({ ...clone(raw), accent: "buildup" })).accentInk).toBe("#FFFFFF");
  });
  it("the check: an unknown role fails library; red or green fails page", () => {
    expect(check({ ...clone(raw), accent: "magenta" }).map((f) => `${f.rule} ${f.element}`)).toEqual(["library accent"]);
    for (const a of ["#FF4D6D", "#E11D48", "#22C55E", "#16A34A"]) {
      const fs = check({ ...clone(raw), accent: a });
      expect(fs.map((f) => f.rule)).toEqual(["page"]);
    }
    expect(check({ ...clone(raw), accent: "half" })).toEqual([]);
    expect(check({ ...clone(raw), accent: "#FFC81E" })).toEqual([]);
  });
  it("colours the spotlight's ring and tag, the counter's edge, the chip and the bubble; zones keep theirs", () => {
    const re = parseOk({ ...read("packages/cinema/test/fixtures/reel-energy/cinematic.json"), accent: "gap" });
    const p = compile(re), run = p.beats.find((b) => b.id === "run")!;
    const svg = stage(p, read("packages/cinema/test/fixtures/reel-energy/copy.json").en, run.start + 3);
    const drawn = [...svg.querySelectorAll("path")].filter((e) => e.getAttribute("d"));
    const fills = drawn.map((e) => e.getAttribute("fill"));
    expect(fills).toContain("#FF7AC6"); // the ring and the tag
    expect(fills).not.toContain("#45D6FF");
    expect([...svg.querySelectorAll("path")].some((e) => e.getAttribute("stroke") === "#FF7AC6" && e.getAttribute("fill") === "#120C33")).toBe(true); // the counter's edge
    // the zones keep their own colours: the pocket stays cyan under a pink accent
    const lit = parseOk({ ...clone(raw), beats: [raw.beats[0], { ...clone(raw.beats[1]), zones: [{ id: "pocket", do: "light" }] }] });
    const s2 = stage(compile(lit), copy.en, 3);
    expect([...s2.querySelectorAll("path")].some((e) => e.getAttribute("fill") === PAGE.colour.pocket && e.getAttribute("d"))).toBe(true);
  });
});

describe("3. the chip", () => {
  it("sits under the corner logo, inside the safe area, in every language", () => {
    const c = cornerLayout(bw).box;
    for (const lang of LANGS) {
      const b = chipBox(copy[lang].reason["1"], lang, bw);
      expect(b.fits).toBe(true);
      expect(b.x).toBe(CORNER.x);
      expect(b.y).toBeCloseTo(c.y + c.h + MARK_CHIP.gap, 6);
      expect(inside(b)).toBe(true);
    }
    expect(chipBox("reason 1/3", "en", bw).text).toBe("REASON 1/3");
  });
  it("a new chip replaces the old one: one on screen at a time, each with the soft ding", () => {
    const [a, b] = prog.chips;
    expect(a!.text).toBe("reason.1");
    expect(a!.hide).toBe(b!.t);
    expect(a!.replaced).toBe(true);
    expect(b!.hide).toBe(prog.total);
    for (const c of prog.chips) expect(prog.sfx.some((s) => s.src === "assets/sfx/ding.mp3" && Math.abs(s.start - (c.t - 0.02)) < 1e-6 && s.volume < 0.6)).toBe(true);
    const shown = (t: number) => {
      const svg = stage(prog, copy.en, t);
      return [...svg.querySelectorAll("text")].filter((e) => /^REASON/.test(e.textContent ?? "") && Number(e.parentElement!.parentElement!.getAttribute("opacity")) > 0).map((e) => e.textContent);
    };
    expect(shown(a!.t + 1)).toEqual(["REASON 1/3"]);
    expect(shown(b!.t + 0.3)).toEqual(["REASON 2/3"]);
  });
  it("pops in from 0.6 of its size with an overshoot", () => {
    const t = prog.chips[0]!.t;
    const scale = (tt: number) => {
      const svg = stage(prog, copy.en, tt);
      const g = [...svg.querySelectorAll("text")].find((e) => e.textContent === "REASON 1/3")!.parentElement!;
      return Number(/scale\(([\d.]+)\)/.exec(g.getAttribute("transform")!)![1]);
    };
    expect(scale(t + 0.03)).toBeLessThan(0.8);
    expect(Math.max(scale(t + 0.15), scale(t + 0.2), scale(t + 0.25))).toBeGreaterThan(1);
    expect(scale(t + 1)).toBe(1);
  });
  it("hides before the end card", () => {
    const l = clone(raw);
    l.beats.push({ id: "end", d: 3.6, brand: "endcard" });
    const p = compile(parseOk(l));
    expect(p.chips.at(-1)!.hide).toBe(p.beats.at(-1)!.start);
  });
  it("the check: its copy key, the safe area, and no overlap with a title", () => {
    const c = clone(copy);
    delete c.tr.reason["2"];
    expect(check(raw, { copy: c }).some((f) => f.rule === "library" && f.element === "chip" && f.langs?.join() === "tr")).toBe(true);
    const strict = { strict: { name: "strict", covers: [{ name: "top-left", x: 0, y: 270, w: 200, h: 30 }] } };
    expect(check(raw, { profiles: strict }).some((f) => f.rule === "safe" && f.element.startsWith("chip "))).toBe(true);
    const l = clone(raw);
    l.beats[1].title = { key: "where", style: "zone" };
    const fs = check(l).filter((f) => f.rule === "overlap");
    expect(fs.some((f) => f.element.includes("chip \"REASON 1/3\"") && f.element.includes("title"))).toBe(true);
  });
  it("a chip too long to fit fails the check", () => {
    const c = clone(copy);
    c.en.reason["1"] = "Reason number one of three reasons why the half-space";
    expect(check(raw, { copy: c }).some((f) => f.rule === "overlap" && f.message.includes(`${MARK_CHIP.maxW} px`) && f.langs?.join() === "en")).toBe(true);
  });
});

describe("3. the doubt bubble", () => {
  it("follows its player: the bubble stands over his head at every moment", () => {
    const d = prog.doubts.find((x) => x.player === "cb-l")!, p = prog.players.find((q) => q.beat === "doubt" && q.id === "cb-l")!;
    for (const t of [d.t + 0.5, d.t + 1.2]) expect(d.pos(t)).toEqual(p.pos(t));
    // the 9 runs past: a bubble on him follows his run on the screen
    const l = clone(raw);
    l.beats[1].marks = [{ mark: "doubt", player: "9", at: 0.5, until: 4.5 }];
    const k = compile(parseOk(l)), b = k.beats.find((x) => x.id === "doubt")!;
    const ys: number[] = [];
    for (const t of [b.start + 1.2, b.start + 2.2, b.start + 3.4]) {
      const svg = stage(k, copy.en, t);
      const q = [...svg.querySelectorAll("text")].find((e) => e.textContent === "?")!.parentElement!.parentElement!;
      const [tx, ty] = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(q.getAttribute("transform")!)!.slice(1).map(Number);
      const at = k.players.find((x) => x.beat === "doubt" && x.id === "9")!.pos(t);
      const head = project(camera(k.camera(t)), [at[0], at[1], PLAYER_H])!;
      expect(tx).toBeCloseTo(head[0], 0);
      expect(ty!).toBeCloseTo(head[1] - DOUBT.above, 0); // the tail's tip just over his head
      ys.push(ty!);
    }
    expect(new Set(ys.map((x) => Math.round(x))).size).toBe(3); // it moved with him
  });
  it("pops in, wobbles once, then stands still", () => {
    const d = prog.doubts[0]!;
    const tf = (t: number) => {
      const svg = stage(prog, copy.en, t);
      const inner = [...svg.querySelectorAll("text")].filter((e) => e.textContent === "?")[0]!.parentElement!;
      const m = /rotate\(([-\d.]+)\) scale\(([\d.]+)\)/.exec(inner.getAttribute("transform") ?? "")!;
      return { rot: Number(m[1]), scale: Number(m[2]) };
    };
    expect(tf(d.t + 0.05).scale).toBeLessThan(0.8);
    expect(Math.abs(tf(d.t + DOUBT.pop + DOUBT.wobble * 0.25).rot)).toBeGreaterThan(3);
    expect(tf(d.t + DOUBT.pop + DOUBT.wobble + 0.2)).toEqual({ rot: 0, scale: 1 });
  });
  it("two at once are fine; two bubbles over each other fail the overlap rule", () => {
    expect(prog.doubts.map((d) => d.player)).toEqual(["cb-l", "cb-r"]);
    const l = clone(raw);
    l.beats[1].play.def.players[1].at = [30.2, 80];
    const fs = check(l).filter((f) => f.rule === "overlap");
    expect(fs.some((f) => f.element === '"?" over cb-l and "?" over cb-r')).toBe(true);
  });
  it("the check: a player of the beat's play, inside the safe area", () => {
    const l = clone(raw);
    l.beats[1].marks[1].player = "10";
    expect(check(l).map((f) => `${f.rule} ${f.element}`)).toContain('library doubt on "10"');
    const head = (() => {
      const d = prog.doubts[0]!, t = d.t + 1, at = d.pos(t);
      return project(camera(prog.camera(t)), [at[0], at[1], PLAYER_H])!;
    })();
    const b = doubtBox([head[0], head[1]]);
    const strict = { strict: { name: "strict", covers: [{ name: "a band", x: 0, y: b.y + 5, w: 1080, h: 10 }] } };
    expect(check(raw, { profiles: strict }).some((f) => f.rule === "safe" && f.element === '"?" over cb-l')).toBe(true);
  });
});

// the stage in a jsdom of its own
const dom = new JSDOM("<!doctype html><body></body>");
(dom.window.SVGElement.prototype as unknown as { getComputedTextLength: () => number }).getComputedTextLength = function (this: SVGElement) {
  return (this.textContent ?? "").length * 20; // jsdom has no text layout
};
function stage(p: ReturnType<typeof compile>, c: unknown, t: number): SVGSVGElement {
  const doc = dom.window.document;
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg") as unknown as SVGSVGElement;
  doc.body.appendChild(svg);
  const map = buildStage(svg, p, c, { lang: "en" });
  map.render(t);
  return svg;
}
