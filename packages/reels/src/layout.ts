import type { Overlay } from "@steadyball/content";
import { parseCaption } from "@steadyball/content";
import { STRINGS, pick, type Lang } from "@steadyball/i18n";
import {
  FIGURE_PARTS,
  STAGE_FADE,
  STAGE_LAYOUT,
  liveOverlayFrames,
  primsAt,
  stageActors,
  stageArrows,
  stageBall,
  stageCamera,
  stageCast,
  stageDirector,
  stagePicture,
  stillPrims,
  type Prim,
  type StageCamera,
  type StageInput,
  type StageItem,
} from "@steadyball/playback";
import { W, H, type ReelBeat, type ReelPlan } from "./plan.ts";
import { camAt, frameAt } from "./stage.tsx";

/**
 * Where every word and every key drawing sits on the 1080 × 1920 frame, at any moment of a planned
 * reel: one layout for the renderer (Reel.tsx paints the words at these sizes) and the checker
 * (safe-area.ts measures these boxes). Glyph widths are estimated (there is no browser here).
 *
 * The words never cover what the beat is about (docs/pm/specs/no-cover.md): each chapter title,
 * caption, question and answer stack takes the largest size, from its normal one down to a floor,
 * at which it stays clear of the beat's cast, the ball holder, the ball and its key drawings for its
 * whole time on screen. Long ka and ru words shrink a little instead of landing on a player.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** What an element is: words over the stage, a drawing, a player, the ball, a tag, the end card. */
export type ElementKind =
  | "caption"
  | "title"
  | "question"
  | "answer"
  | "drawing"
  | "player"
  | "ball"
  | "tag"
  | "endcard";

export interface Element {
  id: string;
  label: string;
  kind: ElementKind;
  box: Rect;
}

export const WORDS: ReadonlySet<ElementKind> = new Set(["caption", "title", "question", "answer"]);

/** A compact thing (player, ball, tag) counts as covered past this share of its box; a drawing past half. */
export const COVER_SHARE = { compact: 0.1, drawing: 0.5 } as const;

/* ── boxes ── */

const right = (r: Rect) => r.x + r.w;
const bottom = (r: Rect) => r.y + r.h;
export function intersect(a: Rect, b: Rect): Rect | null {
  const x = Math.max(a.x, b.x);
  const y = Math.max(a.y, b.y);
  const w = Math.min(right(a), right(b)) - x;
  const h = Math.min(bottom(a), bottom(b)) - y;
  return w > 0.5 && h > 0.5 ? { x, y, w, h } : null;
}
export const area = (r: Rect) => r.w * r.h;
function boundsOf(pts: readonly { x: number; y: number }[], pad = 0): Rect | null {
  if (!pts.length) return null;
  let x0 = Infinity,
    y0 = Infinity,
    x1 = -Infinity,
    y1 = -Infinity;
  for (const p of pts) {
    x0 = Math.min(x0, p.x);
    y0 = Math.min(y0, p.y);
    x1 = Math.max(x1, p.x);
    y1 = Math.max(y1, p.y);
  }
  return { x: x0 - pad, y: y0 - pad, w: x1 - x0 + 2 * pad, h: y1 - y0 + 2 * pad };
}
function union(rs: readonly (Rect | null)[]): Rect | null {
  const ok = rs.filter((r): r is Rect => !!r);
  return boundsOf(ok.flatMap((r) => [{ x: r.x, y: r.y }, { x: right(r), y: bottom(r) }]));
}

/** Whether words in `word` cover the key element `e` (the checker's `covered` rule). */
export function covers(word: Rect, e: Element): boolean {
  const o = intersect(e.box, word);
  const share = e.kind === "drawing" ? COVER_SHARE.drawing : COVER_SHARE.compact;
  return !!o && area(o) / Math.max(1, area(e.box)) > share;
}

/* ── glyph widths (estimates, in em) ── */

