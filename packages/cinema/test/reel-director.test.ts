// Reel director phase 3 (docs/pm/specs/reel-director.md): the reel renders a recorded take's drawings.
// The test shot list: fixtures/reel-director (one beat plays test/drawings#right, a take with all seven
// drawing kinds, with a slow motion; its play file is in fixtures/reel-director/plays/, next to it).
import { readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import { parseCinematic, parsePlayFile, type CineDrawing, type Cinematic, type PlayFile } from "@pss/schema";
import { DOUBT, SHOWN, actionClock, buildStage, catalogMarkdown, checkCinematic, compile, drawWindows, labelKey, reelDrawings, resolvePlayRefs, type Program } from "@pss/cinema";
import { resolveShotList } from "../../../scripts/play-io";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..") + "/";
const FIX = `${root}packages/cinema/test/fixtures/reel-director`;
const read = (p: string) => JSON.parse(readFileSync(p, "utf8"));
const playJson = read(`${FIX}/plays/test/drawings.json`);
const file = (() => {
  const p = parsePlayFile(playJson);
  if (!p.ok) throw new Error(JSON.stringify(p.issues));
  return p.value;
})();
// loaded as check-cinematic loads it (scripts/cinematic-io.ts: the shot list's own plays/ first); the
// check with the real fonts and the platforms' safe areas, and make-cinematic's pre-check, are in
// packages/reels/test/cinema-precheck.test.ts (cinematic-io loads the reels package)
const shots = resolveShotList(read(`${FIX}/cinematic.json`), [`${FIX}/plays`]);
const io = { raw: shots.list as Record<string, unknown>, playProblems: shots.problems, copy: read(`${FIX}/copy.json`) as Record<string, Record<string, unknown>> };
const parsed = parseCinematic(io.raw);
if (!parsed.ok) throw new Error(JSON.stringify(parsed.issues));
const list: Cinematic = parsed.value;
const prog: Program = compile(list);
const draw = (list.beats[0]!.play as { draw?: CineDrawing[] }).draw ?? [];
const LANGS = ["ka", "en", "ru", "tr"];

describe("a shot list that plays a take brings its drawings", () => {
  it("all seven kinds, timed on the take's action seconds", () => {
    expect(io.playProblems).toEqual([]);
    expect(draw.map((d) => d.type)).toEqual(["box", "offside", "run", "pass", "spotlight", "question", "label"]);
    const run = draw.find((d) => d.type === "run")!;
    // the recorded run as its path and the second he reaches each point
    expect(run).toMatchObject({ player: "10", points: [[45, 71], [45, 78], [40.5, 87]], times: [1, 2.6, 4.6], in: 1, out: 4.8, colour: "green" });
    expect(draw.find((d) => d.type === "spotlight")).toMatchObject({ player: "10", tag: "10" });
    // a label's words are a copy key: labels.<its text, dashed>; a box's plate is mapped by the shot list
    expect(draw.find((d) => d.type === "label")).toMatchObject({ text: "labels.the-channel" });
    expect(draw.find((d) => d.type === "box")).toMatchObject({ label: "labels.space", pin: ["t5", "t4"] });
  });

  it("a take's speed divides the drawings' times, as its runs'", () => {
    const fast = structuredClone(playJson);
    fast.takes.right.speed = 2;
    const p = parsePlayFile(fast);
    if (!p.ok) throw new Error("schema");
    const d = reelDrawings(p.value, "right", undefined).draw;
    expect(d.find((x) => x.id === "run1")).toMatchObject({ in: 0.5, out: 2.4, times: [0.5, 1.3, 2.3] });
  });

  it('"drawings": false brings none; a list of indexes or ids keeps only those; a missing one is a problem', () => {
    const at = (beat: Record<string, unknown>) => {
      const { list: l, problems } = resolvePlayRefs({ ...io.raw, beats: [{ id: "b", d: 6, ...beat }] }, (n) => (n === "test/drawings" ? playJson : undefined));
      return { draw: ((l as Cinematic).beats[0]!.play as { draw?: CineDrawing[] }).draw ?? [], problems };
    };
    expect(at({ play: "test/drawings#right", drawings: false }).draw).toEqual([]);
    expect(at({ play: { play: "test/drawings#right", drawings: ["run1", 0] } }).draw.map((d) => d.id)).toEqual(["run1", "box1"]);
    expect(at({ play: { parts: [{ play: "test/drawings#right", drawings: [6] }] } }).problems).toEqual([]);
    expect(at({ play: "test/drawings#right", drawings: ["nope", 9] }).problems.join()).toMatch(/no drawing "nope".*no drawing #9/);
    expect(at({ play: "test/drawings#right", labels: { label1: "my.key" } }).draw.find((d) => d.type === "label")).toMatchObject({ text: "my.key" });
    expect(at({ play: "test/drawings#right", labels: { run1: "x" } }).problems.join()).toMatch(/"run1" is no label or space box/);
  });

  it("a label's default copy key", () => {
    expect(labelKey("sweet spot")).toBe("labels.sweet-spot");
    expect(labelKey("Free 10!")).toBe("labels.free-10");
    expect(labelKey("9 runs", "label2")).toBe("labels.label2-9-runs");
  });
});

describe("the drawings move with the play's clock", () => {
  it("slow motion stretches a window, a freeze holds it, a rewind opens it again", () => {
    // a 4 s play from reel 0: plain, it shows for action 1-2 at reel 1-2
    const plain = actionClock(0, 4, 0);
    expect(drawWindows(plain, 4, 1, 2, 0, 6)).toEqual([[1, 2]]);
    const slow = actionClock(0, 4, 0, [{ at: 1, for: 2, speed: 0.5 }]);
    expect(drawWindows(slow, 4, 1, 2, 0, 6)[0]![1]).toBeCloseTo(3, 1);
    const frozen = actionClock(0, 4, 0, [], [{ at: 1.5, for: 1 }]);
    expect(drawWindows(frozen, 4, 1, 2, 0, 6)[0]![1]).toBeCloseTo(3, 1);
    const back = actionClock(0, 4, 0, [], [], { at: 4.5, for: 1, to: 0 });
    expect(drawWindows(back, 4, 1, 2, 0, 9).length).toBe(2);
    // one that lasts to the play's end stays while the play holds there
    expect(drawWindows(plain, 4, 3, 4, 0, 6)).toEqual([[3, 6]]);
  });

  it("the fixture's program: a box, three paths, two plates, a spotlight with his number, a \"?\"", () => {
    expect(prog.areas.map((a) => a.id)).toEqual(["box1"]);
    expect(prog.paths.map((p) => p.kind).sort()).toEqual(["offside", "pass", "run"]);
    expect(prog.tags.map((t) => t.text)).toEqual(["labels.space", "labels.the-channel"]);
    expect(prog.spotlights).toMatchObject([{ player: "10", label: "10", labelRaw: true }]);
    expect(prog.doubts).toMatchObject([{ player: "t6" }]);
    // the reel's accent (gap = pink) unless the drawing has a colour (the run arrow is green)
    expect(prog.areas[0]!.colour).toBe(prog.accent);
    expect(prog.paths.find((p) => p.kind === "run")!.colour).not.toBe(prog.accent);
  });

  it("the run arrow draws on as he runs, ahead of him; slow motion slows it", () => {
    const run = prog.paths.find((p) => p.kind === "run")!;
    const ts = Array.from({ length: 70 }, (_, i) => run.t + i * 0.1);
    const pr = ts.map((t) => run.progress!(t));
    expect(pr[0]).toBe(0);
    for (let i = 1; i < pr.length; i++) expect(pr[i]!).toBeGreaterThanOrEqual(pr[i - 1]! - 1e-9);
    expect(pr[pr.length - 1]).toBe(1);
    // the slow motion (beat 3.2-4.4 s at half speed) draws it half as fast as before it
    const rate = (a: number) => (run.progress!(a + 0.2) - run.progress!(a)) / 0.2;
    expect(rate(3.5)).toBeLessThan(rate(2.6) * 0.75);
  });

  it("a pinned box moves with its two players", () => {
    const box = prog.areas[0]!;
    const t5 = prog.players.find((p) => p.id === "t5")!, t4 = prog.players.find((p) => p.id === "t4")!;
    for (const t of [box.t, box.hide - 0.01]) {
      const s = box.shape(t), a = t5.pos(t), b = t4.pos(t);
      // its first corner: 12% of the way from t5 to t4, 1 m behind them
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]), e = [(b[0] - a[0]) / len, (b[1] - a[1]) / len];
      expect(s[0]![0]).toBeCloseTo(a[0] + 0.12 * len * e[0]! - e[1]!, 5);
      expect(s[0]![1]).toBeCloseTo(a[1] + 0.12 * len * e[1]! + e[0]!, 5);
    }
  });
});

