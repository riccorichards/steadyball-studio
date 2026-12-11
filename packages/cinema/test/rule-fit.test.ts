// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it } from "vitest";
import { parseCinematic } from "@pss/schema";
import { PLATE, buildStage, checkCinematic, compile, fitPlate } from "@pss/cinema";
import { readFont } from "../../../scripts/font-metrics";
import { resolveShotList } from "../../../scripts/play-io";

// The rule frame's words fit their lanes (fit.ts), and check-cinematic's overlap rule.
const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..");
const read = (rel: string) => readFileSync(join(root, rel), "utf8");
const REEL = "half-space-01-sweet-spot";
// the reel frozen as it was before the brand open (fixtures/half-space-01-sweet-spot): the live reel may change
const FROZEN = `packages/cinema/test/fixtures/${REEL}`;
// its plays are recorded takes (playbook/plays/half-space/sweet-spot.json): loaded as the scripts load them
const list = resolveShotList(JSON.parse(read(`${FROZEN}/cinematic.json`))).list;
const copy = JSON.parse(read(`${FROZEN}/copy.json`));
const platforms = JSON.parse(read("docs/pm/data/platforms.json"));
const profiles = Object.fromEntries(platforms.groups.social.map((id: string) => [id, platforms.profiles[id]]));
// as scripts/cinematic-io.ts plateWidthOf (which can't load under jsdom): the fonts the scene draws plates in
const exo = readFont(join(root, "cinematic/pitch-map/assets/fonts/Exo2_800ExtraBold_Italic.ttf"));
const geo = readFont(join(root, "cinematic/pitch-map/assets/fonts/NotoSansGeorgian_800ExtraBold.ttf"));
const plateWidth = (text: string, size: number, lang: string) => (lang === "ka" ? geo.width(text, size) : exo.width(text, size, 1));
const check = (l: unknown, c: Record<string, unknown> = copy) => checkCinematic(l, { copy: c, voiceSeconds: () => 1, profiles, stepMs: 250, plateWidth });

/** 0.6 em a character */
const m = (s: string, px: number) => s.length * 0.6 * px;

describe("fitPlate", () => {
  it("a plate that fits its strip is as it was (0.9 em padding)", () => {
    const f = fitPlate("FAR", 40, 500, m);
    expect(f).toMatchObject({ size: 40, lines: ["FAR"], pad: 0.9, fits: true });
  });
  it("first the padding gives way, smoothly, then the font shrinks", () => {
    const a = fitPlate("OPEN", 40, 4 * 0.6 * 40 + 0.6 * 40, m); // room for 0.6 em of padding
    expect(a.size).toBe(40);
    expect(a.pad).toBeCloseTo(0.6);
    const b = fitPlate("OPEN", 40, 80, m);
    expect(b.size).toBeLessThan(40);
    expect(b.pad).toBe(PLATE.tight);
    expect(b.w - 2 * PLATE.skew).toBeLessThanOrEqual(80);
  });
  it("a text with a space stacks on two lines before it gets too small; one word that can't fit doesn't", () => {
    const two = fitPlate("TOO FAR AWAY", 40, 130, m);
    expect(two.fits).toBe(true);
    expect(two.lines).toHaveLength(2);
    expect(two.size).toBeGreaterThanOrEqual(PLATE.min);
    const one = fitPlate("SUPERCALIFRAGILISTIC", 40, 130, m);
    expect(one).toMatchObject({ fits: false, size: PLATE.min, lines: ["SUPERCALIFRAGILISTIC"] });
  });
});

