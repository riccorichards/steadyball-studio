/**
 * The brand open card and the corner logo (docs/pm/specs/brand-open.md): where every part sits on
 * the 1080 × 1920 frame, as numbers. compositions/open.html and corner.html draw these boxes (the
 * browser measures the text with the real fonts); check.ts measures the same boxes against the
 * social safe area (x 60-960, y 210-1600) and the other texts. One layout, so the check and the
 * picture never disagree.
 */
import { stack } from "./fit";
import { caps } from "./lang";

/** The faces of the card: the topic (Exo 2 Black Italic; Georgian: Noto Sans Georgian SemiCondensed
 *  Black, upright), the lockup's word (Exo 2 Black, upright, every language), the question and slogan
 *  (Exo 2 Bold; Noto Sans Georgian Bold), the series chip (Exo 2 ExtraBold Italic; Noto Sans Georgian ExtraBold). */
export type BrandFace = "display" | "word" | "body" | "chip";
/** a text's advance width in px at a font px, in a face, in a language (no letter-spacing) */
export type FaceMeasure = (face: BrandFace, text: string, px: number, lang: string) => number;

export interface BrandBox { x: number; y: number; w: number; h: number }
/** One drawn line: its text, font px and box (the text is centred in the box). */
export interface BrandLine { text: string; size: number; box: BrandBox }

/** The open card's numbers. */
export const OPEN = {
  /** the beat's default length, and the range the check allows */
  seconds: 1.5,
  min: 1.2,
  max: 2.0,
  /** every part is fully on screen by this many seconds into the card */
  readableBy: 0.3,
  /** the group is centred on x 510 (the middle of the safe band x 60-960) and on y 900 */
  cx: 510,
  cy: 900,
  /** the widest line, px */
  width: 840,
  /** the lockup's width, share of the 1080 px frame */
  lockupShare: 0.6,
  /** topic font px: the largest that fits, from max down to min */
  topic: { max: 120, maxKa: 108, min: 56, lh: 1.04, lhKa: 1.18, barPad: 36 },
  sub: { max: 42, maxKa: 38, min: 28, lh: 1.25, lhKa: 1.34 },
  slogan: { max: 44, maxKa: 40, min: 28, lh: 1.25, lhKa: 1.34 },
  chip: { max: 30, maxKa: 28, min: 20, pad: 32, h: 14, spacing: 0.08, spacingKa: 0.02 },
  /** px between the parts: lockup / chip / topic / question / slogan */
  gap: { lockup: 64, chip: 20, topic: 30, sub: 56, l1l2: 8 },
  colour: { bg: "#1B1446", word: "#FFFFFF", bar: "#45D6FF", barInk: "#1B1446", chip: "#45D6FF", chipInk: "#1B1446", sub: "#FFFFFF", slogan: "#8FE6FF" },
} as const;

/** The plate behind every text that isn't on a bar or a chip (docs/pm/specs/reel-energy.md 1): the
 *  captions' dark navy, `padX` px each side of the text; its height is the line's box. */
export const TEXT_PLATE = { colour: "#120C33", padX: 18 } as const;

/** Each face as CSS draws it, per language: [style, weight, family]. The compositions build their
 *  canvas measure and their fonts from this, so the layout and the picture use one face. */
export const FACES: Record<BrandFace, { en: [string, number, string]; ka: [string, number, string] }> = {
  display: { en: ["italic", 900, "Exo 2"], ka: ["normal", 900, "Noto Sans Georgian SC"] },
  word: { en: ["normal", 900, "Exo 2"], ka: ["normal", 900, "Exo 2"] },
  body: { en: ["normal", 700, "Exo 2"], ka: ["normal", 700, "Noto Sans Georgian"] },
  chip: { en: ["italic", 800, "Exo 2"], ka: ["normal", 800, "Noto Sans Georgian"] },
};
/** a face's CSS font shorthand at px, in a language */
export function faceFont(face: BrandFace, px: number, lang: string): string {
  const [st, wt, fam] = FACES[face][lang === "ka" ? "ka" : "en"];
  return `${st} ${wt} ${px}px "${fam}"`;
}

/** The lockup: the mark (a square of `mark` px), a gap, the word "SteadyBall" at `size` px. */
export const LOCKUP = { word: "SteadyBall", mark: 1.15, gap: 0.22 } as const;

/** The corner logo: top-left, inside the safe area (x ≥ 60, y ≥ 210), about 22 % of the frame wide. */
export const CORNER = { x: 72, y: 224, share: 0.22, opacity: 0.85, fade: 0.3 } as const;

