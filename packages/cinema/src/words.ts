/**
 * The beat titles and the end card as numbers (docs/pm/specs/reel-energy.md 1 and 2): every line's
 * box on the 1080 x 1920 frame, wrapped then shrunk until it fits, each text on a plate (the navy
 * TEXT_PLATE, the cyan bar or the cyan chip). compositions/cinema/titles.html and endcard.html draw
 * these boxes (the browser measures with the real fonts); check.ts measures the same boxes, so a
 * line that can't fit fails the check instead of running off the frame.
 */
import { TEXT_PLATE, cornerLayout, largestFit, wrapLines, type BrandBox, type BrandFace, type BrandLine, type FaceMeasure } from "./brand";
import { COUNTER, type CounterOp } from "./compile";
import { PLATE, stack } from "./fit";
import { caps, counterText } from "./lang";
import { PLAYER_H } from "./maths";

/** The spotlight's tag over the player's head: cyan, navy ink, this font px, this far above the grass (m). */
export const SPOT_TAG = { colour: "#45D6FF", ink: "#1B1446", size: 34, lift: PLAYER_H + 1.1 } as const;

/** A drawn line and what it sits on: a navy plate, the cyan bar, the cyan chip, or the call-to-action pill. */
export interface WordLine extends BrandLine { on: "plate" | "bar" | "chip" | "pill" | "none"; face: BrandFace }

/** The title card: left-aligned at x (the box's left edge, plate or bar included), every box at most `width` wide. */
export const TITLE = {
  x: 108,
  top: 280,
  /** the hook's card, under the logo and slogan */
  topHook: 410,
  /** the widest box (x 108-948: inside the safe band x 60-960) */
  width: 840,
  /** the bar's and the plate's room left and right of the text */
  pad: { l: 12, r: 22 },
  card: { max: 112, maxKa: 104, min: 44, lh: 1.04, lhKa: 1.18 },
  zone: { max: 132, maxKa: 120, min: 52 },
  label: { max: 30, maxKa: 28, min: 20, pad: 32, h: 14, spacing: 0.08, spacingKa: 0.02 },
  sub: { max: 32, maxKa: 30, min: 22, lh: 1.3 },
  gap: { label: 18, sub: 16 },
} as const;

/** The end card: centred on x 510, from y 262 down. */
export const END = {
  cx: 510,
  top: 262,
  width: 840,
  line: { max: 100, maxKa: 92, min: 44, lh: 1.06, lhKa: 1.18, barPad: 36 },
  label: { px: 28, min: 20, pad: 32, h: 16, spacing: 0.08, spacingKa: 0.02 },
  sub: { max: 30, min: 22, lh: 1.3 },
  slogan: { max: 44, maxKa: 40, min: 28, lh: 1.25, lhKa: 1.34 },
  cta: { max: 32, maxKa: 28, min: 20, pad: 60, h: 38 },
  ctaSub: { max: 28, min: 20, lh: 1.3 },
  mark: 190,
  word: 100,
  gap: { label: 12, l1l2: 0, sub: 20, mark: 50, word: 20, slogan: 30, cta: 30, ctaSub: 14 },
} as const;

export interface WordsLayout {
  lines: WordLine[];
  box: BrandBox;
  fits: boolean;
  problems: string[];
}

/**
 * Two lines of one size (l1 on a plate, l2 on the bar): the fewest lines first, both on one line down
 * to 80 % of the largest size, then wrapped on two each, then three; null when even `lo` can't hold them.
 */
function fitPair(a: string, b: string, hi: number, lo: number, maxA: number, maxB: number, w: (s: string, px: number) => number) {
  for (const [na, nb, floor] of [[1, 1, Math.round(hi * 0.8)], [1, 2, lo], [2, 1, lo], [2, 2, lo], [3, 3, lo]] as const)
    for (let px = hi; px >= floor; px--) {
      const A = a ? wrapLines(a, px, maxA, w, na) : [], B = b ? wrapLines(b, px, maxB, w, nb) : [];
      if (A && B) return { size: px, A, B };
    }
  return null;
}
/** a chip (letter-spaced, in a pill) shrunk until it fits `max` */
function chipFit(text: string, hi: number, lo: number, max: number, spacing: number, pad: number, lang: string, measure: FaceMeasure) {
  const w = (px: number) => measure("chip", text, px, lang) + px * spacing * [...text].length + pad;
  let px = hi;
  while (px > lo && w(px) > max) px--;
  return { size: px, w: w(px), fits: w(px) <= max };
}

