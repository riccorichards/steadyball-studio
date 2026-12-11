// Reel energy (docs/pm/specs/reel-energy.md): plates behind every text, the off-frame check, the
// spotlight, the distance counter, the goal moment, the close follow camera and the voice's moods.
// The test shot list: fixtures/reel-energy (copy frozen from box-to-box-01 v1). No Gemini call here.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it, vi } from "vitest";
import { JSDOM } from "jsdom";
import { VOICE_MOODS, parseCinematic } from "@pss/schema";
import {
  COUNTER, FOLLOW, PLAYER_H, SHAKE, TEXT_PLATE, TITLE, buildStage, camera, checkCinematic, compile, counterBox, counterText, endLayout,
  SERIES, openLayout, project, titleLayout, type BrandFace, type CineFinding, type FaceMeasure,
} from "@pss/cinema";
import { readFont } from "../../../scripts/font-metrics";
import { LIVELY, MOODS, STYLE, voiceStyle } from "../../../scripts/gemini-tts";
import { lineHash, planVoice, recordVoice, voiceLines, type VoiceDeps } from "../../../scripts/cinematic-voice";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..") + "/";
const read = (rel: string) => JSON.parse(readFileSync(`${root}${rel}`, "utf8"));
const raw = read("packages/cinema/test/fixtures/reel-energy/cinematic.json");
const copy = read("packages/cinema/test/fixtures/reel-energy/copy.json");
const parsed = parseCinematic(raw);
if (!parsed.ok) throw new Error(JSON.stringify(parsed.issues));
const list = parsed.value;
const LANGS = ["en", "ka", "ru", "tr"];
// the real fonts of the series' project, as check-cinematic measures them (scripts/cinematic-io.ts brandWidthOf, plateWidthOf)
const fonts = `${root}cinematic/${SERIES["box-to-box"]!.project}/assets/fonts/`;
const font = (f: string) => readFont(fonts + f);
const FILE: Record<BrandFace, [string, string]> = {
  display: ["Exo2_900Black_Italic.ttf", "NotoSansGeorgianSemiCondensed-Black.ttf"], word: ["Exo2_900Black.ttf", "Exo2_900Black.ttf"],
  body: ["Exo2_700Bold.ttf", "NotoSansGeorgian_700Bold.ttf"], chip: ["Exo2_800ExtraBold_Italic.ttf", "NotoSansGeorgian_800ExtraBold.ttf"],
};
const faces = Object.fromEntries(Object.entries(FILE).map(([k, [en, ka]]) => [k, [font(en), font(ka)]]));
const bw: FaceMeasure = (face, text, px, lang) => faces[face]![lang === "ka" ? 1 : 0]!.width(text, px);
const plateWidth = (text: string, size: number, lang: string) => (lang === "ka" ? faces.chip![1]!.width(text, size) : faces.chip![0]!.width(text, size, 1));
const platforms = read("docs/pm/data/platforms.json");
const profiles = Object.fromEntries(platforms.groups.social.map((id: string) => [id, platforms.profiles[id]]));
const check = (l: unknown, c = copy) => checkCinematic(l, { copy: c, voiceSeconds: () => 1, profiles, stepMs: 100, brandWidth: bw, plateWidth, langs: LANGS });
const clone = <T>(v: T): T => structuredClone(v);
const SAFE = { x0: 60, x1: 960, y0: 210, y1: 1600 };
const inside = (b: { x: number; y: number; w: number; h: number }) => b.x >= SAFE.x0 - 0.01 && b.x + b.w <= SAFE.x1 + 0.01 && b.y >= SAFE.y0 && b.y + b.h <= SAFE.y1;
const prog = compile(list, { copy: copy.en });
const beat = (id: string) => prog.beats.find((b) => b.id === id)!;

describe("the test shot list", () => {
  it("passes check-cinematic in en, ka, ru and tr (real fonts)", () => {
    expect(check(raw)).toEqual([]);
  });
});