export interface Lockup { box: BrandBox; mark: BrandBox; word: BrandLine }

/** The lockup `width` px wide (at most), its left edge at x (or centred on cx), its top at y. */
export function lockup(width: number, at: { x?: number; cx?: number; y: number }, measure: FaceMeasure): Lockup {
  const per = LOCKUP.mark + LOCKUP.gap + measure("word", LOCKUP.word, 1, "en");
  const size = Math.floor((width / per) * 2) / 2;
  const m = size * LOCKUP.mark, ww = measure("word", LOCKUP.word, size, "en");
  const w = m + size * LOCKUP.gap + ww;
  const x = at.x ?? (at.cx ?? 0) - w / 2;
  return {
    box: { x, y: at.y, w, h: m },
    mark: { x, y: at.y, w: m, h: m },
    word: { text: LOCKUP.word, size, box: { x: x + m + size * LOCKUP.gap, y: at.y + (m - size) / 2, w: ww, h: size } },
  };
}

/** The corner logo's lockup. */
export function cornerLayout(measure: FaceMeasure): Lockup {
  return lockup(1080 * CORNER.share, { x: CORNER.x, y: CORNER.y }, measure);
}

/** At most n lines, each at most `max` px wide at `px`: one line; two split at the space nearest the
 *  middle (even lines); else a greedy wrap. Null when it doesn't fit. */
export function wrapLines(text: string, px: number, max: number, w: (s: string, px: number) => number, n = 2): string[] | null {
  if (!text) return [];
  if (w(text, px) <= max) return [text];
  if (n < 2) return null;
  const two = stack(text);
  if (two && two.every((l) => w(l, px) <= max)) return two;
  const rows: string[] = [];
  for (const word of text.split(" ")) {
    const next = rows.length ? `${rows[rows.length - 1]} ${word}` : word;
    if (rows.length && w(next, px) <= max) rows[rows.length - 1] = next;
    else rows.push(word);
  }
  return rows.length <= n && rows.every((l) => w(l, px) <= max) ? rows : null;
}
/** The largest px from `hi` down to `lo` at which every text fits in one or two lines; at `lo` anyway (fits false). */
export function largestFit(texts: string[], hi: number, lo: number, max: number, w: (s: string, px: number) => number, n = 2) {
  for (let px = hi; px >= lo; px--) {
    const ls = texts.map((t) => wrapLines(t, px, max, w, n));
    if (ls.every((l) => l)) return { size: px, lines: ls as string[][], fits: true };
  }
  return { size: lo, lines: texts.map((t) => wrapLines(t, lo, max, w, n) ?? stack(t) ?? [t]), fits: false };
}
const lines = wrapLines;
const largest = largestFit;

export interface OpenTexts {
  /** the series chip (open.label; empty = none) */
  label?: string;
  l1: string;
  l2: string;
  /** the question (open.sub) */
  sub?: string;
  /** end.slogan */
  slogan: string;
}
export interface OpenLayout {
  lockup: Lockup;
  chip?: BrandLine;
  /** the topic's lines: l1 (white), then l2 (on the cyan bar; each line's box includes its bar);
   *  the question's and slogan's boxes are their navy plates (TEXT_PLATE) */
  l1: BrandLine[];
  l2: BrandLine[];
  sub: BrandLine[];
  slogan: BrandLine[];
  /** the whole group */
  box: BrandBox;
  /** false when a text doesn't fit even at its smallest size */
  fits: boolean;
  /** what didn't fit */
  problems: string[];
}

/** The topic (l1 white, l2 on its bar) at one size: the fewest lines first, both on one line down to
 *  `floor` of the largest size, then l2 on two, both on two, then three (long Georgian). */
function fitTopic(l1: string, l2: string, hi: number, min: number, W: number, barPad: number, floor: number, disp: (s: string, px: number) => number, problems: string[]) {
  let topic: { size: number; L1: string[]; L2: string[] } | undefined;
  for (const [n1, n2, lo] of [[1, 1, Math.round(hi * floor)], [1, 2, min], [2, 2, min], [2, 3, min], [3, 3, min]] as const) {
    for (let px = hi; px >= lo && !topic; px--) {
      const a = lines(l1, px, W, disp, n1), b = lines(l2, px, W - barPad, disp, n2);
      if (a && b) topic = { size: px, L1: a, L2: b };
    }
    if (topic) break;
  }
  if (!topic) problems.push(`the topic doesn't fit ${W} px at ${min} px`);
  return { size: topic?.size ?? min, L1: topic?.L1 ?? stack(l1) ?? [l1], L2: topic?.L2 ?? stack(l2) ?? [l2] };
}
/** The series chip: one line, letter-spaced, in a pill, shrunk until it fits W. */
function fitSeriesChip(chipText: string, lang: string, W: number, measure: FaceMeasure, problems: string[]) {
  const C = OPEN.chip, ka = lang === "ka";
  const chipW = (px: number) => measure("chip", chipText, px, lang) + px * (ka ? C.spacingKa : C.spacing) * [...chipText].length + C.pad;
  let chipPx: number = ka ? C.maxKa : C.max;
  while (chipText && chipPx > C.min && chipW(chipPx) > W) chipPx--;
  if (chipText && chipW(chipPx) > W) problems.push(`the series chip doesn't fit ${W} px at ${C.min} px`);
  return { chipW, chipPx };
}