export interface TitleTexts { label?: string; l1?: string; l2?: string; sub?: string }

/** A beat title in one language: style card (label chip, l1 on plates, l2 on the bar, sub on plates) or zone (label on the bar). */
export function titleLayout(c: TitleTexts, style: "card" | "zone", lang: string, measure: FaceMeasure, o: { hook?: boolean } = {}): WordsLayout {
  const ka = lang === "ka", T = TITLE, problems: string[] = [];
  const disp = (s: string, px: number) => measure("display", s, px, lang);
  const body = (s: string, px: number) => measure("body", s, px, lang);
  const room = T.width - T.pad.l - T.pad.r;
  const out: WordLine[] = [];
  let y: number = o.hook ? T.topHook : T.top;
  const left = (text: string, size: number, w: number, h: number, on: WordLine["on"], face: BrandFace = on === "chip" ? "chip" : "display"): WordLine => ({ text, size, on, face, box: { x: T.x, y, w, h } });
  if (style === "zone") {
    const word = caps(c.label ?? "", lang);
    const Z = T.zone, hi = ka ? Z.maxKa : Z.max;
    const f = largestFit([word], hi, Z.min, room, disp);
    if (!f.fits) problems.push(`the title "${word}" doesn't fit ${T.width} px at ${Z.min} px`);
    const lh = f.size * (ka ? T.card.lhKa : T.card.lh);
    for (const l of f.lines[0]!) (out.push(left(l, f.size, disp(l, f.size) + T.pad.l + T.pad.r, lh, "bar")), (y += lh));
  } else {
    const label = caps(c.label ?? "", lang);
    if (label) {
      const L = T.label, ch = chipFit(label, ka ? L.maxKa : L.max, L.min, T.width, ka ? L.spacingKa : L.spacing, L.pad, lang, measure);
      if (!ch.fits) problems.push(`the title's label "${label}" doesn't fit ${T.width} px at ${L.min} px`);
      out.push(left(label, ch.size, ch.w, ch.size + L.h, "chip"));
      y += ch.size + L.h + T.gap.label;
    }
    const C = T.card, l1 = caps(c.l1 ?? "", lang), l2 = caps(c.l2 ?? "", lang);
    const f = fitPair(l1, l2, ka ? C.maxKa : C.max, C.min, room, room, disp);
    if (!f) problems.push(`the title "${[l1, l2].filter(Boolean).join(" / ")}" doesn't fit ${T.width} px at ${C.min} px`);
    const size = f?.size ?? C.min, lh = size * (ka ? C.lhKa : C.lh);
    for (const l of f?.A ?? stack(l1) ?? [l1]) if (l) (out.push(left(l, size, disp(l, size) + T.pad.l + T.pad.r, lh, "plate")), (y += lh));
    for (const l of f?.B ?? stack(l2) ?? [l2]) if (l) (out.push(left(l, size, disp(l, size) + T.pad.l + T.pad.r, lh, "bar")), (y += lh));
    if (c.sub) {
      y += T.gap.sub;
      const S = T.sub, s = largestFit([c.sub], ka ? S.maxKa : S.max, S.min, T.width - 2 * TEXT_PLATE.padX, body);
      if (!s.fits) problems.push(`the title's sub "${c.sub}" doesn't fit two lines of ${T.width} px at ${S.min} px`);
      const slh = s.size * S.lh;
      for (const l of s.lines[0]!) (out.push(left(l, s.size, body(l, s.size) + 2 * TEXT_PLATE.padX, slh, "plate", "body")), (y += slh));
    }
  }
  return { lines: out, box: boundsOf(out), fits: !problems.length, problems };
}

