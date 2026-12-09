// @vitest-environment jsdom
/**
 * The move kept the look: the approved scene (test/fixtures/pitch-map.js, as it was in
 * cinematic/pitch-map/assets/) running each reel's hand-written choreography (test/fixtures/<id>.stage.html,
 * from the deleted compositions/<id>/stage.html), and the library (packages/cinema) running
 * reels/<id>/cinematic.json, draw the same SVG at the same moments: every visible path, plate, line,
 * player and ball, to a quarter pixel. Only the beat times shift.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import { beforeAll, describe, expect, it } from "vitest";
import { parseCinematic } from "@pss/schema";
import { buildStage, compile, ease } from "@pss/cinema";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../../..") + "/";
const read = (rel: string) => readFileSync(`${root}${rel}`, "utf8");
const fixture = (name: string) => read(`packages/cinema/test/fixtures/${name}`);
const LANG = "en";

type Render = (t: number) => void;
const NS = "http://www.w3.org/2000/svg";
const newSvg = (id: string) => {
  const svg = document.createElementNS(NS, "svg") as SVGSVGElement;
  svg.id = id;
  document.body.appendChild(svg);
  return svg;
};

/** Every drawn thing: tag and attributes (ids, filters and masks left out), hidden subtrees skipped. */
function drawn(svg: Element): string[] {
  const out: string[] = [];
  const walk = (e: Element) => {
    if (e.getAttribute("opacity") === "0") return;
    const tag = e.tagName.toLowerCase();
    if (tag === "defs" || tag === "mask" || tag === "filter") return;
    if (tag === "path" && !e.getAttribute("d")) return;
    const attrs = [...e.attributes].filter((a) => !["id", "filter", "mask"].includes(a.name)).map((a) => `${a.name}=${a.value}`).sort();
    if (tag !== "g" || attrs.length) out.push(`${tag} ${attrs.join(" ")}${tag === "text" ? ` "${e.textContent}"` : ""}`);
    [...e.children].forEach(walk);
  };
  [...svg.children].forEach(walk);
  return out;
}
const skeleton = (s: string) => s.replace(/-?\d+(\.\d+)?/g, "#");
const numbers = (s: string) => (s.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
function sameDrawing(a: string[], b: string[]): string | null {
  const sort = (l: string[]) => [...l].sort((x, y) => (skeleton(x) < skeleton(y) ? -1 : skeleton(x) > skeleton(y) ? 1 : numbers(x)[0]! - numbers(y)[0]!));
  const A = sort(a), B = sort(b);
  if (A.length !== B.length) return `${A.length} drawn things before, ${B.length} now`;
  for (let i = 0; i < A.length; i++) {
    if (skeleton(A[i]!) !== skeleton(B[i]!)) return `different element:\n  before ${A[i]!.slice(0, 200)}\n  now    ${B[i]!.slice(0, 200)}`;
    const na = numbers(A[i]!), nb = numbers(B[i]!);
    const k = na.findIndex((v, j) => Math.abs(v - nb[j]!) > 0.25);
    if (k >= 0) return `number ${k} differs (${na[k]} vs ${nb[k]}):\n  before ${A[i]!.slice(0, 200)}\n  now    ${B[i]!.slice(0, 200)}`;
  }
  return null;
}

/** The old scene with a reel's old choreography, and the library with its shot list: two renderers. */
async function pair(id: string, svgId: string) {
  const copyAll = JSON.parse(read(`reels/${id}/copy.json`));
  const w = window as unknown as Record<string, unknown>;
  let clock: { t: number } | null = null, onUpdate: (() => void) | null = null;
  const tl = {
    fromTo: () => tl,
    to: (target: unknown, vars: { onUpdate?: () => void }) => {
      if (vars.onUpdate) (clock = target as { t: number }), (onUpdate = vars.onUpdate);
      return tl;
    },
  };
  const gsap = { parseEase: ease, timeline: () => tl };
  w.SB = { lang: () => LANG, copy: () => copyAll[LANG] };
  w.__timelines = {};
  new Function("window", fixture("zones.js"))(window);
  new Function("window", "document", "gsap", fixture("pitch-map.js"))(window, document, gsap);
  const svgBefore = newSvg(svgId);
  const script = /<script>([\s\S]*)<\/script>/.exec(fixture(`${id}.stage.html`))![1]!;
  new Function("window", "document", "gsap", "PitchMap", script)(window, document, gsap, w.PitchMap);
  await new Promise((r) => setTimeout(r, 0));
  expect(onUpdate).toBeTypeOf("function");
  const parsed = parseCinematic(JSON.parse(read(`reels/${id}/cinematic.json`)));
  if (!parsed.ok) throw new Error(JSON.stringify(parsed.issues));
  const svgNow = newSvg(`cine-${id}`);
  const map = buildStage(svgNow, compile(parsed.value, { copy: copyAll[LANG] }), copyAll[LANG], { lang: LANG });
  return {
    before: (t: number) => ((clock!.t = t), onUpdate!(), drawn(svgBefore)),
    now: (t: number) => (map.render(t), drawn(svgNow)),
  };
}

beforeAll(() => {
  // jsdom has no text layout: the same fake width for both scenes
  (window.SVGElement.prototype as unknown as { getComputedTextLength: () => number }).getComputedTextLength = function (this: SVGElement) {
    return (this.textContent ?? "").length * 20;
  };
  Object.defineProperty(document, "fonts", { value: { load: () => Promise.resolve([]) }, configurable: true });
});

// [moment, approved reel time, shot-list reel time]: inside each key moment, away from its first
// 0.7 s where the beat that came before it in the approved reel (not rebuilt) still fades out.
const REELS: [string, string, [string, number, number][]][] = [
  ["pitch-map-01-trailer", "pm01-svg", [
    ["hook", 0.5, 0.5], ["hook", 1.7, 1.7], ["hook", 3.0, 3.0], ["hook", 3.35, 3.35],
    ["thirds", 4.0, 4.0], ["thirds", 6.0, 6.0], ["thirds", 7.4, 7.4], ["thirds", 8.5, 8.5],
    ["half-space", 13.5, 9.4], ["half-space", 14.8, 10.7], ["half-space", 16.2, 12.1], ["half-space", 16.9, 12.8],
    ["stop", 30.4, 13.7], ["stop", 32.2, 15.5], ["stop", 34.5, 17.8], ["stop", 34.75, 18.05],
  ]],
  ["pitch-map-02-thirds", "pm02-svg", [
    // build-up: (a) the wrong way, slow motion, the catch-up, the ring, the freeze, the rewind; (b) the right way
    ...[9.9, 10.3, 10.8, 11.6, 12.2, 12.4, 12.7, 13.2, 13.6, 13.95, 14.3, 14.6, 15.2, 16.5, 18.3, 18.9].map((t): [string, number, number] => ["build-up", t, +(t - 9.2).toFixed(3)]),
    // finishing: the 1v1, slow motion, the low shot, the keeper's dive, into the net
    ...[26.7, 27.5, 28.6, 29.5, 29.9, 30.6, 31.4, 31.8, 32.2, 32.9].map((t): [string, number, number] => ["finishing", t, +(t - 16.2).toFixed(3)]),
    // the rule: the thirds lit, the words, the top-down hold, the ask, the end card coming up
    ...[33.3, 33.9, 34.7, 36.0, 38.9, 39.5, 40.6, 41.1, 41.5].map((t): [string, number, number] => ["rule", t, +(t - 16.2).toFixed(3)]),
  ]],
];

for (const [id, svgId, moments] of REELS)
  describe(`the library draws ${id}'s approved scene`, () => {
    let r: Awaited<ReturnType<typeof pair>>;
    beforeAll(async () => {
      r = await pair(id, svgId);
    });
    it.each(moments)("%s at %s s (now %s s)", (_m, tBefore, tNow) => {
      const a = r.before(tBefore), b = r.now(tNow);
      expect(a.length).toBeGreaterThan(20);
      expect(sameDrawing(a, b)).toBeNull();
    });
  });