/** The open card in one language. */
export function openLayout(t: OpenTexts, lang: string, measure: FaceMeasure): OpenLayout {
  const ka = lang === "ka", W = OPEN.width, problems: string[] = [];
  const disp = (s: string, px: number) => measure("display", s, px, lang);
  const body = (s: string, px: number) => measure("body", s, px, lang);
  const T = OPEN.topic;
  const l1 = caps(t.l1, lang), l2 = caps(t.l2, lang);
  // the topic: one size for both lines; l2 on its bar needs the bar's padding
  // fewest lines first: both on one line (down to 80 % of the largest size), then l2 on two, then both
  // on two, then three (long Georgian)
  const { size, L1, L2 } = fitTopic(l1, l2, ka ? T.maxKa : T.max, T.min, W, T.barPad, 0.8, disp, problems);
  const S = OPEN.sub, G = OPEN.slogan, C = OPEN.chip;
  const P = TEXT_PLATE.padX * 2;
  const sub = t.sub ? largest([t.sub], ka ? S.maxKa : S.max, S.min, W - P, body) : null;
  if (sub && !sub.fits) problems.push(`the question doesn't fit two lines of ${W} px at ${S.min} px`);
  const slo = largest([t.slogan], ka ? G.maxKa : G.max, G.min, W - P, body);
  if (!slo.fits) problems.push(`the slogan doesn't fit two lines of ${W} px at ${G.min} px`);
  // the chip: one line, letter-spaced, in a pill
  const chipText = t.label ? caps(t.label, lang) : "";
  const { chipW, chipPx } = fitSeriesChip(chipText, lang, W, measure, problems);
  // the lockup: about 60 % of the frame, its word never bigger than the topic
  const per = LOCKUP.mark + LOCKUP.gap + measure("word", LOCKUP.word, 1, "en");
  const lockW = Math.min(1080 * OPEN.lockupShare, size * 0.9 * per);

  // heights, top to bottom
  const lh = size * (ka ? T.lhKa : T.lh);
  const subLh = sub ? sub.size * (ka ? S.lhKa : S.lh) : 0, sloLh = slo.size * (ka ? G.lhKa : G.lh);
  const lockH = lockup(lockW, { cx: OPEN.cx, y: 0 }, measure).box.h, chipH = chipText ? chipPx + C.h : 0;
  const Gp = OPEN.gap;
  const H = lockH + Gp.lockup + (chipText ? chipH + Gp.chip : 0) + L1.length * lh + Gp.l1l2 + L2.length * lh + Gp.topic +
    (sub ? sub.lines[0]!.length * subLh + Gp.sub : 0) + slo.lines[0]!.length * sloLh;
  let y = OPEN.cy - H / 2;
  const top = y;
  const out: OpenLayout = { lockup: lockup(lockW, { cx: OPEN.cx, y }, measure), l1: [], l2: [], sub: [], slogan: [], box: { x: 0, y: 0, w: 0, h: 0 }, fits: !problems.length, problems };
  y += lockH + Gp.lockup;
  const centred = (text: string, px: number, w: number, h: number): BrandLine => ({ text, size: px, box: { x: OPEN.cx - w / 2, y, w, h } });
  if (chipText) {
    out.chip = centred(chipText, chipPx, chipW(chipPx), chipH);
    y += chipH + Gp.chip;
  }
  for (const l of L1) (out.l1.push(centred(l, size, disp(l, size), lh)), (y += lh));
  y += Gp.l1l2;
  for (const l of L2) (out.l2.push(centred(l, size, disp(l, size) + T.barPad, lh)), (y += lh));
  y += Gp.topic;
  if (sub) {
    for (const l of sub.lines[0]!) (out.sub.push(centred(l, sub.size, body(l, sub.size) + P, subLh)), (y += subLh));
    y += Gp.sub;
  }
  for (const l of slo.lines[0]!) (out.slogan.push(centred(l, slo.size, body(l, slo.size) + P, sloLh)), (y += sloLh));
  const all = [out.lockup.box, ...(out.chip ? [out.chip.box] : []), ...[...out.l1, ...out.l2, ...out.sub, ...out.slogan].map((l) => l.box)];
  const x0 = Math.min(...all.map((b) => b.x)), x1 = Math.max(...all.map((b) => b.x + b.w));
  out.box = { x: x0, y: top, w: x1 - x0, h: y - top };
  return out;
}