describe("1. a plate behind every text", () => {
  it.each(LANGS)("%s: the open card's question and slogan sit on navy plates wider than their words", (lang) => {
    const c = copy[lang];
    const o = openLayout({ label: c.open.label, l1: c.open.l1, l2: c.open.l2, sub: c.open.sub, slogan: c.end.slogan }, lang, bw);
    for (const l of [...o.sub, ...o.slogan]) expect(l.box.w).toBeCloseTo(bw("body", l.text, l.size, lang) + 2 * TEXT_PLATE.padX, 3);
  });
  it.each(LANGS)("%s: every title and end-card line is on a plate, the bar, the chip or the pill", (lang) => {
    const c = copy[lang];
    const t = titleLayout(c.ask, "card", lang, bw);
    expect(t.lines.map((l) => l.on)).toEqual(expect.arrayContaining(["chip", "plate", "bar"]));
    const e = endLayout({ ...c.end, slogan: c.end.slogan, cta: c.end.cta }, lang, bw);
    expect(e.lines.every((l) => ["plate", "bar", "chip", "pill"].includes(l.on))).toBe(true);
    for (const l of [...t.lines, ...e.lines]) expect(inside(l.box)).toBe(true);
  });
  it("a painted word gets its plate, flat on the grass under the word", () => {
    const svg = stage();
    const g = [...svg.querySelectorAll("text")].find((t) => t.textContent === "ARRIVE")!.parentElement!;
    const rect = g.querySelector("rect")!;
    expect(rect.getAttribute("fill")).toBe("#120C33");
    expect(rect.nextElementSibling).toBe(g.querySelector("text")); // under the word
  });
});

describe("2. the check catches text off the frame", () => {
  it.each(LANGS)("%s: v1's ask title (\"Who's the best box-to-box…\") wraps and shrinks inside the safe band", (lang) => {
    const t = titleLayout(copy[lang].ask, "card", lang, bw);
    expect(t.fits).toBe(true);
    for (const l of t.lines) expect(l.box.x + l.box.w).toBeLessThanOrEqual(TITLE.x + TITLE.width + 0.01);
  });
  it.each(LANGS)("%s: a title that can't fit even wrapped and at its smallest size fails the check, naming the beat and the language", (lang) => {
    const c = clone(copy);
    c[lang].ask.l1 = "Whoisthebestboxtoboxmidfielderintheworldrightnowtoday";
    const fs = check(raw, c).filter((f: CineFinding) => f.rule === "overlap");
    expect(fs.length).toBeGreaterThan(0);
    expect(fs[0]!.where).toBe("beat 5 (ask)");
    expect(fs[0]!.element).toBe('title "ask"');
    expect(fs[0]!.langs).toEqual([lang]);
  });
});

describe("3. the spotlight", () => {
  it("follows the player: the ring's centre is his spot at every moment", () => {
    const s = prog.spotlights[0]!, p = prog.players.find((q) => q.beat === "run" && q.id === "8")!;
    for (const t of [s.t + 0.5, s.t + 2, s.t + 4]) expect(s.pos(t)).toEqual(p.pos(t));
    expect(s.label).toBe("tag.eight");
  });
  it("draws a ring under him and his tag above his head", () => {
    const svg = stage(beat("run").start + 3);
    const p = prog.players.find((q) => q.beat === "run" && q.id === "8")!, t = beat("run").start + 3;
    const foot = project(camera(prog.camera(t)), p.pos(t))!;
    const ring = [...svg.querySelectorAll("path")].find((e) => e.getAttribute("fill") === "#45D6FF" && e.getAttribute("d"))!;
    const xs = (ring.getAttribute("d")!.match(/-?\d+(\.\d+)?/g) ?? []).map(Number).filter((_, i) => i % 2 === 0);
    expect((Math.min(...xs) + Math.max(...xs)) / 2).toBeCloseTo(foot[0], -1);
    const tag = [...svg.querySelectorAll("text")].find((e) => e.textContent === "8")!.parentElement!.parentElement!;
    const [tx, ty] = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(tag.getAttribute("transform")!)!.slice(1).map(Number);
    expect(tx).toBeCloseTo(foot[0], -1);
    expect(ty!).toBeLessThan(foot[1] - 40); // above his head
  });
  it("needs a player of the beat's play", () => {
    const l = clone(raw);
    l.beats[1].marks[0].player = "10";
    expect(check(l).map((f) => `${f.rule} ${f.element}`)).toContain('library spotlight on "10"');
  });
});