describe("check-cinematic: the overlap rule", () => {
  it("half-space 1 as it is: every rule word fits its lane, in every language", () => {
    expect(check(list).filter((f) => f.rule === "overlap")).toEqual([]);
  });
  it("a word too wide for its lane fails, and the check says why", () => {
    const c = structuredClone(copy);
    c.ru.ground.rule = [...c.ru.ground.rule];
    c.ru.ground.rule[1] = "Свободно"; // a known too-wide word: one long word, it cannot stack
    const fs = check(list, c).filter((f) => f.rule === "overlap");
    expect(fs.length).toBeGreaterThan(0);
    expect(fs.every((f) => f.langs!.join() === "ru")).toBe(true);
    const lane = fs.find((f) => f.element === 'plate "СВОБОДНО"')!;
    expect(lane.where).toBe("beat 6 (rule)");
    expect(lane.message).toMatch(/doesn't fit its lane \(\d+ px wide at this camera\) even at 20 px \(one word: it cannot stack\): a shorter word, or a camera closer to the lanes/);
  });
  it("two plates on one spot overlap; a plate past the frame's edge is cut", () => {
    const l = structuredClone(list);
    const b = l.beats.find((x: { id: string }) => x.id === "where");
    b.zones = [
      ...(b.zones ?? []),
      { id: "lane-centre", do: "label", text: "centre.label", spot: [34, 60], at: 1, until: 3 },
      { id: "lane-centre", do: "label", text: "wing.label", spot: [34, 60], at: 1, until: 3 },
      { id: "lane-centre", do: "label", text: "half.label", spot: [-40, 60], at: 1, until: 3 },
    ];
    const fs = check(l, { ...copy, tr: undefined }).filter((f) => f.rule === "overlap" && f.where === "beat 2 (where)");
    expect(fs.some((f) => f.element === 'plate "CENTRE" and plate "WING"' && /^overlap/.test(f.message))).toBe(true);
    expect(fs.some((f) => f.element === 'plate "HALF-SPACE"' && /cut by the frame's edge/.test(f.message))).toBe(true);
  });
});

describe("the scene draws the rule words inside their lanes", () => {
  beforeAll(() => {
    // jsdom has no text layout: Exo 2's real widths at the plate's size
    (window.SVGElement.prototype as unknown as { getComputedTextLength: () => number }).getComputedTextLength = function (this: SVGElement) {
      return plateWidth(this.textContent ?? "", Number(this.getAttribute("font-size")), "tr");
    };
  });
  it("tr, through the rule beat: each plate's mid-height width is inside its lane, none overlaps the next", () => {
    const parsed = parseCinematic(list);
    if (!parsed.ok) throw new Error("the reel doesn't parse");
    const prog = compile(parsed.value, { copy: copy.tr });
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg") as SVGSVGElement;
    document.body.appendChild(svg);
    const map = buildStage(svg, prog, copy.tr, { lang: "tr" });
    const rule = prog.tags.filter((t) => t.beat === "rule");
    expect(rule).toHaveLength(5);
    const groups = [...svg.querySelectorAll("g[opacity]")].filter((g) => g.querySelector("path") && g.querySelector("text") && g.children.length === 1);
    const last = rule[rule.length - 1]!;
    for (const t of [last.t + 0.6, last.t + 1.5, prog.stageEnd - 0.05]) {
      map.render(t);
      const spans = rule.map((tg) => {
        // the plate standing on this word's spot (two lanes carry the same word)
        const word = (copy.tr.ground.rule[Number(tg.text.split(".").pop())] as string).toLocaleUpperCase("tr");
        const at = project(map, tg.spot);
        const xOf = (x: Element) => Number(/translate\(([-\d.]+) /.exec(x.getAttribute("transform") ?? "")?.[1] ?? NaN);
        const g = groups.filter((x) => x.querySelector("text")!.textContent === word).sort((p, q) => Math.abs(xOf(p) - at) - Math.abs(xOf(q) - at))[0]!;
        expect(Math.abs(xOf(g) - at)).toBeLessThan(1);
        const d = g.querySelector("path")!.getAttribute("d")!;
        const xs = [...d.matchAll(/[ML](-?[\d.]+) /g)].map((q) => Number(q[1]));
        const k = Number(/scale\(([\d.]+)\)/.exec(g.firstElementChild!.getAttribute("transform")!)![1]);
        const cx = Number(/translate\(([-\d.]+) /.exec(g.getAttribute("transform")!)![1]);
        const half = ((xs[1]! - xs[0]!) / 2) * k; // the top edge's length: the mid-height width
        const [a, b] = [project(map, [tg.lane![0], tg.spot[1]]), project(map, [tg.lane![1], tg.spot[1]])];
        return { from: cx - half, to: cx + half, lane: [Math.min(a, b), Math.max(a, b)] };
      });
      for (const s of spans) {
        expect(s.from).toBeGreaterThanOrEqual(s.lane[0]! - 0.5);
        expect(s.to).toBeLessThanOrEqual(s.lane[1]! + 0.5);
      }
    }
  });
});
const project = (map: ReturnType<typeof buildStage>, p: [number, number]) => map.project(p)![0];
