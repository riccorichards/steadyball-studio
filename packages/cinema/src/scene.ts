/**
 * The Pitch Map scene, moved from cinematic/pitch-map/assets/pitch-map.js into TypeScript: the same
 * maths, the same colours, the same SVG. Everything drawn is a pure function of the time t
 * (scene.render(t)), so the Studio can preview it and HyperFrames can render it.
 *
 *   const map = createScene(svg, { lang: "en" });
 *   map.camera([[t, [mx, my], yaw, elev, dist, hold?], ...]);
 *   map.zone("zone14").light(10.2).halo(10.6).label("?", 10.8).dim(16);
 *   map.render(t);
 *
 * Positions are the page's metres (page.ts): mx across from the left touchline, my along from OUR
 * goal line; our team attacks up, so their goal is at the top of the screen.
 */
import { PLATE, fitPlate, plateBox } from "./fit";
import { caps as capsFor } from "./lang";
import { PAGE, ZONES, type Pt } from "./page";
import {
  LENS,
  NEAR,
  PLAYER_H,
  V,
  camera as cameraAt,
  ease as builtinEase,
  frame as frameRect,
  lerp,
  scr as scrC,
  spline,
  toCam as toCamC,
  track,
  type Camera,
  type CamKey,
  type EaseResolver,
  type Pose,
  type Track,
} from "./maths";

const NS = "http://www.w3.org/2000/svg";
export const COL = {
  sky: "#1B1446", deep: "#120C33", apron: "#468F30", stripeA: "#4A9B33", stripeB: "#58AC3D",
  away: "#BE123C", awayEdge: "#FDA4AF", home: "#0284C7", homeEdge: "#7DD3FC", keeper: "#7C3AED", keeperEdge: "#C4B5FD", dark: "#0F172A", head: "#F2C9A0",
};
const fx = (n: number) => n.toFixed(1);
type V3 = [number, number, number];
type At<T> = T | ((t: number) => T);
const fnOf = <T>(v: At<T>): ((t: number) => T) => (typeof v === "function" ? (v as (t: number) => T) : () => v);

export interface SceneOptions {
  lang?: string;
  /** the id of an SVG mask over the world (the trailer fades the far pitch into the sky) */
  mask?: string;
  /** an ease by name; the render passes gsap.parseEase, the default is the same formulas */
  ease?: EaseResolver;
  cx?: number;
  cy?: number;
  f?: number;
}

export interface Item {
  kind: string;
  render(): void;
  z?: number;
  g?: SVGGElement;
}
export interface Paint extends Item { show(t: number, d?: number, to?: number): Paint; hide(t: number, d?: number): Paint }
export interface Line extends Item { draw(t: number, d?: number, ease?: string): Line; fade(t: number, to: number, d?: number): Line; hide(t: number, d?: number): Line }
export interface Tag extends Item { show(t: number, d?: number): Tag; hide(t: number, d?: number): Tag; screen?: Pt; w: number; h: number }
export interface Actor extends Item { show(t: number, d?: number): Actor; hide(t: number, d?: number): Actor; at?: V3 }
export interface Arc extends Item { draw(t: number, d?: number): Arc; hide(t: number, d?: number): Arc }
export interface LightOptions { grow?: number; drawEdge?: number; fill?: number; edge?: number; halo?: number }
export interface LabelOptions {
  at?: Pt; size?: number; raw?: boolean; scale?: number; ink?: string;
  /** the anchor's height above the grass, metres (a tag over a player's head) */
  lift?: number;
  /** keep the plate inside this strip across the pitch [mx from, mx to] at every camera: it shrinks (and stacks) to fit (fit.ts) */
  lane?: readonly [number, number];
}
export interface Zone extends Item {
  id: string;
  colour: string;
  light(t: number, d?: number, o?: LightOptions): Zone;
  dim(t: number, level?: number, d?: number): Zone;
  off(t: number, d?: number): Zone;
  halo(t: number, v?: number, d?: number): Zone;
  breathe(t0: number, t1: number, depth?: number): Zone;
  label(text: string, t: number, o?: LabelOptions): Zone;
  unlabel(t: number, d?: number): Zone;
  centre(): Pt;
}
export interface PlayerOptions { kit?: "home" | "away" | "keeper"; shirt?: string; edge?: string }
export interface LineOptions { color?: string; width?: number; dash?: string; peak?: number }

export type Scene = ReturnType<typeof createScene>;