export interface EndTexts { label?: string; l1?: string; l2?: string; sub?: string; slogan?: string; cta?: string }
export interface EndLayout extends WordsLayout {
  /** the SteadyBall mark and the word under it */
  mark: BrandBox;
  word: BrandBox;
}

/** The end card in one language: label chip, l1 (plate), l2 (bar), sub (plate), the mark, the word, slogan (plate), the call to action (pill, then the line under it). */
export function endLayout(t: EndTexts, lang: string, measure: FaceMeasure): EndLayout {
  const ka = lang === "ka", E = END, W = E.width, problems: string[] = [];
  const disp = (s: string, px: number) => measure("display", s, px, lang);
  const body = (s: string, px: number) => measure("body", s, px, lang);
  const out: WordLine[] = [];
  let y: number = E.top;
  const centred = (text: string, size: number, w: number, h: number, on: WordLine["on"], face: BrandFace = on === "chip" ? "chip" : "display"): WordLine => ({ text, size, on, face, box: { x: E.cx - w / 2, y, w, h } });
  const label = caps(t.label ?? "", lang);
  if (label) {
    const ch = chipFit(label, E.label.px, E.label.min, W, ka ? E.label.spacingKa : E.label.spacing, E.label.pad, lang, measure);
    if (!ch.fits) problems.push(`the end card's label doesn't fit ${W} px`);
    out.push(centred(label, ch.size, ch.w, ch.size + E.label.h, "chip"));
    y += ch.size + E.label.h + E.gap.label;
  }
  const P = 2 * TEXT_PLATE.padX, Lc = E.line, l1 = caps(t.l1 ?? "", lang), l2 = caps(t.l2 ?? "", lang);
  const f = fitPair(l1, l2, ka ? Lc.maxKa : Lc.max, Lc.min, W - P, W - Lc.barPad, disp);
  if (!f) problems.push(`the end card's title "${[l1, l2].filter(Boolean).join(" / ")}" doesn't fit ${W} px at ${Lc.min} px`);
  const size = f?.size ?? Lc.min, lh = size * (ka ? Lc.lhKa : Lc.lh);
  for (const l of f?.A ?? [l1]) if (l) (out.push(centred(l, size, disp(l, size) + P, lh, "plate")), (y += lh));
  y += E.gap.l1l2;
  for (const l of f?.B ?? [l2]) if (l) (out.push(centred(l, size, disp(l, size) + Lc.barPad, lh, "bar")), (y += lh));
  const sub = caps(t.sub ?? "", lang);
  if (sub) {
    y += E.gap.sub;
    const s = largestFit([sub], E.sub.max, E.sub.min, W - P, body);
    if (!s.fits) problems.push(`the end card's sub doesn't fit two lines of ${W} px`);
    for (const l of s.lines[0]!) (out.push(centred(l, s.size, body(l, s.size) + P, s.size * E.sub.lh, "plate", "body")), (y += s.size * E.sub.lh));
  }
  y += E.gap.mark;
  const mark = { x: E.cx - E.mark / 2, y, w: E.mark, h: E.mark };
  y += E.mark + E.gap.word;
  const ww = measure("word", "SteadyBall", E.word, "en");
  const word = { x: E.cx - ww / 2, y, w: ww, h: E.word };
  y += E.word;
  if (t.slogan) {
    y += E.gap.slogan;
    const G = E.slogan, s = largestFit([t.slogan], ka ? G.maxKa : G.max, G.min, W - P, body);
    if (!s.fits) problems.push(`the slogan doesn't fit two lines of ${W} px`);
    const slh = s.size * (ka ? G.lhKa : G.lh);
    for (const l of s.lines[0]!) (out.push(centred(l, s.size, body(l, s.size) + P, slh, "plate", "body")), (y += slh));
  }
  // "Join … · link in bio": the action in the pill, the part after the dot under it
  const [cta = "", ctaSub = ""] = (t.cta ?? "").split(" · ");
  if (cta) {
    y += E.gap.cta;
    const C = E.cta, s = largestFit([cta], ka ? C.maxKa : C.max, C.min, W - C.pad, body, 1);
    if (!s.fits) problems.push(`the call to action doesn't fit one line of ${W} px at ${C.min} px`);
    out.push(centred(cta, s.size, body(cta, s.size) + C.pad, s.size + C.h, "pill", "body"));
    y += s.size + C.h;
  }
  if (ctaSub) {
    y += E.gap.ctaSub;
    const s = largestFit([ctaSub], E.ctaSub.max, E.ctaSub.min, W - P, body);
    if (!s.fits) problems.push(`the line under the call to action doesn't fit ${W} px`);
    for (const l of s.lines[0]!) (out.push(centred(l, s.size, body(l, s.size) + P, s.size * E.ctaSub.lh, "plate", "body")), (y += s.size * E.ctaSub.lh));
  }
  return { lines: out, mark, word, box: boundsOf([...out.map((l) => l.box), mark, word]), fits: !problems.length, problems };
}