describe("check-cinematic covers the drawings", () => {
  it("names a label's missing words, a player who isn't in the play, a colour off the palette, a plate under the buttons", () => {
    const bad = structuredClone(io.raw) as { beats: { play: { draw: CineDrawing[] } }[] };
    const ds = bad.beats[0]!.play.draw;
    ds.find((d) => d.type === "label")!.text = "labels.nothing";
    ds.find((d) => d.type === "question")!.player = "t9";
    ds.find((d) => d.type === "pass")!.colour = "purple";
    const f = checkCinematic(bad, { copy: io.copy, voiceSeconds: () => 1, profiles: {}, langs: LANGS });
    const msgs = f.map((x) => `${x.element}: ${x.message}`).join("\n");
    expect(msgs).toMatch(/label1 \(label\).*copy key "labels.nothing" is missing/);
    expect(msgs).toMatch(/q1 \(question\): no player "t9" in this beat's play/);
    expect(msgs).toMatch(/pass1 \(pass\): colour "purple" isn't in the palette/);
    const low = structuredClone(io.raw) as typeof bad;
    (low.beats[0]!.play.draw.find((d) => d.type === "label") as { at: number[] }).at = [57, 80];
    const right = { name: "right buttons", x: 900, y: 0, w: 180, h: 1920 };
    const g = checkCinematic(low, { copy: io.copy, voiceSeconds: () => 1, profiles: { p: { name: "P", covers: [right] } }, langs: ["en"] });
    expect(g.some((x) => x.rule === "safe" && /plate "THE CHANNEL"/.test(x.element))).toBe(true);
    expect(checkCinematic(io.raw, { copy: io.copy, voiceSeconds: () => 1, profiles: { p: { name: "P", covers: [right] } }, langs: LANGS })).toEqual([]);
  });

  it("a \"?\" bubble and a spotlight tag that clash while the tag pops in fail the check (channels-01's mismatch)", () => {
    // one player; the "?" over him until 0.6 s, his spotlight tag from 0.3 s: the frames show them
    // together from about 0.5 s (the tag at half its size); the check used to count the tag from 0.85 s
    const l = {
      kind: "cinematic", id: "clash", series: "channels", page: "p", excerpt: true,
      beats: [{
        id: "a", d: 2, shot: { type: "hold", on: [34, 60], elev: 50, dist: 40 },
        play: { def: { players: [{ id: "p", kit: "home", at: [34, 60] }] }, show: 0 },
        marks: [{ mark: "doubt", player: "p", at: 0, until: 0.6 }, { mark: "spotlight", player: "p", at: 0.3, label: "tag" }],
      }],
    };
    const copy = Object.fromEntries(LANGS.map((k) => [k, { tag: "Ten" }]));
    const f = checkCinematic(l, { copy, voiceSeconds: () => 1, profiles: {}, langs: ["en"], stepMs: 100 });
    expect(f.some((x) => x.rule === "overlap" && /"\?" over p/.test(x.element) && /spotlight tag/.test(x.element))).toBe(true);
    expect(SHOWN.spotTag).toBeLessThan(0.25);
    expect(SHOWN.doubt).toBeLessThan(DOUBT.pop / 2);
  });
});

describe("the stage draws them in the scene's styles", () => {
  const dom = new JSDOM("<!doctype html><body></body>");
  (dom.window.SVGElement.prototype as unknown as { getComputedTextLength: () => number }).getComputedTextLength = function (this: SVGElement) {
    return (this.textContent ?? "").length * 20; // jsdom has no text layout
  };
  const at = (t: number) => {
    const doc = dom.window.document;
    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg") as unknown as SVGSVGElement;
    svg.id = `s${Math.round(t * 100)}`;
    doc.body.appendChild(svg);
    buildStage(svg, prog, io.copy.en, { lang: "en" }).render(t);
    return svg;
  };
  it("the box glows (fill, edge, halo), the run arrow has a trail and a head, the pass line is dashed", () => {
    const svg = at(1.8);
    const pink = [...svg.querySelectorAll(`path[fill="${prog.accent}"]`)].filter((p) => (p.getAttribute("d") ?? "") !== "");
    expect(pink.length).toBeGreaterThan(0); // the box's fill
    const late = at(4.2);
    const green = [...late.querySelectorAll("path")].filter((p) => p.getAttribute("stroke") === "#22C55E" || p.getAttribute("fill") === "#22C55E").filter((p) => p.getAttribute("d"));
    expect(green.length).toBeGreaterThanOrEqual(3); // trail, line, head
    expect([...late.querySelectorAll('path[stroke-dasharray="16 12"]')].some((p) => p.getAttribute("d"))).toBe(true);
  });
});

it("the catalog documents the drawings", () => {
  const md = catalogMarkdown();
  expect(md).toMatch(/## Drawings/);
  for (const k of ["box", "offside", "run", "pass", "spotlight", "question", "label"]) expect(md).toContain(`\`${k}\``);
});

// (the fixture play is a play file of its own: it passes check-play)
it("the fixture's play file is valid", () => {
  expect((file as PlayFile).takes.right!.drawings!.length).toBe(7);
});