describe("4. the distance counter", () => {
  const c = prog.counters[0]!;
  const path = Math.hypot(37 - 34, 62 - 18);
  it("counts the metres of his real path and the play's seconds", () => {
    expect(c.metres(c.t)).toBe(0);
    expect(c.most.metres).toBeCloseTo(path, 0);
    expect(c.most.seconds).toBeCloseTo(5.2, 1);
    expect(counterText(c.most.metres, c.most.seconds, "en")).toBe("44 m · 5 s");
    expect(counterText(75, 12, "ru")).toBe("75 м · 12 с");
  });
  it("starts from `from`; slow motion counts true (play) seconds", () => {
    const l = clone(list);
    const m = l.beats[1]!.marks![1] as { from?: number };
    m.from = 31;
    l.beats[1]!.play!.slowmo = { at: 1, for: 2, speed: 0.5 };
    const k = compile(l).counters[0]!;
    expect(k.metres(k.t)).toBe(31);
    const reel = 3;
    expect(k.seconds!(k.t + reel)).toBeLessThan(reel - 0.5);
  });
  it("its plate sits in a slot inside the safe area, never over the player (bottom here)", () => {
    expect(c.place).toBe("bottom");
    for (const lang of LANGS) expect(inside(counterBox(c, lang, bw))).toBe(true);
  });
  it("the check fails when the counter stands over the focus", () => {
    const l = clone(raw);
    // a still camera: the 8 runs up the whole frame, through both slots
    const still = { on: [35.5, 40], elev: 55, dist: 45, hold: true };
    l.beats[1].shot = { type: "hold", poses: [{ at: 0, ...still }, { at: 6, ...still }] };
    const all = check(l);
    const fs = all.filter((f) => f.rule === "overlap" && f.message.includes("over the beat's focus"));
    expect(fs.length).toBeGreaterThan(0);
    expect(fs[0]!.element).toBe('counter on "8" and player 8');
  });
});

describe("5. the goal moment", () => {
  const g = prog.goals[0]!;
  it("a white flash time, the crowd's sound and a short shake of the camera", () => {
    expect(g).toBeCloseTo(beat("goal").start + 2.4, 6);
    expect(prog.sfx.some((s) => s.src === "assets/sfx/cheer.mp3" && Math.abs(s.start - g) < 0.05)).toBe(true);
    const still = compile({ ...list, beats: list.beats.map((b) => ({ ...b, marks: b.marks?.filter((m) => m.mark !== "goal") })) });
    expect(prog.camera(g + 0.05)).not.toEqual(still.camera(g + 0.05));
    expect(prog.camera(g + SHAKE.seconds + 0.01)).toEqual(still.camera(g + SHAKE.seconds + 0.01));
    expect(prog.camera(g - 0.01)).toEqual(still.camera(g - 0.01));
  });
  it("needs a shot in the beat's play", () => {
    const l = clone(raw);
    l.beats[3].play.def.ball = l.beats[3].play.def.ball.slice(0, 1);
    expect(check(l).map((f) => `${f.rule} ${f.element}`)).toContain("library goal");
  });
});

describe("6. the close follow camera", () => {
  it("keeps the 8 in the frame's middle, inside the safe area, about 3 times v1's ~15 px", () => {
    const b = beat("run"), p = prog.players.find((q) => q.beat === "run" && q.id === "8")!;
    for (let t = b.start + 0.4; t < b.end - 0.2; t += 0.25) {
      const cam = camera(prog.camera(t)), at = p.pos(t);
      const foot = project(cam, at)!, top = project(cam, [at[0], at[1], PLAYER_H])!;
      expect(foot[1] - top[1]).toBeGreaterThan(45);
      expect(inside({ x: foot[0] - 30, y: top[1], w: 60, h: foot[1] - top[1] })).toBe(true);
    }
    expect(prog.camera(b.start + 2)[4]).toBeCloseTo(FOLLOW.dist, 6);
  });
  it("names a player of the beat's play", () => {
    const l = clone(raw);
    delete l.beats[1].shot.player;
    expect(check(l).map((f) => `${f.rule} ${f.element}`)).toContain("library shot follow");
  });
});