function boundsOf(items: (WordLine | BrandBox)[]): BrandBox {
  const bs = items.map((i) => ("box" in i ? i.box : i));
  if (!bs.length) return { x: 0, y: 0, w: 0, h: 0 };
  const x0 = Math.min(...bs.map((b) => b.x)), y0 = Math.min(...bs.map((b) => b.y));
  return { x: x0, y: y0, w: Math.max(...bs.map((b) => b.x + b.w)) - x0, h: Math.max(...bs.map((b) => b.y + b.h)) - y0 };
}

/** The counter's plate in one language: centred on x 510 in its slot, as wide as its largest numbers
 *  (the plate font, the chip face), so it never jitters while it counts. */
export function counterBox(c: CounterOp, lang: string, measure: FaceMeasure): BrandBox & { size: number } {
  const size = COUNTER.size;
  const widest = counterText(c.most.metres, c.most.seconds, lang).replace(/\d/g, "8");
  const w = measure("chip", widest, size, lang) + size * 0.9 + 2 * PLATE.skew;
  return { x: 510 - w / 2, y: COUNTER.cy[c.place] - COUNTER.h / 2, w, h: COUNTER.h, size };
}

/** The chip mark (docs/pm/specs/live-open.md 3): a pill in the reel's accent, left-aligned under the
 *  corner logo; its words in caps, in the chip face, shrunk (never wrapped) until it fits `maxW`. */
export const MARK_CHIP = { size: 34, sizeKa: 32, min: 22, padX: 24, h: 1.5, gap: 14, maxW: 560, pop: 0.6 } as const;
/** The chip's pill in one language: its box (the pill), font px, the caps text, and whether it fits. */
export function chipBox(text: string, lang: string, measure: FaceMeasure): BrandBox & { size: number; text: string; fits: boolean } {
  const C = MARK_CHIP, words = caps(text, lang), corner = cornerLayout(measure).box;
  const w = (px: number) => measure("chip", words, px, lang) + 2 * C.padX;
  let px: number = lang === "ka" ? C.sizeKa : C.size;
  while (px > C.min && w(px) > C.maxW) px--;
  return { x: corner.x, y: corner.y + corner.h + C.gap, w: w(px), h: px * C.h, size: px, text: words, fits: w(px) <= C.maxW };
}

/** The doubt mark: a "?" bubble (radius r px, its tail `tail` px) `above` px over the player's head, screen px at any zoom. */
export const DOUBT = { r: 40, size: 60, tail: 14, above: 8, pop: 0.35, wobble: 0.45, tilt: 14 } as const;
/** The bubble's box (circle and tail) over a head at screen point [x, y]. */
export function doubtBox(head: readonly [number, number]): BrandBox {
  const D = DOUBT, h = 2 * D.r + D.tail;
  return { x: head[0] - D.r, y: head[1] - D.above - h, w: 2 * D.r, h };
}