/** Every part of the open card, named, for the check. */
export function openParts(o: OpenLayout): [string, BrandBox][] {
  return [
    ["open logo", o.lockup.box],
    ...(o.chip ? ([["open series chip", o.chip.box]] as [string, BrandBox][]) : []),
    ...o.l1.map((l, i): [string, BrandBox] => [`open topic line ${i + 1}`, l.box]),
    ...o.l2.map((l, i): [string, BrandBox] => [`open topic line ${o.l1.length + i + 1}`, l.box]),
    ...o.sub.map((l, i): [string, BrandBox] => [`open question line ${i + 1}`, l.box]),
    ...o.slogan.map((l, i): [string, BrandBox] => [`open slogan line ${i + 1}`, l.box]),
  ];
}

/** The live open's numbers (docs/pm/specs/live-open.md 1): the brand over moving play. */
export const LIVE = {
  /** the beat's default length, and the range the check allows */
  seconds: 1.5,
  min: 1.2,
  max: 2.5,
  /** every part is on screen by this many seconds into the beat */
  readableBy: 0.4,
  /** the brand group leaves up and out over the beat's last `leave` seconds */
  leave: 0.2,
  cx: 510,
  width: 840,
  /** the lockup's width, share of the 1080 px frame, and its top */
  lockupShare: 0.45,
  top: 230,
  /** the bottom group (question, slogan) ends here */
  bottom: 1560,
  topic: { max: 104, maxKa: 96, min: 52, lh: 1.04, lhKa: 1.18, barPad: 36 },
  /** px between the parts: lockup / chip / topic l1-l2 / question-slogan */
  gap: { lockup: 30, chip: 16, l1l2: 6, sub: 18 },
  /** px of soft dark gradient beyond each text group (behind the top and bottom groups only) */
  shade: 110,
  /** the topic's slam: each word from this scale, `gap` s apart (60-80 ms; closer for many words, so all is in by readableBy) */
  slam: { from: 1.25, first: 0.04, gap: 0.07, minGap: 0.035, fade: 0.06, settle: 0.2 },
} as const;

/** When each of the topic's n words slams in (seconds into the beat): `slam.gap` apart, closer when
 *  there are so many words that the last would not be fully opaque by `readableBy`. */
export function slamTimes(n: number): number[] {
  const S = LIVE.slam, room = LIVE.readableBy - S.first - S.fade;
  const gap = n > 1 ? Math.max(S.minGap, Math.min(S.gap, room / (n - 1))) : 0;
  return Array.from({ length: n }, (_, i) => +(S.first + i * gap).toFixed(4));
}

export interface LiveOpenLayout extends Omit<OpenLayout, "box"> {
  /** the top group (lockup, chip, topic) and the bottom group (question, slogan) */
  top: BrandBox;
  bottom: BrandBox;
  /** the soft dark gradients behind the groups: from the frame's top edge, and to its bottom edge */
  shades: { top: BrandBox; bottom: BrandBox };
}

/** The live open in one language: the lockup at the top, the series chip and the topic in the upper
 *  third, the question and the slogan in the lower third; the middle of the frame stays for the play. */