describe("7. the voice's moods (Gemini mocked)", () => {
  const temps: string[] = [];
  afterEach(() => temps.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));
  const temp = () => (temps.push(mkdtempSync(join(tmpdir(), "reel-energy-"))), temps.at(-1)!);
  const voiced = (moods: Record<string, string | undefined>) => {
    const l = clone(list);
    for (const b of l.beats) if (b.id in moods) b.voice = { line: b.id, ...(moods[b.id] ? { mood: moods[b.id] as never } : {}) };
    return l;
  };
  const vcopy = { en: { run: { voice: "Win it and run!" }, goal: { voice: "He arrives late... GOAL!" }, ask: { voice: "Who's the best?" } } };

  it("the base is the lively coach: same voice, no calm and steady, no 'same energy'", () => {
    expect(voiceStyle()).toBe(LIVELY);
    expect(LIVELY).toMatch(/lively and expressive/);
    expect(LIVELY).not.toMatch(/calm|steady|same voice and energy/);
    expect(voiceStyle("calm")).toBe(STYLE);
  });
  it.each(VOICE_MOODS)("%s: the prompt is the lively coach plus its own short direction", (m) => {
    const p = voiceStyle(undefined, m);
    expect(p.startsWith(LIVELY)).toBe(true);
    expect(p.endsWith(MOODS[m])).toBe(true);
    expect(MOODS[m].length).toBeLessThan(120);
  });
  it("the mood is in the take's hash: changing it re-records that line only", async () => {
    const dir = temp();
    const lines = voiceLines(voiced({ run: "excited", goal: "excited", ask: "playful" }), vcopy, ["en"], dir);
    expect(lines.find((l) => l.line === "goal")!.hash).toBe(lineHash("He arrives late... GOAL!", voiceStyle(undefined, "excited")));
    const deps: VoiceDeps = {
      speak: vi.fn(async (s: string) => Buffer.from(s)),
      align: (_w, _l, texts) => texts.map((_, k) => ({ startMs: k * 1000, endMs: k * 1000 + 900, keyMs: null })),
      cut: (_m, _c, dest) => writeFileSync(dest, "m4a"),
    };
    await recordVoice(planVoice(lines, dir).record, { reel: "t", voiceDir: dir, masterDir: temp(), deps });
    // one take per style prompt: the two excited lines read together, the playful one alone
    expect(deps.speak).toHaveBeenCalledTimes(2);
    expect(deps.speak).toHaveBeenCalledWith("Win it and run!\n\nHe arrives late... GOAL!", voiceStyle(undefined, "excited"));
    expect(deps.speak).toHaveBeenCalledWith("Who's the best?", voiceStyle(undefined, "playful"));
    expect(planVoice(lines, dir).record).toEqual([]);
    const again = voiceLines(voiced({ run: "excited", goal: "proud", ask: "playful" }), vcopy, ["en"], dir);
    expect(planVoice(again, dir).record.map((l) => l.line)).toEqual(["goal"]);
  });
  it("style calm keeps the posted reels' hash; a line with no style or mood keeps a calm take until its words change", () => {
    const dir = temp();
    const calm = voiceLines(voiced({ run: undefined }), vcopy, ["en"], dir)[0]!;
    writeFileSync(join(dir, "run.en.m4a"), "m4a");
    writeFileSync(join(dir, "takes.json"), JSON.stringify({ "run.en": lineHash("Win it and run!") }));
    expect(lineHash("Win it and run!")).toBe(lineHash("Win it and run!", STYLE));
    expect(planVoice([calm], dir).record).toEqual([]);
    const l = clone(list);
    l.beats[1]!.voice = { line: "run", style: "lively" };
    expect(planVoice(voiceLines(l, vcopy, ["en"], dir), dir).record).toHaveLength(1);
  });
});

// the stage in a jsdom of its own (the scripts this file tests read their paths from node's URL)
const dom = new JSDOM("<!doctype html><body></body>");
(dom.window.SVGElement.prototype as unknown as { getComputedTextLength: () => number }).getComputedTextLength = function (this: SVGElement) {
  return (this.textContent ?? "").length * 20; // jsdom has no text layout
};
function stage(t = beat("rule").start + 3): SVGSVGElement {
  const doc = dom.window.document;
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg") as unknown as SVGSVGElement;
  doc.body.appendChild(svg);
  const map = buildStage(svg, prog, copy.en, { lang: "en" });
  map.render(t);
  return svg;
}