export function createScene(svg: SVGSVGElement, opts: SceneOptions = {}) {
  const lang = opts.lang ?? "en";
  const E = opts.ease ?? builtinEase;
  const Track = (v: number): Track => track(v, E);
  const KA = lang === "ka";
  const caps = (s: string) => capsFor(s, lang);
  const FONT = KA ? '"Noto Sans Georgian", sans-serif' : '"Exo 2", sans-serif', STYLE = KA ? "normal" : "italic";
  const lens = { cx: opts.cx ?? LENS.cx, cy: opts.cy ?? LENS.cy, f: opts.f ?? LENS.f };
  const F = lens.f;
  const doc = svg.ownerDocument;

  // ---------- layers ----------
  function el<K extends keyof SVGElementTagNameMap>(tag: K, attrs: Record<string, string | number>, parent?: Element): SVGElementTagNameMap[K] {
    const e = doc.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, String(attrs[k]));
    if (parent) parent.appendChild(e);
    return e;
  }
  const defs = el("defs", {}, svg);
  const blurId = svg.id + "-glow";
  const filt = el("filter", { id: blurId, x: "-50%", y: "-50%", width: "200%", height: "200%" }, defs);
  el("feGaussianBlur", { stdDeviation: 9 }, filt);
  const world = el("g", {}, svg);
  if (opts.mask) world.setAttribute("mask", `url(#${opts.mask})`);
  const L = {} as Record<"apron" | "stripes" | "fills" | "chalk" | "net" | "glows" | "edges" | "lines" | "paint" | "ground" | "actors" | "tags", SVGGElement>;
  (["apron", "stripes", "fills", "chalk", "net", "glows", "edges", "lines", "paint", "ground", "actors"] as const).forEach((k) => (L[k] = el("g", {}, world)));
  L.tags = el("g", {}, svg);
  L.glows.setAttribute("filter", `url(#${blurId})`);

  // ---------- camera: [target mx, target my, yaw deg, elevation deg, distance m] ----------
  let camF: (t: number) => Pose = () => [34, 52.5, 0, 60, 130];
  let cam: Camera = cameraAt(camF(0), lens);
  const toCam = (pv: readonly number[]) => toCamC(cam, pv);
  const scr = (c: readonly number[]) => scrC(cam, c);
  const projV = (pv: readonly number[]) => scr(toCam(pv));
  /** page metres -> screen pixels at the current camera */
  const project = (p: readonly number[]) => projV(V(p));

  function polyD(ptsV: readonly V3[]): string {
    const cs = ptsV.map(toCam), out: V3[] = [];
    for (let i = 0; i < cs.length; i++) {
      const a = cs[i]!, b = cs[(i + 1) % cs.length]!, ain = a[2] > NEAR, bin = b[2] > NEAR;
      if (ain) out.push(a);
      if (ain !== bin) { const k = (NEAR - a[2]) / (b[2] - a[2]); out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, NEAR]); }
    }
    if (out.length < 3) return "";
    return "M" + out.map((c) => { const s = scr(c); return fx(s[0]) + " " + fx(s[1]); }).join("L") + "Z";
  }
  function segD(p: readonly number[], q: readonly number[]): string {
    let a = toCam(p), b = toCam(q);
    if (a[2] < NEAR && b[2] < NEAR) return "";
    if (a[2] < NEAR) { const k = (NEAR - a[2]) / (b[2] - a[2]); a = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, NEAR]; }
    if (b[2] < NEAR) { const k = (NEAR - b[2]) / (a[2] - b[2]); b = [b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * k, NEAR]; }
    const sa = scr(a), sb = scr(b);
    return `M${fx(sa[0])} ${fx(sa[1])}L${fx(sb[0])} ${fx(sb[1])}`;
  }
  const polyLineD = (pts: readonly V3[]) => pts.slice(1).map((q, i) => segD(pts[i]!, q)).join("");
  const circleV = (c: readonly number[], rad: number, n = 48, a0 = 0, a1 = Math.PI * 2): V3[] =>
    Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [c[0]! + rad * Math.cos(a), c[1]! + rad * Math.sin(a), 0] as V3; });
  const rectV = (x0: number, y0: number, x1: number, y1: number): V3[] => [[x0, y0, 0], [x1, y0, 0], [x1, y1, 0], [x0, y1, 0]];
  /** a page rectangle [mx0, mx1, my0, my1] as a closed view polygon, cut at "upto" (0-1, from our end) */
  const rectPage = (R: readonly number[], upto = 1): V3[] => {
    const my1 = R[2]! + (R[3]! - R[2]!) * upto;
    return ([[R[0]!, R[2]!], [R[1]!, R[2]!], [R[1]!, my1], [R[0]!, my1]] as Pt[]).map(V);
  };

  // ---------- the pitch (markings by the Laws, view metres: their goal at y = 0) ----------
  const stripes = Array.from({ length: 14 }, (_, i) => el("path", { fill: i % 2 ? COL.stripeB : COL.stripeA }, L.stripes));
  const apron = el("path", { fill: COL.apron }, L.apron);
  const chalk = el("path", { fill: "none", stroke: "#FFFFFF", "stroke-opacity": 0.72, "stroke-width": 3, "stroke-linejoin": "round", "stroke-linecap": "round" }, L.chalk);
  const netParts = Array.from({ length: 4 }, () => el("path", { fill: "rgba(255,255,255,0.16)", stroke: "rgba(255,255,255,0.45)", "stroke-width": 1.5 }, L.net));
  const goalFrame = el("path", { fill: "none", stroke: "#FFFFFF", "stroke-width": 5, "stroke-linecap": "round" }, L.net);
  const GL = 30.34, GR = 37.66, GH = 2.44, GD = -2;
  const chalkShapes: V3[][] = [
    [[0, 0, 0], [68, 0, 0], [68, 105, 0], [0, 105, 0], [0, 0, 0]],
    [[13.84, 0, 0], [13.84, 16.5, 0], [54.16, 16.5, 0], [54.16, 0, 0]],
    [[24.84, 0, 0], [24.84, 5.5, 0], [43.16, 5.5, 0], [43.16, 0, 0]],
    [[13.84, 105, 0], [13.84, 88.5, 0], [54.16, 88.5, 0], [54.16, 105, 0]],
    [[24.84, 105, 0], [24.84, 99.5, 0], [43.16, 99.5, 0], [43.16, 105, 0]],
    [[0, 52.5, 0], [68, 52.5, 0]],
    circleV([34, 11], 9.15, 24, 0.9273, Math.PI - 0.9273),
    circleV([34, 94], 9.15, 24, Math.PI + 0.9273, 2 * Math.PI - 0.9273),
    circleV([34, 52.5], 9.15, 48),
    circleV([34, 11], 0.25, 8),
    circleV([34, 94], 0.25, 8),
    circleV([34, 52.5], 0.3, 8),
  ];
  function drawPitch() {
    apron.setAttribute("d", polyD([[-7, -7, 0], [75, -7, 0], [75, 112, 0], [-7, 112, 0]]));
    stripes.forEach((s, i) => s.setAttribute("d", polyD(rectV(0, i * 7.5, 68, (i + 1) * 7.5))));
    chalk.setAttribute("d", chalkShapes.map(polyLineD).join(""));
    const nets: V3[][] = [
      [[GL, GD, 0], [GR, GD, 0], [GR, GD, GH], [GL, GD, GH]],
      [[GL, 0, GH], [GR, 0, GH], [GR, GD, GH], [GL, GD, GH]],
      [[GL, 0, 0], [GL, GD, 0], [GL, GD, GH], [GL, 0, GH]],
      [[GR, 0, 0], [GR, GD, 0], [GR, GD, GH], [GR, 0, GH]],
    ];
    netParts.forEach((p, i) => p.setAttribute("d", polyD(nets[i]!)));
    goalFrame.setAttribute("d", polyLineD([[GL, 0, 0], [GL, 0, GH], [GR, 0, GH], [GR, 0, 0]]));
  }

  // ---------- items ----------
  const items: Item[] = [];
  const add = <I extends Item>(it: I): I => (items.push(it), it);
  let T = 0;

  /** A word painted flat on the grass: h metres tall, never wider than maxW metres. */
  function makePaint(text: string, at: Pt, o: { color?: string; raw?: boolean; h?: number; maxW?: number; peak?: number } = {}): Paint {
    const g = el("g", { opacity: 0 }, L.paint);
    const tx = el("text", {
      x: 0, y: 0, "text-anchor": "middle", "dominant-baseline": "central", "font-size": 100,
      "font-weight": 800, "font-style": STYLE, "font-family": FONT,
      "letter-spacing": KA ? "0" : "4", fill: o.color ?? "#FFFFFF",
    }, g);
    tx.textContent = o.raw ? text : caps(text);
    const len = Math.max(1, tx.getComputedTextLength());
    // its plate, flat on the grass under the word (the captions' navy): readable on any stripe
    const plate = el("rect", { x: fx(-len / 2 - 34), y: -66, width: fx(len + 68), height: 132, rx: 14, fill: COL.deep }, g);
    g.insertBefore(plate, tx);
    const k = Math.min((o.h ?? 3) / 72, (o.maxW ?? 40) / len);
    const pos = V(at), op = Track(0);
    const it: Paint = {
      kind: "paint", g,
      show: (t, d = 0.4, to = o.peak ?? 0.9) => (op.to(t, to, d), it),
      hide: (t, d = 0.35) => (op.to(t, 0, d, "power2.in"), it),
      render: () => {
        const o2 = op(T);
        if (o2 <= 0.001) return g.setAttribute("opacity", "0");
        const c = toCam([pos[0], pos[1], 0.02]);
        if (c[2] < NEAR + 2) return g.setAttribute("opacity", "0");
        const O = scr(c), X = projV([pos[0] + 0.5, pos[1], 0.02]), Y = projV([pos[0], pos[1] + 0.5, 0.02]);
        let jx = [(X[0] - O[0]) * 2, (X[1] - O[1]) * 2], jy = [(Y[0] - O[0]) * 2, (Y[1] - O[1]) * 2];
        if (jx[0]! < 0) jx = [-jx[0]!, -jx[1]!];
        if (jy[1]! < 0) jy = [-jy[0]!, -jy[1]!];
        g.setAttribute("transform", `matrix(${(jx[0]! * k).toFixed(4)} ${(jx[1]! * k).toFixed(4)} ${(jy[0]! * k).toFixed(4)} ${(jy[1]! * k).toFixed(4)} ${fx(O[0])} ${fx(O[1])})`);
        g.setAttribute("opacity", o2.toFixed(3));
      },
    };
    return add(it);
  }

  /** A line drawn on along the grass, from a to b (page metres). */
  function makeLine(a0: At<Pt>, b0: At<Pt>, o: LineOptions = {}): Line {
    const A = fnOf(a0), B = fnOf(b0);
    const e = el("path", { fill: "none", stroke: o.color ?? "#FFFFFF", "stroke-width": o.width ?? 4, "stroke-linecap": "round", "stroke-dasharray": o.dash ?? "none" }, L.lines);
    const p = Track(0), op = Track(0);
    const it: Line = {
      kind: "line",
      draw: (t, d = 0.7, ez = "power3.inOut") => (op.to(t, o.peak ?? 1, 0.05), p.to(t, 1, d, ez), it),
      fade: (t, to, d = 0.4) => (op.to(t, to, d), it),
      hide: (t, d = 0.35) => (op.to(t, 0, d, "power2.in"), it),
      render: () => {
        const opv = op(T), pv = p(T);
        if (opv <= 0.001 || pv <= 0.001) return e.setAttribute("d", "");
        const a = A(T), b = B(T), bb = lerp(a, b, pv);
        e.setAttribute("d", segD(V([a[0], a[1], 0.02]), V([bb[0]!, bb[1]!, 0.02])));
        e.setAttribute("opacity", opv.toFixed(3));
      },
    };
    return add(it);
  }

  /** A label plate (screen-space, always upright and readable) anchored at a page point:
   *  the zone's colour behind violet text, as the page asks. size = font px. */
  function makeTag(text: string, colour: string, at0: At<Pt>, o: LabelOptions = {}): Tag {
    const atF = fnOf(at0);
    const g = el("g", { opacity: 0 }, L.tags);
    const inner = el("g", {}, g);
    const size = o.size ?? 40;
    const plate = el("path", { fill: colour, stroke: COL.sky, "stroke-width": 3, "stroke-linejoin": "round" }, inner);
    const tx = el("text", { x: 0, y: size * 0.36, "text-anchor": "middle", "font-size": size, "font-weight": 800, "font-style": STYLE, "font-family": FONT, "letter-spacing": KA ? "0" : "1", fill: o.ink ?? PAGE.labelInk }, inner);
    const shown = o.raw ? text : caps(text);
    tx.textContent = shown;
    const w = Math.max(size * 1.25, tx.getComputedTextLength() + size * 0.9), h = size * 1.45, sk = PLATE.skew;
    const plateD = (w: number, h: number) => `M${-w / 2 + sk} ${-h / 2}L${w / 2 + sk} ${-h / 2}L${w / 2 - sk} ${h / 2}L${-w / 2 - sk} ${h / 2}Z`;
    plate.setAttribute("d", plateD(w, h));
    const s = Track(0), scale = o.scale ?? 1;
    // a plate in a strip: measured once per text at its own size (the plate scales as a whole), laid out per frame
    const widths = new Map<string, number>();
    const measure = (str: string, px: number) => {
      if (!widths.has(str)) {
        tx.textContent = str;
        widths.set(str, tx.getComputedTextLength());
        tx.textContent = shown;
        laidOut = 0; // the text was replaced: lay it out again
      }
      return (widths.get(str)! * px) / size;
    };
    let laidOut = 1;
    const layout = (lines: string[]) => {
      if (lines.length === laidOut) return;
      laidOut = lines.length;
      tx.textContent = "";
      if (lines.length === 1) {
        tx.textContent = shown;
        tx.setAttribute("y", String(size * 0.36));
      } else {
        tx.setAttribute("y", String(size * (0.36 - PLATE.lineH / 2)));
        lines.forEach((l, k) => {
          const span = el("tspan", { x: 0, ...(k ? { dy: size * PLATE.lineH } : {}) }, tx);
          span.textContent = l;
        });
      }
    };
    const it: Tag = {
      kind: "tag", w, h,
      show: (t, d = 0.4) => (s.to(t, 1, d, "back.out(2.2)"), it),
      hide: (t, d = 0.2) => (s.to(t, 0, d, "power2.in"), it),
      render: () => {
        const sv = s(T);
        if (sv <= 0.001) return g.setAttribute("opacity", "0");
        const at = atF(T), c = toCam(V([at[0], at[1], o.lift ?? 0]));
        if (c[2] < NEAR) return g.setAttribute("opacity", "0");
        const P = scr(c);
        let k = 1;
        if (o.lane) {
          const a = toCam(V([o.lane[0], at[1]])), b = toCam(V([o.lane[1], at[1]]));
          const avail = a[2] > NEAR && b[2] > NEAR ? Math.abs(scr(b)[0] - scr(a)[0]) - 2 * PLATE.gap : undefined;
          const f = fitPlate(shown, size, avail != null ? avail / scale : undefined, measure);
          layout(f.lines);
          k = f.size / size;
          const box = plateBox(f.lines, size, measure, f.pad);
          plate.setAttribute("d", plateD(box.w - 2 * sk, box.h));
        }
        g.setAttribute("opacity", Math.min(1, sv * 3).toFixed(3));
        g.setAttribute("transform", `translate(${fx(P[0])} ${fx(P[1])})`);
        inner.setAttribute("transform", `scale(${(sv * scale * k).toFixed(3)})`);
        it.screen = P;
      },
    };
    return add(it);
  }

  /** A zone: fill (0-1 of the page's 35%), edge, glow and a "?"/name label plate in its colour. */
  function makeZone(id: string, shape: (grow: number) => V3[], colour: string, o: { edgeWidth?: number; strength?: number } = {}): Zone {
    const fill = el("path", { fill: colour }, L.fills);
    const glow = el("path", { fill: "none", stroke: colour, "stroke-width": 16, "stroke-linejoin": "round" }, L.glows);
    const edge = el("path", { fill: "none", stroke: colour, "stroke-width": o.edgeWidth ?? 6, "stroke-linejoin": "round", pathLength: 100 }, L.edges);
    const fillT = Track(0), edgeT = Track(0), drawT = Track(1), growT = Track(1), glowT = Track(0), strength = o.strength ?? 1;
    let pulse: [number, number, number] | null = null;
    const tags: Tag[] = [];
    /** the zone's centre in page metres */
    const centre = (): Pt => {
      const pts = shape(1); let x = 0, y = 0; pts.forEach((p) => { x += p[0]; y += p[1]; });
      return [PAGE.pitch.w - x / pts.length, PAGE.pitch.l - y / pts.length];
    };
    const it: Zone = {
      kind: "zone", id, colour, centre,
      /** light: fill to the page's 35% and the edge on (the zone grows in from our end if grow) */
      light: (t, d = 0.35, o2 = {}) => {
        if (o2.grow) { growT.to(t - 0.001, 0, 0.001); growT.to(t, 1, o2.grow, "power2.inOut"); }
        if (o2.drawEdge) { drawT.to(t - 0.001, 0, 0.001); drawT.to(t, 1, o2.drawEdge, "power2.inOut"); }
        fillT.to(t, o2.fill ?? 1, d); edgeT.to(t, o2.edge ?? 1, d * 0.6);
        // a soft halo in the zone's colour along the edge: at 35% fill a colour turns grey-ish on
        // grass, the halo and the full-colour edge keep each zone's colour unmistakable
        const halo = o2.halo != null ? o2.halo : o2.edge === 0 ? 0 : 0.6;
        if (halo > 0) glowT.to(t, halo, d + 0.2);
        return it;
      },
      dim: (t, level = 0.3, d = 0.35) => (fillT.to(t, level, d), edgeT.to(t, level, d), glowT.to(t, 0, d), it),
      off: (t, d = 0.3) => (fillT.to(t, 0, d, "power2.in"), edgeT.to(t, 0, d, "power2.in"), glowT.to(t, 0, d), tags.forEach((tg) => tg.hide(t, d * 0.7)), it),
      /** glow: a soft halo on the edge */
      halo: (t, v = 1, d = 0.5) => (glowT.to(t, v, d), it),
      /** breathe the halo (period 1.2 s) from t0 to t1 */
      breathe: (t0, t1, depth = 0.35) => ((pulse = [t0, t1, depth]), it),
      /** label: a plate in the zone's colour with violet text (the page's label style), at its centre or o2.at */
      label: (text, t, o2 = {}) => {
        const tg = makeTag(text, colour, o2.at ?? centre(), o2);
        tags.push(tg);
        tg.show(t);
        return it;
      },
      unlabel: (t, d = 0.2) => (tags.forEach((tg) => tg.hide(t, d)), it),
      render: () => {
        const fo = fillT(T) * PAGE.fill * strength, eo = edgeT(T), go = glowT(T);
        const pts = shape(growT(T));
        const d = fo > 0.001 || eo > 0.001 || go > 0.001 ? polyD(pts) : "";
        fill.setAttribute("d", fo > 0.001 ? d : ""); fill.setAttribute("opacity", fo.toFixed(3));
        edge.setAttribute("d", eo > 0.001 ? d : ""); edge.setAttribute("opacity", eo.toFixed(3));
        const dr = drawT(T);
        edge.setAttribute("stroke-dasharray", dr >= 0.999 ? "none" : `${(dr * 100).toFixed(2)} 200`);
        let breath = 1;
        if (pulse && T >= pulse[0] && T <= pulse[1]) breath = 1 - pulse[2] * 0.5 * (1 - Math.cos(((T - pulse[0]) / 1.2) * Math.PI * 2));
        glow.setAttribute("d", go > 0.001 ? d : ""); glow.setAttribute("opacity", (go * 0.85 * breath).toFixed(3));
        if (pulse && T >= pulse[0] && T <= pulse[1]) fill.setAttribute("opacity", (fo * (0.75 + 0.25 * breath)).toFixed(3));
      },
    };
    return add(it);
  }

  /** A player, standing or moving (pos may be a function of the time). */
  function makePlayer(at0: At<Pt>, o: PlayerOptions = {}): Actor {
    const kit = o.kit === "home" ? [COL.home, COL.homeEdge] : o.kit === "keeper" ? [COL.keeper, COL.keeperEdge] : [COL.away, COL.awayEdge];
    const shirt = o.shirt ?? kit[0]!, edgeC = o.edge ?? kit[1]!;
    const posF = fnOf(at0);
    const g = el("g", { opacity: 0 }, L.actors);
    const body = el("g", {}, g);
    el("rect", { x: -11, y: -46, width: 9, height: 46, rx: 4, fill: shirt }, body);
    el("rect", { x: 2, y: -46, width: 9, height: 46, rx: 4, fill: shirt }, body);
    el("rect", { x: -11, y: -46, width: 9, height: 12, rx: 3, fill: COL.dark }, body);
    el("rect", { x: 2, y: -46, width: 9, height: 12, rx: 3, fill: COL.dark }, body);
    el("rect", { x: -15, y: -60, width: 30, height: 18, rx: 5, fill: COL.dark }, body);
    el("rect", { x: -25, y: -90, width: 9, height: 30, rx: 4.5, fill: shirt, stroke: edgeC, "stroke-width": 2 }, body);
    el("rect", { x: 16, y: -90, width: 9, height: 30, rx: 4.5, fill: shirt, stroke: edgeC, "stroke-width": 2 }, body);
    el("path", { d: "M-17 -58L-17 -84Q-17 -92 -9 -92L9 -92Q17 -92 17 -84L17 -58Z", fill: shirt, stroke: edgeC, "stroke-width": 2.5 }, body);
    el("circle", { cx: 0, cy: -104, r: 11, fill: COL.head }, body);
    const shadow = el("path", { fill: "rgba(2,6,23,0.32)" }, L.ground);
    const op = Track(0);
    const it: Actor = {
      kind: "player", g,
      show: (t, d = 0.3) => (op.to(t, 1, d), it),
      hide: (t, d = 0.3) => (op.to(t, 0, d, "power2.in"), it),
      render: () => {
        const opv = op(T);
        if (opv <= 0.001) { g.setAttribute("opacity", "0"); shadow.setAttribute("d", ""); return; }
        it.at = V(posF(T));
        const cf = toCam(it.at);
        if (cf[2] < NEAR + 0.5) { it.z = 0; return g.setAttribute("opacity", "0"); }
        const foot = scr(cf), top = projV([it.at[0], it.at[1], PLAYER_H]);
        const s = (foot[1] - top[1]) / 118;
        g.setAttribute("transform", `translate(${fx(foot[0])} ${fx(foot[1])}) scale(${s.toFixed(3)})`);
        g.setAttribute("opacity", opv.toFixed(3));
        shadow.setAttribute("d", polyD(circleV(it.at, 0.75, 16)));
        shadow.setAttribute("opacity", opv.toFixed(3));
        it.z = cf[2];
      },
    };
    return add(it);
  }

  /** The ball: pos(t) -> [mx, my], h(t) -> height in metres (0 on the grass). */
  function makeBall(posF: (t: number) => Pt, hF: (t: number) => number = () => 0): Actor {
    const shadow = el("path", { fill: "rgba(2,6,23,0.35)" }, L.ground);
    const g = el("g", { opacity: 0 }, L.actors);
    const c = el("circle", { r: 1, fill: "#FFFFFF", stroke: COL.dark, "stroke-width": 2 }, g);
    const pnt = el("circle", { r: 1, fill: COL.dark }, g);
    const op = Track(0);
    const it: Actor = {
      kind: "player", g,
      show: (t, d = 0.15) => (op.to(t, 1, d), it),
      hide: (t, d = 0.2) => (op.to(t, 0, d, "power2.in"), it),
      render: () => {
        const opv = op(T);
        if (opv <= 0.001) { g.setAttribute("opacity", "0"); shadow.setAttribute("d", ""); it.z = 0; return; }
        const p = posF(T), h = hF(T), bc = toCam(V([p[0], p[1], 0.3 + h])); // drawn 3x real size so it reads on a phone
        if (bc[2] < NEAR + 0.3) { g.setAttribute("opacity", "0"); it.z = 0; return; }
        const bs = scr(bc), br = Math.max(4, (F * 0.3) / bc[2]);
        c.setAttribute("cx", fx(bs[0])); c.setAttribute("cy", fx(bs[1])); c.setAttribute("r", br.toFixed(2));
        pnt.setAttribute("cx", fx(bs[0] + br * 0.15)); pnt.setAttribute("cy", fx(bs[1] - br * 0.1)); pnt.setAttribute("r", (br * 0.38).toFixed(2));
        g.setAttribute("opacity", opv.toFixed(3));
        shadow.setAttribute("d", polyD(circleV(V(p), 0.3, 12))); shadow.setAttribute("opacity", opv.toFixed(3));
        it.z = bc[2] - 0.6;
      },
    };
    return add(it);
  }

  /** A curved arrow on the grass around a point (a turn): radius r m, from angle a0 to a1 (degrees,
   *  0 = towards their goal, positive = to our right), drawn on by p(t). */
  function makeArc(centreF: (t: number) => Pt, r: number, a0: number, a1: number, o: { color?: string; width?: number; head?: number } = {}): Arc {
    const main = el("path", { fill: "none", stroke: o.color ?? "#FFFFFF", "stroke-width": o.width ?? 6, "stroke-linecap": "round" }, L.lines);
    const head = el("path", { fill: o.color ?? "#FFFFFF" }, L.lines);
    const p = Track(0), op = Track(0);
    const D2R = Math.PI / 180;
    const it: Arc = {
      kind: "arc",
      draw: (t, d = 0.5) => (op.to(t, 1, 0.05), p.to(t, 1, d, "power2.inOut"), it),
      hide: (t, d = 0.3) => (op.to(t, 0, d, "power2.in"), it),
      render: () => {
        const opv = op(T), pv = p(T);
        if (opv <= 0.001 || pv <= 0.01) { main.setAttribute("d", ""); head.setAttribute("d", ""); return; }
        const c = centreF(T), n = Math.max(2, Math.round(28 * pv));
        const pts = Array.from({ length: n + 1 }, (_, i) => {
          const a = (a0 + (a1 - a0) * pv * (i / n)) * D2R;
          return V([c[0] + r * Math.sin(a), c[1] + r * Math.cos(a), 0.05]);
        });
        main.setAttribute("d", polyLineD(pts)); main.setAttribute("opacity", opv.toFixed(3));
        const q1 = projV(pts[pts.length - 2]!), q2 = projV(pts[pts.length - 1]!);
        const dx = q2[0] - q1[0], dy = q2[1] - q1[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, s = o.head ?? 22;
        head.setAttribute("d", `M${fx(q2[0] + ux * s * 0.6)} ${fx(q2[1] + uy * s * 0.6)}L${fx(q2[0] - ux * s * 0.6 + uy * s * 0.6)} ${fx(q2[1] - uy * s * 0.6 - ux * s * 0.6)}L${fx(q2[0] - ux * s * 0.6 - uy * s * 0.6)} ${fx(q2[1] - uy * s * 0.6 + ux * s * 0.6)}Z`);
        head.setAttribute("opacity", opv.toFixed(3));
      },
    };
    return add(it);
  }

  /** The spotlight: a glowing ring on the grass under a (moving) player, r metres, in a colour. */
  function makeSpotlight(posF: (t: number) => Pt, r: number, o: { color?: string } = {}): Paint {
    const colour = o.color ?? "#45D6FF";
    const glow = el("path", { fill: "none", stroke: colour, "stroke-width": 18 }, L.glows);
    const disc = el("path", { fill: colour, "fill-opacity": 0.22, stroke: colour, "stroke-width": 6, "stroke-linejoin": "round" }, L.ground);
    const op = Track(0);
    const it: Paint = {
      kind: "spotlight",
      show: (t, d = 0.3, to = 1) => (op.to(t, to, d), it),
      hide: (t, d = 0.3) => (op.to(t, 0, d, "power2.in"), it),
      render: () => {
        const o2 = op(T);
        if (o2 <= 0.001) { disc.setAttribute("d", ""); glow.setAttribute("d", ""); return; }
        // a slow pulse (period 0.9 s) so the eye finds him
        const pulse = 1 + 0.08 * Math.sin((T * 2 * Math.PI) / 0.9);
        const d = polyD(circleV(V(posF(T)), r * pulse, 40));
        disc.setAttribute("d", d); disc.setAttribute("opacity", o2.toFixed(3));
        glow.setAttribute("d", d); glow.setAttribute("opacity", (o2 * 0.9).toFixed(3));
      },
    };
    return add(it);
  }

  /** A plate fixed on the screen (box: its outer size and place, px) whose words change with the time (the counter). */
  function makeCounter(textAt: (t: number) => string, box: { x: number; y: number; w: number; h: number; size: number }, o: { edge?: string } = {}): Paint {
    const g = el("g", { opacity: 0 }, L.tags);
    const sk = PLATE.skew, w = box.w - 2 * sk, h = box.h;
    el("path", { d: `M${-w / 2 + sk} ${-h / 2}L${w / 2 + sk} ${-h / 2}L${w / 2 - sk} ${h / 2}L${-w / 2 - sk} ${h / 2}Z`, fill: COL.deep, stroke: o.edge ?? "#45D6FF", "stroke-width": 4, "stroke-linejoin": "round" }, g);
    const tx = el("text", { x: 0, y: box.size * 0.36, "text-anchor": "middle", "font-size": box.size, "font-weight": 800, "font-style": STYLE, "font-family": FONT, fill: "#FFFFFF" }, g);
    g.setAttribute("transform", `translate(${fx(box.x + box.w / 2)} ${fx(box.y + box.h / 2)})`);
    const op = Track(0);
    const it: Paint = {
      kind: "counter", g,
      show: (t, d = 0.25, to = 1) => (op.to(t, to, d), it),
      hide: (t, d = 0.25) => (op.to(t, 0, d, "power2.in"), it),
      render: () => {
        const o2 = op(T);
        if (o2 <= 0.001) return g.setAttribute("opacity", "0");
        const s = textAt(T);
        if (tx.textContent !== s) tx.textContent = s;
        g.setAttribute("opacity", o2.toFixed(3));
      },
    };
    return add(it);
  }

  /** The chip mark: a pill fixed on the screen (box: its outer size and place, px) in a colour; it pops
   *  in from `pop` of its size with an overshoot, and leaves fast (or is replaced by the next chip). */
  function makeChip(text: string, box: { x: number; y: number; w: number; h: number; size: number }, colour: string, ink: string, pop = 0.6): Paint {
    const g = el("g", { opacity: 0 }, L.tags);
    const inner = el("g", {}, g);
    el("rect", { x: fx(-box.w / 2), y: fx(-box.h / 2), width: fx(box.w), height: fx(box.h), rx: fx(box.h / 2), fill: colour, stroke: COL.sky, "stroke-width": 3 }, inner);
    const tx = el("text", { x: 0, y: box.size * 0.36, "text-anchor": "middle", "font-size": box.size, "font-weight": 800, "font-style": STYLE, "font-family": FONT, fill: ink }, inner);
    tx.textContent = text;
    g.setAttribute("transform", `translate(${fx(box.x + box.w / 2)} ${fx(box.y + box.h / 2)})`);
    const s = Track(0);
    const it: Paint = {
      kind: "chip", g,
      show: (t, d = 0.35) => (s.to(t, 1, d, "back.out(2.2)"), it),
      hide: (t, d = 0.15) => (s.to(t, 0, d, "power2.in"), it),
      render: () => {
        const sv = s(T);
        if (sv <= 0.001) return g.setAttribute("opacity", "0");
        g.setAttribute("opacity", Math.min(1, sv * 3).toFixed(3));
        inner.setAttribute("transform", `scale(${(pop + (1 - pop) * sv).toFixed(3)})`);
      },
    };
    return add(it);
  }

  /** The doubt mark: a "?" bubble in a colour over a (moving) player's head, a fixed size on the screen;
   *  it pops in, then wobbles once. o.box: the bubble's box over a head's screen point (words.ts doubtBox). */
  function makeDoubt(posF: (t: number) => Pt, colour: string, ink: string, o: { r: number; size: number; tail: number; pop: number; wobble: number; tilt: number; box: (head: [number, number]) => { x: number; y: number; w: number; h: number } }): Paint {
    const g = el("g", { opacity: 0 }, L.tags);
    const inner = el("g", {}, g);
    const r = o.r, tl = o.tail;
    // the circle with a short tail down to the head (origin: the tail's tip)
    el("path", { d: `M${fx(-r * 0.34)} ${fx(-tl - r * 0.06)}A${r} ${r} 0 1 1 ${fx(r * 0.34)} ${fx(-tl - r * 0.06)}L0 0Z`, fill: colour, stroke: COL.sky, "stroke-width": 3, "stroke-linejoin": "round" }, inner);
    const tx = el("text", { x: 0, y: -tl - r + o.size * 0.36, "text-anchor": "middle", "font-size": o.size, "font-weight": 900, "font-style": STYLE, "font-family": FONT, fill: ink }, inner);
    tx.textContent = "?";
    const s = Track(0);
    let shownAt = -Infinity;
    const it: Paint = {
      kind: "doubt", g,
      show: (t, d = o.pop) => ((shownAt = t), s.to(t, 1, d, "back.out(2.6)"), it),
      hide: (t, d = 0.2) => (s.to(t, 0, d, "power2.in"), it),
      render: () => {
        const sv = s(T);
        if (sv <= 0.001) return g.setAttribute("opacity", "0");
        const at = posF(T), c = toCam(V([at[0], at[1], PLAYER_H]));
        if (c[2] < NEAR) return g.setAttribute("opacity", "0");
        const head = scr(c), b = o.box([head[0], head[1]]);
        // one wobble after the pop: a fading swing either side
        const u = (T - shownAt - o.pop) / o.wobble;
        const rot = u > 0 && u < 1 ? o.tilt * Math.sin(2 * Math.PI * u) * (1 - u) : 0;
        g.setAttribute("opacity", Math.min(1, sv * 3).toFixed(3));
        g.setAttribute("transform", `translate(${fx(b.x + b.w / 2)} ${fx(b.y + b.h)})`);
        inner.setAttribute("transform", `rotate(${rot.toFixed(2)}) scale(${sv.toFixed(3)})`);
      },
    };
    return add(it);
  }

  /** A tick on the grass (the right way): a green check mark `size` metres wide at a spot, drawn on. */
  function makeTick(at: Pt, size: number, o: { color?: string; width?: number } = {}): Arc {
    const e = el("path", { fill: "none", stroke: o.color ?? PAGE.green, "stroke-width": o.width ?? 9, "stroke-linecap": "round", "stroke-linejoin": "round" }, L.lines);
    const p = Track(0), op = Track(0);
    // the check's three corners, page metres (towards their goal is up on the screen from our end)
    const pts: Pt[] = [[at[0] - size * 0.5, at[1] + size * 0.05], [at[0] - size * 0.15, at[1] - size * 0.3], [at[0] + size * 0.5, at[1] + size * 0.45]];
    const l1 = Math.hypot(pts[1]![0] - pts[0]![0], pts[1]![1] - pts[0]![1]), l2 = Math.hypot(pts[2]![0] - pts[1]![0], pts[2]![1] - pts[1]![1]);
    const it: Arc = {
      kind: "tick",
      draw: (t, d = 0.35) => (op.to(t, 1, 0.05), p.to(t, 1, d, "power2.out"), it),
      hide: (t, d = 0.2) => (op.to(t, 0, d, "power2.in"), it),
      render: () => {
        const opv = op(T), pv = p(T);
        if (opv <= 0.001 || pv <= 0.01) return e.setAttribute("d", "");
        const k = pv * (l1 + l2);
        const mid = k <= l1 ? lerp(pts[0]!, pts[1]!, k / l1) : lerp(pts[1]!, pts[2]!, (k - l1) / l2);
        const path: Pt[] = k <= l1 ? [pts[0]!, mid as Pt] : [pts[0]!, pts[1]!, mid as Pt];
        e.setAttribute("d", polyLineD(path.map((q) => V([q[0], q[1], 0.05]))));
        e.setAttribute("opacity", opv.toFixed(3));
      },
    };
    return add(it);
  }

  /** A path on the grass (reel director drawings: a run arrow, a pass line, the offside line), page
   *  points that may move; drawn on by `progress(t)` (0-1 of its length) or by draw(); smooth: a curve
   *  through the points; glow: a soft blurred trail under it (px); head: an arrow head (px). */
  function makePath(ptsF: (t: number) => Pt[], o: LineOptions & { glow?: number; head?: number; smooth?: boolean; progress?: (t: number) => number } = {}): Line {
    const colour = o.color ?? "#FFFFFF";
    const glow = o.glow ? el("path", { fill: "none", stroke: colour, "stroke-width": o.glow, "stroke-linecap": "round", "stroke-linejoin": "round" }, L.glows) : null;
    const e = el("path", { fill: "none", stroke: colour, "stroke-width": o.width ?? 4, "stroke-linecap": "round", "stroke-linejoin": "round", "stroke-dasharray": o.dash ?? "none" }, L.lines);
    const head = o.head ? el("path", { fill: colour }, L.lines) : null;
    const p = Track(0), op = Track(0);
    const clear = () => { e.setAttribute("d", ""); glow?.setAttribute("d", ""); head?.setAttribute("d", ""); };
    const it: Line = {
      kind: "path",
      draw: (t, d = 0.7, ez = "power3.inOut") => (op.to(t, o.peak ?? 1, 0.05), p.to(t, 1, d, ez), it),
      fade: (t, to, d = 0.4) => (op.to(t, to, d), it),
      hide: (t, d = 0.35) => (op.to(t, 0, d, "power2.in"), it),
      render: () => {
        const opv = op(T), pv = o.progress ? Math.min(p(T), o.progress(T)) : p(T);
        const raw = opv > 0.001 && pv > 0.005 ? ptsF(T) : [];
        if (raw.length < 2) return clear();
        const pts = cutAt(o.smooth ? smoothPath(raw) : raw, pv);
        const vs = pts.map((q) => V([q[0], q[1], 0.03]));
        const cs = vs.map(toCam);
        // one continuous path (its dashes run on), or cut segments where it goes behind the camera
        const d = cs.every((c) => c[2] > NEAR) ? "M" + cs.map((c) => { const q = scr(c); return fx(q[0]) + " " + fx(q[1]); }).join("L") : polyLineD(vs);
        e.setAttribute("d", d); e.setAttribute("opacity", opv.toFixed(3));
        if (glow) { glow.setAttribute("d", d); glow.setAttribute("opacity", (opv * 0.55).toFixed(3)); }
        if (head) {
          const tip = cs[cs.length - 1]!, pb = pointBack(pts, 1.2), back = toCam(V([pb[0], pb[1], 0.03]));
          if (tip[2] <= NEAR || back[2] <= NEAR) return head.setAttribute("d", "");
          const q1 = scr(back), q2 = scr(tip);
          const dx = q2[0] - q1[0], dy = q2[1] - q1[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, k = o.head! * 0.6;
          head.setAttribute("d", `M${fx(q2[0] + ux * k)} ${fx(q2[1] + uy * k)}L${fx(q2[0] - ux * k + uy * k)} ${fx(q2[1] - uy * k - ux * k)}L${fx(q2[0] - ux * k - uy * k)} ${fx(q2[1] - uy * k + ux * k)}Z`);
          head.setAttribute("opacity", opv.toFixed(3));
        }
      },
    };
    return add(it);
  }

  // ---------- every zone of the page, ready to light ----------
  const zones: Record<string, Zone> = {};
  for (const z of ZONES) {
    const shape = z.rect ? (g: number) => rectPage(z.rect!, g) : () => z.poly!.map(V);
    zones[z.id] = makeZone(z.id, shape, PAGE.colour[z.colour], z.edgeWidth ? { edgeWidth: z.edgeWidth } : {});
  }
  const X = PAGE.examples;
  const players = {
    their6: makePlayer(X.their6), their8: makePlayer(X.their8),
    theirCBLeft: makePlayer(X.theirCBLeft), theirCBRight: makePlayer(X.theirCBRight), theirFBLeft: makePlayer(X.theirFBLeft),
  };

  const api = {
    PAGE, zones, players,
    zone: (id: string) => zones[id],
    player: (at: At<Pt>, o?: PlayerOptions) => makePlayer(at, o),
    paint: (text: string, at: Pt, o?: Parameters<typeof makePaint>[2]) => makePaint(text, at, o),
    /** a free label plate: map.tag(text, colour, [mx, my], {size, raw, scale}).show(t).hide(t) */
    tag: (text: string, colour: string, at: At<Pt>, o?: LabelOptions) => makeTag(text, colour, at, o),
    /** the glowing ring under a moving player: map.spotlight(t => [mx, my], r).show(t).hide(t) */
    spotlight: (pos: (t: number) => Pt, r = 1.4, o?: { color?: string }) => makeSpotlight(pos, r, o),
    /** a plate fixed on the screen whose words follow the time: map.counter(t => "75 m", box).show(t).hide(t) */
    counter: (textAt: (t: number) => string, box: { x: number; y: number; w: number; h: number; size: number }, o?: { edge?: string }) => makeCounter(textAt, box, o),
    /** the chip mark, a pill fixed on the screen: map.chip(text, box, colour, ink).show(t).hide(t) */
    chip: (text: string, box: { x: number; y: number; w: number; h: number; size: number }, colour: string, ink: string, pop?: number) => makeChip(text, box, colour, ink, pop),
    /** the "?" bubble over a moving player: map.doubt(t => [mx, my], colour, ink, o).show(t).hide(t) */
    doubt: (pos: (t: number) => Pt, colour: string, ink: string, o: Parameters<typeof makeDoubt>[3]) => makeDoubt(pos, colour, ink, o),
    line: (a: At<Pt>, b: At<Pt>, o?: LineOptions) => makeLine(a, b, o),
    /** a path on the grass through page points that may move (a run arrow, a pass line, the offside line): map.path(t => pts, o).draw(t).hide(t) */
    path: (pts: (t: number) => Pt[], o?: Parameters<typeof makePath>[1]) => makePath(pts, o),
    /** a zone of its own, its shape (page points) a function of the time (a space box): the zone's light, breathe, off */
    area: (id: string, shape: (t: number) => Pt[], colour: string) => makeZone(id, () => shape(T).map(V), colour),
    /** the ball: map.ball(t => [mx, my], t => height).show(t) */
    ball: (pos: (t: number) => Pt, h?: (t: number) => number) => makeBall(pos, h),
    /** a turn arrow on the grass around a (moving) point */
    arc: (centre: At<Pt>, r: number, a0: number, a1: number, o?: Parameters<typeof makeArc>[4]) => makeArc(fnOf(centre), r, a0, a1, o),
    /** the right way's green tick on the grass */
    tick: (at: Pt, size = 2.4, o?: Parameters<typeof makeTick>[2]) => makeTick(at, size, o),
    /** keys: [t, [mx, my], yaw, elev, dist, hold?] */
    camera(keys: [number, Pt, number, number, number, boolean?][]) {
      camF = spline(keys.map((k): CamKey => [k[0], [k[1][0], k[1][1], k[2], k[3], k[4]], !!k[5]]));
      return api;
    },
    /** the camera as any function of the time (the shot list's beats) */
    cameraFn(fn: (t: number) => Pose) {
      camF = fn;
      return api;
    },
    /** a camera key that frames a page rectangle: centre, and a distance that fits its width */
    frame(rect: readonly number[], o: Parameters<typeof frameRect>[1] = {}) {
      const p = frameRect(rect, o, lens);
      return [[p[0], p[1]] as Pt, p[2], p[3], p[4]] as const;
    },
    project,
    render(t: number) {
      T = t;
      cam = cameraAt(camF(t), lens);
      drawPitch();
      items.forEach((it) => it.render());
      items.filter((it) => it.kind === "player" && (it.z ?? 0) > 0).sort((a, b) => b.z! - a.z!).forEach((p) => L.actors.appendChild(p.g!));
    },
  };
  return api;
}

/** A curve through the points (Catmull-Rom, `n` steps a segment): a run arrow along a recorded path. */
export function smoothPath(pts: readonly Pt[], n = 8): Pt[] {
  if (pts.length < 3) return pts.map((p) => [p[0], p[1]]);
  const out: Pt[] = [[pts[0]![0], pts[0]![1]]];
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)]!, p1 = pts[i]!, p2 = pts[i + 1]!, p3 = pts[Math.min(pts.length - 1, i + 2)]!;
    for (let k = 1; k <= n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (a: number, b: number, c: number, d: number) => 0.5 * (2 * b + (-a + c) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (-a + 3 * b - 3 * c + d) * t3);
      out.push([f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])]);
    }
  }
  return out;
}
/** The first `k` (0-1) of a polyline's length. */
export function cutAt(pts: readonly Pt[], k: number): Pt[] {
  if (k >= 0.9999 || pts.length < 2) return pts.map((p) => [p[0], p[1]]);
  const len = pts.slice(1).map((q, i) => Math.hypot(q[0] - pts[i]![0], q[1] - pts[i]![1]));
  let left = Math.max(0, k) * len.reduce((a, b) => a + b, 0);
  const out: Pt[] = [[pts[0]![0], pts[0]![1]]];
  for (let i = 0; i < len.length; i++) {
    const a = pts[i]!, b = pts[i + 1]!;
    if (left >= len[i]!) { out.push([b[0], b[1]]); left -= len[i]!; continue; }
    const f = len[i]! ? left / len[i]! : 0;
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
    break;
  }
  return out;
}
/** The point `m` metres back from a polyline's end (its first point when shorter). */
function pointBack(pts: readonly Pt[], m: number): Pt {
  let left = m;
  for (let i = pts.length - 1; i > 0; i--) {
    const a = pts[i - 1]!, b = pts[i]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (l >= left && l > 0) return [b[0] + ((a[0] - b[0]) * left) / l, b[1] + ((a[1] - b[1]) * left) / l];
    left -= l;
  }
  return pts[0]!;
}