export function liveOpenLayout(t: OpenTexts, lang: string, measure: FaceMeasure): LiveOpenLayout {
  const ka = lang === "ka", W = LIVE.width, problems: string[] = [];
  const disp = (s: string, px: number) => measure("display", s, px, lang);
  const body = (s: string, px: number) => measure("body", s, px, lang);
  const T = LIVE.topic, S = OPEN.sub, G = OPEN.slogan, C = OPEN.chip, Gp = LIVE.gap, P = TEXT_PLATE.padX * 2;
  const { size, L1, L2 } = fitTopic(caps(t.l1, lang), caps(t.l2, lang), ka ? T.maxKa : T.max, T.min, W, T.barPad, 0.75, disp, problems);
  const sub = t.sub ? largest([t.sub], ka ? S.maxKa : S.max, S.min, W - P, body) : null;
  if (sub && !sub.fits) problems.push(`the question doesn't fit two lines of ${W} px at ${S.min} px`);
  const slo = largest([t.slogan], ka ? G.maxKa : G.max, G.min, W - P, body);
  if (!slo.fits) problems.push(`the slogan doesn't fit two lines of ${W} px at ${G.min} px`);
  const chipText = t.label ? caps(t.label, lang) : "";
  const { chipW, chipPx } = fitSeriesChip(chipText, lang, W, measure, problems);
  const centred = (text: string, px: number, w: number, y: number, h: number): BrandLine => ({ text, size: px, box: { x: LIVE.cx - w / 2, y, w, h } });

  // the top group, from LIVE.top down
  let y: number = LIVE.top;
  const lock = lockup(1080 * LIVE.lockupShare, { cx: LIVE.cx, y }, measure);
  const out: LiveOpenLayout = {
    lockup: lock, l1: [], l2: [], sub: [], slogan: [], fits: false, problems,
    top: { x: 0, y: 0, w: 0, h: 0 }, bottom: { x: 0, y: 0, w: 0, h: 0 }, shades: { top: { x: 0, y: 0, w: 0, h: 0 }, bottom: { x: 0, y: 0, w: 0, h: 0 } },
  };
  y += lock.box.h + Gp.lockup;
  if (chipText) {
    const h = chipPx + C.h;
    out.chip = centred(chipText, chipPx, chipW(chipPx), y, h);
    y += h + Gp.chip;
  }
  const lh = size * (ka ? T.lhKa : T.lh);
  for (const l of L1) (out.l1.push(centred(l, size, disp(l, size), y, lh)), (y += lh));
  y += Gp.l1l2;
  for (const l of L2) (out.l2.push(centred(l, size, disp(l, size) + T.barPad, y, lh)), (y += lh));

  // the bottom group, up from LIVE.bottom
  const subLh = sub ? sub.size * (ka ? S.lhKa : S.lh) : 0, sloLh = slo.size * (ka ? G.lhKa : G.lh);
  const subLines = sub ? sub.lines[0]! : [], sloLines = slo.lines[0]!;
  let b = LIVE.bottom - sloLines.length * sloLh - (subLines.length ? subLines.length * subLh + Gp.sub : 0);
  for (const l of subLines) (out.sub.push(centred(l, sub!.size, body(l, sub!.size) + P, b, subLh)), (b += subLh));
  if (subLines.length) b += Gp.sub;
  for (const l of sloLines) (out.slogan.push(centred(l, slo.size, body(l, slo.size) + P, b, sloLh)), (b += sloLh));

  const bounds = (bs: BrandBox[]): BrandBox => {
    const x0 = Math.min(...bs.map((q) => q.x)), y0 = Math.min(...bs.map((q) => q.y));
    return { x: x0, y: y0, w: Math.max(...bs.map((q) => q.x + q.w)) - x0, h: Math.max(...bs.map((q) => q.y + q.h)) - y0 };
  };
  out.top = bounds([lock.box, ...(out.chip ? [out.chip.box] : []), ...[...out.l1, ...out.l2].map((l) => l.box)]);
  out.bottom = bounds([...out.sub, ...out.slogan].map((l) => l.box));
  if (out.top.y + out.top.h > out.bottom.y) problems.push("the topic runs into the question: shorter words");
  const sh = LIVE.shade;
  out.shades = { top: { x: 0, y: 0, w: 1080, h: out.top.y + out.top.h + sh }, bottom: { x: 0, y: out.bottom.y - sh, w: 1080, h: 1920 - (out.bottom.y - sh) } };
  out.fits = !problems.length;
  return out;
}

/** Every text part of the live open, named, for the check. */
export function liveOpenParts(o: LiveOpenLayout): [string, BrandBox][] {
  return [
    ["live-open logo", o.lockup.box],
    ...(o.chip ? ([["live-open series chip", o.chip.box]] as [string, BrandBox][]) : []),
    ...o.l1.map((l, i): [string, BrandBox] => [`live-open topic line ${i + 1}`, l.box]),
    ...o.l2.map((l, i): [string, BrandBox] => [`live-open topic line ${o.l1.length + i + 1}`, l.box]),
    ...o.sub.map((l, i): [string, BrandBox] => [`live-open question line ${i + 1}`, l.box]),
    ...o.slogan.map((l, i): [string, BrandBox] => [`live-open slogan line ${i + 1}`, l.box]),
  ];
}