/** The estimated width of `text` at `px`: Latin and Cyrillic capitals are wider than lower case. */
export function textWidth(text: string, px: number, spacingEm = 0): number {
  let em = 0;
  for (const ch of text) {
    if (ch === " ") em += 0.26;
    else if (/[Ⴀ-ჿ]/.test(ch)) em += 0.62;
    else if (/[0-9]/.test(ch)) em += 0.56;
    else if (/[.,:;'!|·-]/.test(ch)) em += 0.3;
    else if (ch !== ch.toLowerCase()) em += 0.64;
    else em += 0.52;
    em += spacingEm;
  }
  return em * px;
}

/** Greedy word wrap at `maxW`: the lines. */
function greedy(words: readonly string[], px: number, maxW: number): string[] {
  const rows: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (line && textWidth(next, px) > maxW) {
      rows.push(line);
      line = w;
    } else line = next;
  }
  if (line) rows.push(line);
  return rows.length ? rows : [""];
}

/**
 * Word wrap at `maxW`: the lines, how many, and the widest. `balance` (CSS `text-wrap: balance`, as
 * Reel.tsx paints captions and answers): the same number of lines, as even as they go, so no line
 * is a lone last word ("pass.").
 */
export function wrap(
  text: string,
  px: number,
  maxW: number,
  balance = false,
): { lines: number; w: number; rows: string[] } {
  const words = text.split(/\s+/).filter(Boolean);
  let rows = greedy(words, px, maxW);
  if (balance && rows.length > 1) {
    const n = rows.length;
    let lo = Math.max(...words.map((w) => textWidth(w, px)));
    let hi = maxW;
    for (let i = 0; i < 16 && hi - lo > 0.5; i++) {
      const mid = (lo + hi) / 2;
      if (greedy(words, px, mid).length <= n) hi = mid;
      else lo = mid;
    }
    rows = greedy(words, px, hi);
  }
  const widest = Math.max(...rows.map((r) => textWidth(r, px)));
  return { lines: rows.length, w: Math.min(maxW, widest), rows };
}

/* ── the words ── */

export const caps = (lang: Lang, t: string) => (lang === "ka" ? t : t.toUpperCase());
export const str = (lang: Lang, key: string) => (STRINGS[lang] as Record<string, string>)[key] ?? key;
const LEFT = STAGE_LAYOUT.left;
const CAP_W = STAGE_LAYOUT.captionW;
const CAP_BOTTOM = STAGE_LAYOUT.captionBottom;
const LABEL_H = 42;
/** The answer text's room: the box less its padding, the letter badge and the gap. */
const ANSWER_TEXT_W = CAP_W - 12 - 22 - 52 - 18;

/** One size for a title's lines, the longer inside 730 px. */
export const fitSize = (lang: Lang, lines: string[]) => {
  const base = lang === "ka" ? 104 : 112;
  const em = lang === "ka" ? 0.6 : 0.56;
  const longest = Math.max(...lines.map((l) => l.length), 1);
  return Math.min(base, Math.floor(730 / (longest * em)));
};

/** A chapter: a titled beat's title, on screen from its beat until the next title (the first from 0). */
export interface Chapter {
  beat: ReelBeat;
  from: number;
  to: number;
  first: boolean;
  last: boolean;
  label: string;
  l1: string;
  l2: string;
  sub: string;
  bad: boolean;
}
const chapterCache = new WeakMap<ReelPlan, Chapter[]>();
export function chaptersOf(plan: ReelPlan): Chapter[] {
  let cs = chapterCache.get(plan);
  if (cs) return cs;
  const lang = plan.lang;
  const titled = plan.beats.filter((b) => b.played.beat.title);
  const outro = plan.total - plan.outroMs;
  cs = titled.map((b, i) => {
    const tt = b.played.beat.title!;
    const next = titled[i + 1];
    return {
      beat: b,
      from: i === 0 ? 0 : b.start,
      to: next ? next.start : outro,
      first: i === 0,
      last: !next,
      label: caps(lang, tt.label ? pick(tt.label, lang) : plan.title),
      l1: caps(lang, pick(tt.l1, lang)),
      l2: caps(lang, pick(tt.l2, lang)),
      sub: tt.sub ? caps(lang, pick(tt.sub, lang)) : "",
      bad: tt.tone === "bad",
    };
  });
  chapterCache.set(plan, cs);
  return cs;
}

function titleRect(c: Chapter, size: number, lang: Lang): Rect {
  const ka = lang === "ka";
  const lh = ka ? 1.18 : 1.02;
  const w = Math.max(
    textWidth(c.label, 28, ka ? 0.02 : 0.08) + 32,
    textWidth(c.l1, size),
    textWidth(c.l2, size) + 34,
    c.sub ? textWidth(c.sub, 28, ka ? 0.02 : 0.12) : 0,
  );
  const h = LABEL_H + 18 + size * lh * 2 + 4 + (c.sub ? 16 + 28 * 1.3 : 0);
  return { x: LEFT, y: STAGE_LAYOUT.titleTop, w, h };
}

const captionText = (b: ReelBeat, lang: Lang) => parseCaption(pick(b.played.beat.say, lang)).text;
function captionRect(text: string, px: number, lang: Lang): Rect {
  const { lines, w } = wrap(text, px, CAP_W, true);
  const bw = w + 56;
  const h = lines * px * (lang === "ka" ? 1.32 : 1.18) + 30;
  const x = bw <= CAP_W ? LEFT + (CAP_W - bw) / 2 : LEFT;
  return { x, y: CAP_BOTTOM - h, w: bw, h };
}

/** The question heading in one or two lines, split near its middle. */
export function questionLines(b: ReelBeat, lang: Lang): string[] {
  const head = caps(lang, pick(b.played.beat.predict!.question, lang));
  const words = head.split(" ");
  const cut = Math.max(1, Math.round(words.length / 2));
  return words.length > 3 ? [words.slice(0, cut).join(" "), words.slice(cut).join(" ")] : [head];
}
function headRect(b: ReelBeat, size: number, lang: Lang): Rect {
  const ka = lang === "ka";
  const lines = questionLines(b, lang);
  return {
    x: LEFT,
    y: STAGE_LAYOUT.titleTop,
    w: Math.max(textWidth(caps(lang, str(lang, "story.yourCall")), 28, ka ? 0.02 : 0.08) + 32, ...lines.map((l) => textWidth(l, size))),
    h: LABEL_H + 18 + lines.length * size * (ka ? 1.18 : 1.04),
  };
}
/** The answers, A on top, stacked up from the caption line (index order). */
function answerRects(b: ReelBeat, px: number, lang: Lang): Rect[] {
  const q = b.played.beat.predict!;
  const out: Rect[] = [];
  let y = CAP_BOTTOM;
  for (let i = q.options.length - 1; i >= 0; i--) {
    const { lines: n } = wrap(pick(q.options[i]!.text, lang), px, ANSWER_TEXT_W, true);
    const h = 26 + Math.max(n * px * 1.15, px * 1.15 + 10);
    y -= h;
    out[i] = { x: LEFT, y, w: CAP_W, h };
    y -= 14;
  }
  return out;
}

/* ── the sizes: the largest that keeps the beat's key elements clear ── */

export interface WordSizes {
  /** Per titled beat index: the size of the chapter title's two lines. */
  title: Map<number, number>;
  /** Per beat index: the caption's font size. */
  caption: Map<number, number>;
  /** Per beat index with a question: the heading's size and the answers' font size. */
  question: Map<number, { head: number; answer: number }>;
}

/** Samples a word's time on screen every this many ms (the checker's 50, 100 and 200 ms steps all land on them). */
const FIT_STEP = 50;
/** Room left between the words and a player, the ball or a tag, frame px. */
export const CLEAR_PAD = 6;
/** The smallest a word may shrink to keep clear, as a share of its normal size. */
export const FLOOR = { title: 0.72, caption: 0.85, answer: 0.8 } as const;

const pad = (r: Rect, p: number): Rect => ({ x: r.x - p, y: r.y - p, w: r.w + 2 * p, h: r.h + 2 * p });
/** Clear of every key element: no part of a player, the ball or a tag (with room), no more than the checker allows of a drawing. */
function clearOf(word: Rect, keys: readonly Element[]): boolean {
  return keys.every((e) => (e.kind === "drawing" ? !covers(word, e) : !intersect(pad(e.box, CLEAR_PAD), word)));
}
const sizesDown = (base: number, floor: number, step: number) => {
  const out: number[] = [];
  for (let s = base; s > floor; s -= step) out.push(s);
  out.push(Math.min(base, floor));
  return out;
};
const timesIn = (from: number, to: number, keep: (t: number) => boolean = () => true) => {
  const out: number[] = [];
  for (let t = Math.ceil(from / FIT_STEP) * FIT_STEP; t < to; t += FIT_STEP) if (keep(t)) out.push(t);
  return out;
};

const sizeCache = new WeakMap<ReelPlan, WordSizes>();
export function wordSizes(plan: ReelPlan): WordSizes {
  let ws = sizeCache.get(plan);
  if (ws) return ws;
  const lang = plan.lang;
  const ka = lang === "ka";
  const keyCache = new Map<number, Element[]>();
  const keysAt = (t: number) => {
    let k = keyCache.get(t);
    if (!k) keyCache.set(t, (k = stageAt(plan, t).elements));
    return k;
  };
  const fit = (sizes: number[], rects: (s: number) => Rect[], times: number[]) =>
    sizes.find((s) => {
      const rs = rects(s);
      return times.every((t) => rs.every((r) => clearOf(r, keysAt(t))));
    }) ?? sizes[sizes.length - 1]!;

  ws = { title: new Map(), caption: new Map(), question: new Map() };
  const outro = plan.total - plan.outroMs;
  for (const c of chaptersOf(plan)) {
    const base = fitSize(lang, [c.l1, c.l2]);
    const shown = (t: number) => {
      const b = t < plan.introMs ? null : plan.beats.find((x) => t < x.end);
      return !(b && b.askAt !== null && t >= b.askAt);
    };
    const size = fit(sizesDown(base, Math.round(base * FLOOR.title), 2), (s) => [titleRect(c, s, lang)], timesIn(c.from, Math.min(c.to, outro), shown));
    ws.title.set(c.beat.index, size);
  }
  for (const b of plan.beats) {
    const text = captionText(b, lang);
    const cb = ka ? 38 : 42;
    ws.caption.set(b.index, fit(sizesDown(cb, Math.round(cb * FLOOR.caption), 1), (s) => [captionRect(text, s, lang)], timesIn(b.start + 150, b.askAt ?? b.end)));
    if (b.played.beat.predict && b.askAt !== null) {
      const hb = Math.min(84, fitSize(lang, questionLines(b, lang)));
      const ab = ka ? 34 : 38;
      const times = timesIn(b.askAt, b.end);
      ws.question.set(b.index, {
        head: fit(sizesDown(hb, Math.round(hb * FLOOR.title), 2), (s) => [headRect(b, s, lang)], times),
        answer: fit(sizesDown(ab, Math.round(ab * FLOOR.answer), 1), (s) => answerRects(b, s, lang), times),
      });
    }
  }
  sizeCache.set(plan, ws);
  return ws;
}

/* ── the words' boxes at a moment ── */

/** The chapter title on screen at `t`, or null. */
function titleBox(plan: ReelPlan, t: number): Element | null {
  const c = chaptersOf(plan).find((x) => t >= x.from && t < x.to);
  if (!c || t >= plan.total - plan.outroMs) return null;
  return {
    id: `title:${c.beat.index}`,
    label: `title "${c.l1} ${c.l2}"`,
    kind: "title",
    box: titleRect(c, wordSizes(plan).title.get(c.beat.index)!, plan.lang),
  };
}

/** The caption box (Reel.tsx Caption): inline-block, centred in 660 px, its bottom on the caption line. */
function captionBox(plan: ReelPlan, b: ReelBeat, t: number): Element | null {
  const to = b.askAt ?? b.end;
  if (t < b.start + 150 || t >= to) return null;
  const text = captionText(b, plan.lang);
  return {
    id: `caption:${b.index}`,
    label: `caption "${text.length > 40 ? `${text.slice(0, 40)}…` : text}"`,
    kind: "caption",
    box: captionRect(text, wordSizes(plan).caption.get(b.index)!, plan.lang),
  };
}

/** The question (Reel.tsx Question): its heading at the title's place, the answers on the caption line. */
function questionBoxes(plan: ReelPlan, b: ReelBeat, t: number): Element[] {
  const q = b.played.beat.predict;
  if (!q || b.askAt === null || t < b.askAt || t >= b.end) return [];
  const lang = plan.lang;
  const sz = wordSizes(plan).question.get(b.index)!;
  return [
    {
      id: `question:${b.index}`,
      label: `question "${caps(lang, pick(q.question, lang))}"`,
      kind: "question",
      box: headRect(b, sz.head, lang),
    },
    ...answerRects(b, sz.answer, lang).map((box, i): Element => ({
      id: `answer:${b.index}:${i}`,
      label: `answer ${"ABC"[i]} "${pick(q.options[i]!.text, lang)}"`,
      kind: "answer",
      box,
    })),
  ];
}

/** The end card (Reel.tsx EndCard): the mark, the name, the slogan, the call to action. */
function endCardBoxes(lang: Lang): Element[] {
  const ka = lang === "ka";
  const slogan = str(lang, "start.tagline");
  const full = str(lang, "reel.cta");
  const rest = full.startsWith(slogan) ? full.slice(slogan.length).trim() : full;
  const [cta = "", sub = ""] = rest.split(" · ");
  const centred = (w: number) => 450 - w / 2;
  const out: Element[] = [
    { id: "end:mark", label: "end card: logo", kind: "endcard", box: { x: 290, y: 452, w: 320, h: 320 } },
  ];
  const nameW = textWidth("SteadyBall", 112);
  out.push({ id: "end:name", label: "end card: SteadyBall", kind: "endcard", box: { x: centred(nameW), y: 800, w: nameW, h: 112 } });
  const sp = ka ? 42 : 46;
  const s = wrap(slogan, sp, 900);
  out.push({
    id: "end:slogan",
    label: `end card: slogan "${slogan}"`,
    kind: "endcard",
    box: { x: centred(s.w), y: 958, w: s.w, h: s.lines * sp * (ka ? 1.32 : 1.2) },
  });
  if (cta) {
    const cp = ka ? 27 : 32;
    const w = textWidth(cta, cp) + (ka ? 56 : 60);
    out.push({ id: "end:cta", label: `end card: "${cta}"`, kind: "endcard", box: { x: centred(w), y: 1052, w, h: cp * 1.15 + 31 } });
  }
  if (sub) {
    const sp2 = ka ? 26 : 28;
    const w = textWidth(sub, sp2);
    out.push({ id: "end:sub", label: `end card: "${sub}"`, kind: "endcard", box: { x: centred(w), y: 1138, w, h: sp2 * 1.3 } });
  }
  return out;
}

/* ── the stage: the drawings, the players the beat is about, the ball ── */

/** Where an item is painted (stage.tsx's painter), before the sky fade. */
function itemBox(it: StageItem, lang: Lang): Rect | null {
  switch (it.k) {
    case "poly":
      return boundsOf(it.pts, (it.width ?? 0) / 2);
    case "line":
      return boundsOf(it.pts, it.width / 2);
    case "figure": {
      const xs = FIGURE_PARTS.flatMap((p) => (p.k === "circle" ? [p.cx - p.r, p.cx + p.r] : p.k === "rect" ? [p.x, p.x + p.w] : [-17, 17]));
      const ys = FIGURE_PARTS.flatMap((p) => (p.k === "circle" ? [p.cy - p.r, p.cy + p.r] : p.k === "rect" ? [p.y, p.y + p.h] : [-92, -58]));
      return {
        x: it.x + Math.min(...xs) * it.s,
        y: it.y + Math.min(...ys) * it.s,
        w: (Math.max(...xs) - Math.min(...xs)) * it.s,
        h: (Math.max(...ys) - Math.min(...ys)) * it.s,
      };
    }
    case "chip": {
      const num = /^[0-9]+$/.test(it.text);
      const w = Math.max(34, it.text.length * (num ? 15 : 17) + 20) * it.s;
      return { x: it.x - w / 2, y: it.y - 34 * it.s, w, h: 33 * it.s };
    }
    case "pop": {
      const text = typeof it.text === "string" ? it.text : pick(it.text, lang);
      const w = text.length * (lang === "ka" ? 17 : 18) + 34;
      return { x: it.x - w / 2 - 6, y: it.y - 40, w: w + 12, h: 40 };
    }
    case "ground": {
      const text = typeof it.text === "string" ? it.text : pick(it.text, lang);
      const hw = textWidth(text, 100) / 2;
      const [a, b, c, d, e, f] = it.m;
      return boundsOf(
        [
          [-hw, -36],
          [hw, -36],
          [hw, 36],
          [-hw, 36],
        ].map(([x, y]) => ({ x: a * x! + c * y! + e, y: b * x! + d * y! + f })),
      );
    }
    case "ball":
      return { x: it.x - it.r, y: it.y - it.r, w: 2 * it.r, h: 2 * it.r };
  }
}

/** The part of a box the viewer sees: inside the frame, and (for the pitch) below the sky fade. */
function visible(r: Rect | null, faded: boolean): Rect | null {
  if (!r) return null;
  return intersect(r, { x: 0, y: faded ? STAGE_FADE.from : 0, w: W, h: H });
}

const overlayLabel = (o: Overlay): string => {
  const ids = ["from", "to", "on", "who", "of"]
    .map((k) => (o as Record<string, unknown>)[k])
    .filter((v): v is string => typeof v === "string");
  return ids.length ? `${o.kind} ${ids.join("-")}` : o.kind;
};

interface Prepared {
  /** Per drawing overlay: its live keyframes (while the play runs) and its still prims. */
  drawings: { o: Overlay; k: number; live: Prim[][] | null; still: Prim[] }[];
  arrows: { o: Overlay; k: number; a: ReturnType<typeof stageArrows> }[];
  cast: Set<string>;
}
const prepared = new WeakMap<ReelBeat, Prepared>();
function prep(plan: ReelPlan, b: ReelBeat): Prepared {
  let p = prepared.get(b);
  if (p) return p;
  const clip = b.played.clip;
  p = { drawings: [], arrows: [], cast: stageCast(plan.scene.players, b.played.beat.overlays ?? []) };
  b.overlays.forEach((o, k) => {
    if (o.kind === "arrow") p!.arrows.push({ o, k, a: stageArrows(b.tl, [o]) });
    else
      p!.drawings.push({
        o,
        k,
        live: clip.kind === "play" ? liveOverlayFrames(clip.sim, [o], b.played.final) : null,
        still: stillPrims([o], clip.kind === "play" ? (clip.rewindTo ?? clip.sim.final) : clip.state),
      });
  });
  prepared.set(b, p);
  return p;
}

const empty = (ms: number, arrowMs: number): StageInput => ({ actors: [], ball: null, prims: [], arrows: [], arrowMs, ms });

/** The stage's key elements at reel ms `t` of beat `b`: every drawing, the beat's players, the ball. */
function stageBoxes(plan: ReelPlan, b: ReelBeat, t: number, lang: Lang): Element[] {
  const p = prep(plan, b);
  const cam: StageCamera = stageCamera(camAt(plan, b, t));
  const f = frameAt(b, t);
  const playing = b.played.clip.kind === "play" && t < b.playEnd;
  const arrowMs = t - b.start;
  const base = stagePicture(cam, empty(t, arrowMs)).world.length;
  const out: Element[] = [];
  const add = (id: string, label: string, kind: ElementKind, items: StageItem[], faded: boolean) => {
    const box = visible(union(items.map((it) => itemBox(it, lang))), faded);
    if (box) out.push({ id, label, kind, box });
  };
  for (const d of p.drawings) {
    const prims = primsAt(f, playing, d.live, d.still);
    if (!prims.length) continue;
    const pic = stagePicture(cam, { ...empty(t, arrowMs), prims });
    const kind: ElementKind = d.o.kind === "tag" ? "tag" : "drawing";
    add(`o${d.k}`, overlayLabel(d.o), kind, pic.world.slice(base), true);
    if (pic.over.length) add(`o${d.k}:over`, overlayLabel(d.o), "tag", pic.over, false);
  }
  for (const a of p.arrows) {
    const pic = stagePicture(cam, { ...empty(t, arrowMs), arrows: a.a });
    add(`o${a.k}`, overlayLabel(a.o), "drawing", pic.world.slice(base), true);
  }
  // the players the beat is about (the camera's cast) and whoever has the ball
  const actors = stageActors(b.tl, f, plan.scene.players, stageDirector(b.tl, f));
  const bx = b.tl.bx[f] ?? 0;
  const by = b.tl.by[f] ?? 0;
  const holder =
    (b.tl.bh[f] ?? 0) > 0
      ? actors.reduce<(typeof actors)[number] | null>(
          (best, a) => (!best || Math.hypot(a.x - bx, a.y - by) < Math.hypot(best.x - bx, best.y - by) ? a : best),
          null,
        )
      : null;
  for (const a of actors) {
    if (!p.cast.has(a.id) && a !== holder) continue;
    const pic = stagePicture(cam, { ...empty(t, arrowMs), actors: [a] });
    const body = pic.world.slice(base).filter((it) => it.k === "figure" || it.k === "chip");
    add(`p:${a.id}`, `player ${a.chip} (${a.id})`, "player", body, true);
  }
  const pic = stagePicture(cam, { ...empty(t, arrowMs), ball: stageBall(b.tl, f) });
  add("ball", "ball", "ball", pic.world.slice(base).filter((it) => it.k === "ball"), true);
  return out;
}

/** The stage at reel ms `t`: the beat on screen (null in the intro and the end card) and its key elements. */
function stageAt(plan: ReelPlan, t: number): { beat: ReelBeat | null; elements: Element[] } {
  if (t >= plan.total - plan.outroMs) return { beat: null, elements: [] };
  const intro = t < plan.introMs;
  const b = intro ? plan.beats[0] : (plan.beats.find((x) => t < x.end) ?? plan.beats.at(-1));
  if (!b) return { beat: null, elements: [] };
  return { beat: intro ? null : b, elements: stageBoxes(plan, b, intro ? b.start : t, plan.lang) };
}

/** Everything on the frame at reel ms `t` that the checks look at. */
export function reelElements(plan: ReelPlan, t: number): { beat: ReelBeat | null; elements: Element[] } {
  if (t >= plan.total - plan.outroMs) return { beat: null, elements: endCardBoxes(plan.lang) };
  const intro = t < plan.introMs;
  const b = intro ? plan.beats[0] : (plan.beats.find((x) => t < x.end) ?? plan.beats.at(-1));
  if (!b) return { beat: null, elements: [] };
  const els = [...stageAt(plan, t).elements];
  const asking = b.askAt !== null && t >= b.askAt;
  if (!asking) {
    const title = titleBox(plan, t);
    if (title) els.push(title);
  }
  if (!intro) {
    const cap = captionBox(plan, b, t);
    if (cap) els.push(cap);
  }
  els.push(...questionBoxes(plan, b, t));
  return { beat: intro ? null : b, elements: els };
}
