// The brand open card, the corner logo and the spoken slogan (docs/pm/specs/brand-open.md).
// The test shot list: fixtures/brand-open (open, two beats of the half-space reel, the next-part end card).
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseCinematic } from "@pss/schema";
import {
  BRAND_BLOCKS, CORNER, OPEN, camera, checkCinematic, compile, cornerLayout, estimateWidth, openLayout, openParts, project,
  type CineFinding, type FaceMeasure,
} from "@pss/cinema";
import { resolveShotList } from "../../../scripts/play-io";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const read = (rel: string) => JSON.parse(readFileSync(`${root}${rel}`, "utf8"));
// the recorded takes ("play": "half-space/sweet-spot#wing") inlined, as check-cinematic loads them
const list = resolveShotList(read("packages/cinema/test/fixtures/brand-open/cinematic.json")).list as any;
const copy = read("packages/cinema/test/fixtures/brand-open/copy.json");
const platforms = read("docs/pm/data/platforms.json");
const profiles = Object.fromEntries(platforms.groups.social.map((id: string) => [id, platforms.profiles[id]]));
const clone = <T>(v: T): T => structuredClone(v);
const LANGS = ["en", "ka", "ru", "tr"];
/** the placeholder takes in cinematic/pitch-map/assets/voice/brand-open-test (seconds) */
const VOICE: Record<string, number> = { open: 3.0, where: 3.6, wing: 4.5, end: 2.6 };
const voiceSeconds = (line: string) => VOICE[line];
const measure: FaceMeasure = (_f, s, px) => estimateWidth(s, px);
const check = (l: unknown, o: Partial<Parameters<typeof checkCinematic>[1]> = {}) =>
  checkCinematic(l, { copy, voiceSeconds, profiles, stepMs: 100, brandWidth: measure, ...o });
const rules = (fs: CineFinding[]) => [...new Set(fs.map((f) => f.rule))].sort();
const SAFE = { x0: 60, x1: 960, y0: 210, y1: 1600 };
const inside = (b: { x: number; y: number; w: number; h: number }) => b.x >= SAFE.x0 && b.x + b.w <= SAFE.x1 && b.y >= SAFE.y0 && b.y + b.h <= SAFE.y1;
const texts = (lang: string) => {
  const c = copy[lang];
  return { label: c.open.label, l1: c.open.l1, l2: c.open.l2, sub: c.open.sub, slogan: c.end.slogan };
};

describe("the open card's layout (brand.ts)", () => {
  it.each(LANGS)("%s: every part inside the safe area, centred, no part over another, the topic the biggest text", (lang) => {
    const o = openLayout(texts(lang), lang, measure);
    expect(o.fits).toBe(true);
    const parts = openParts(o);
    expect(parts.map(([n]) => n)).toEqual(expect.arrayContaining(["open logo", "open series chip", "open topic line 1", "open question line 1", "open slogan line 1"]));
    for (const [, b] of parts) expect(inside(b)).toBe(true);
    for (const [, b] of parts) expect(Math.abs(b.x + b.w / 2 - OPEN.cx)).toBeLessThan(0.01);
    // top to bottom: each part starts where the one above ended
    for (let i = 1; i < parts.length; i++) expect(parts[i]![1].y).toBeGreaterThanOrEqual(parts[i - 1]![1].y + parts[i - 1]![1].h - 0.01);
    const topic = o.l1[0]!.size;
    expect(topic).toBeGreaterThan(o.lockup.word.size);
    for (const l of [...o.sub, ...o.slogan, o.chip!]) expect(topic).toBeGreaterThan(l.size);
    // the lockup: about 60 % of the frame
    expect(o.lockup.box.w / 1080).toBeGreaterThan(0.5);
    expect(o.lockup.box.w / 1080).toBeLessThanOrEqual(0.6 + 1e-9);
  });
  it("puts a short topic line on one line rather than splitting it", () => {
    const o = openLayout(texts("en"), "en", measure);
    expect(o.l1.map((l) => l.text)).toEqual(["THE HALF-SPACE"]);
    expect(o.l2).toHaveLength(2);
  });
  it("wraps and shrinks long Georgian lines to fit, never past the safe band", () => {
    const long = { label: "ნახევარსივრცე · მე-1 ნაწილი · სერია", l1: "ნახევარსივრცე და საჯარიმო", l2: "საჯარიმოში შესვლის საუკეთესო და უსწრაფესი გზა", sub: "როგორ პოულობს დე ბრუინე ყოველთვის თავისუფალ სივრცეს საჯარიმოს წინ?", slogan: "იფიქრე ერთი პასით წინ, ყოველთვის." };
    const o = openLayout(long, "ka", measure);
    expect(o.fits).toBe(true);
    expect(o.l2.length + o.l1.length).toBeGreaterThan(2);
    for (const [, b] of openParts(o)) expect(inside(b)).toBe(true);
  });
  it("says so when a word can't fit even at the smallest size", () => {
    const o = openLayout({ ...texts("ka"), l1: "ნახევარსივრცეებისმაგვარისაჯარიმოსკენმიმავალი" }, "ka", measure);
    expect(o.fits).toBe(false);
    expect(o.problems[0]).toMatch(/topic/);
  });
});

describe("the corner logo", () => {
  it("sits top-left inside the safe area, about 22 % of the frame wide", () => {
    const c = cornerLayout(measure);
    expect(inside(c.box)).toBe(true);
    expect(c.box.x).toBe(CORNER.x);
    expect(c.box.w / 1080).toBeGreaterThan(0.2);
    expect(c.box.w / 1080).toBeLessThanOrEqual(0.22 + 1e-9);
    expect(CORNER.opacity).toBe(0.85);
    expect(CORNER.fade).toBe(0.3);
  });
  it("spans from the end of the open card to the start of the end card", () => {
    const p = compile(parseOk(list));
    expect(p.brand.open).toEqual({ start: 0, d: 1.5 });
    const endStart = p.beats.find((b) => b.beat.brand === "next-part")!.start;
    expect(p.brand.corner).toEqual({ start: 1.5, end: endStart });
  });
  it('is off with "cornerLogo": false, and with no open card', () => {
    expect(compile(parseOk({ ...clone(list), cornerLogo: false })).brand.corner).toBeUndefined();
    const hook = clone(list);
    hook.beats[0].brand = "hook";
    expect(compile(parseOk(hook)).brand.corner).toBeUndefined();
    expect(compile(parseOk(hook)).brand.open).toBeUndefined();
  });
  it("runs to the reel's end when there is no end card", () => {
    const l = clone(list);
    l.beats.pop();
    const p = compile(parseOk(l));
    expect(p.brand.corner).toEqual({ start: 1.5, end: p.total });
  });
});

describe("the spoken slogan on the end card", () => {
  it("the end card's voice line (end.voice) plays at its beat", () => {
    const p = compile(parseOk(list));
    const end = p.beats.find((b) => b.beat.brand === "next-part")!;
    expect(p.voices.at(-1)).toEqual({ beat: "end", line: "end", start: end.start + 0.6, style: "lively" });
  });
  it("needs end.voice in copy.json and its voice file", () => {
    const c = clone(copy);
    delete c.tr.end.voice;
    const fs = check(list, { copy: c });
    expect(fs.some((f) => f.rule === "library" && /"end" \(voice\)/.test(f.message) && f.langs?.includes("tr"))).toBe(true);
    const nofile = check(list, { voiceSeconds: (line) => (line === "end" ? undefined : VOICE[line]) });
    expect(nofile.some((f) => f.rule === "library" && /end\.<lang>\.m4a/.test(f.message))).toBe(true);
  });
  it("must end before the reel does", () => {
    const fs = check(list, { voiceSeconds: (line) => (line === "end" ? 3.5 : VOICE[line]) });
    expect(fs.map((f) => [f.rule, f.element])).toEqual([["voice", 'voice "end"']]);
  });
});

describe("check-cinematic with the open card", () => {
  it("passes the test shot list in ka, en, ru and tr", () => {
    expect(check(list)).toEqual([]);
  });
  it("the open card's spoken question may run into beat 2, not past beat 2's own line", () => {
    expect(VOICE.open! + 0.15).toBeGreaterThan(1.5); // it does run past the card
    const fs = check(list, { voiceSeconds: (line) => (line === "open" ? 3.5 : VOICE[line]) });
    expect(fs.map((f) => [f.rule, f.element])).toEqual([["voice", 'voice "open"']]);
  });
  it("the open card is the first beat", () => {
    const l = clone(list);
    l.beats = [l.beats[1], l.beats[0], ...l.beats.slice(2)];
    const fs = check(l);
    expect(rules(fs)).toEqual(["library"]);
    expect(fs[0]!.message).toMatch(/first beat/);
  });
  it.each([[1.0, true], [1.2, false], [2.0, false], [2.4, true]])("its length: %s s fails = %s", (d, fails) => {
    const l = clone(list);
    l.beats[0].d = d;
    const fs = check(l).filter((f) => f.rule === "length");
    expect(fs.length > 0).toBe(fails);
    if (fails) expect(fs[0]!.message).toMatch(/1\.2-2/);
    expect(BRAND_BLOCKS.open).toMatchObject({ seconds: 1.5, min: 1.2, max: 2.0 });
  });
  it("needs open.l1 and open.l2", () => {
    const c = clone(copy);
    delete c.ka.open.l2;
    const fs = check(list, { copy: c });
    expect(fs.some((f) => f.rule === "library" && /"open" \(l1, l2\)/.test(f.message) && f.langs?.includes("ka"))).toBe(true);
  });
  it("a topic too long to fit fails the overlap rule, naming the language", () => {
    const c = clone(copy);
    c.ka.open.l1 = "ნახევარსივრცეებისმაგვარისაჯარიმოსკენმიმავალი";
    const fs = check(list, { copy: c });
    expect(fs.some((f) => f.rule === "overlap" && f.element === "open card" && f.langs?.join() === "ka")).toBe(true);
  });
  it("every open-card text is measured against the safe area", () => {
    const strict = { strict: { name: "strict", covers: [{ name: "middle band", x: 0, y: 880, w: 1080, h: 40 }] } };
    const fs = check(list, { profiles: strict });
    expect(fs.some((f) => f.rule === "safe" && f.element.startsWith("open "))).toBe(true);
  });
  it("the corner logo is measured too: under a top-left cover, and against a plate on it", () => {
    const strict = { strict: { name: "strict", covers: [{ name: "top-left", x: 0, y: 0, w: 120, h: 260 }] } };
    expect(check(list, { profiles: strict }).some((f) => f.rule === "safe" && f.element === "corner logo" && f.where.includes("where"))).toBe(true);
    // a label plate where the corner logo is, during the "wing" beat seen from above
    const l = clone(list);
    const w = l.beats.find((b: { id: string }) => b.id === "wing");
    w.shot = { type: "top-down", on: [34, 50], dist: 60 };
    const prog = compile(parseOk(l));
    const wing = prog.beats.find((b) => b.id === "wing")!;
    const cam = camera(prog.camera(wing.start + 3));
    let best: [number, number] = [0, 0], dist = Infinity;
    for (let mx = 0; mx <= 68; mx += 0.5)
      for (let my = 0; my <= 105; my += 0.5) {
        const s = project(cam, [mx, my]);
        const d = s ? Math.hypot(s[0] - 190, s[1] - 244) : Infinity;
        if (d < dist) (dist = d), (best = [mx, my]);
      }
    expect(dist).toBeLessThan(30);
    w.zones = [...(w.zones ?? []), { id: "lane-right-wing", do: "label", text: "wing.label", spot: best, at: 2.6, until: 3.4 }];
    const fs = check(l).filter((f) => f.rule === "overlap");
    expect(fs.some((f) => f.element.includes("corner logo") && f.where.includes("wing"))).toBe(true);
  });
  it("the old hook brand block still checks as before", () => {
    const l = clone(list);
    l.beats[0] = { id: "hook", d: 1.5, brand: "hook", voice: { line: "open", at: 0.15 } };
    expect(check(l)).toEqual([]);
  });
});

function parseOk(raw: unknown) {
  const r = parseCinematic(raw);
  if (!r.ok) throw new Error(r.issues.map((i) => `${i.path}: ${i.message}`).join("; "));
  return r.value;
}
