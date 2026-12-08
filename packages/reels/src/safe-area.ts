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
import { W, H, planReel, type ReelBeat, type ReelPlan } from "./plan.ts";
import { camAt, frameAt } from "./stage.tsx";

/**
 * The reel's layout against the platforms' UI (docs/pm/specs/platform-targets.md): on every frame
 * of the planned reel, where each word and each drawing sits on the 1080 × 1920 frame, and whether a
 * platform's buttons, username or description cover it. The boxes come from the same plan and the
 * same stage picture the renderer paints (plan.ts, stage.tsx); the text boxes follow Reel.tsx's
 * sizes, with the glyph widths estimated (there is no browser here).
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Cover extends Rect {
  name: string;
}
export interface Profile {
  name: string;
  covers: Cover[];
}
export interface PlatformsFile {
  frame: { w: number; h: number };
  groups: Record<string, string[]>;
  profiles: Record<string, Profile & { source?: string; checked?: string }>;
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

const WORDS: ReadonlySet<ElementKind> = new Set(["caption", "title", "question", "answer"]);
/** Words that sit on the caption line (E320). */
const ON_CAPTION_LINE: ReadonlySet<ElementKind> = new Set(["caption", "answer"]);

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
const area = (r: Rect) => r.w * r.h;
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
/** Greedy word wrap at `maxW`: the lines, and the widest. */
export function wrap(text: string, px: number, maxW: number): { lines: number; w: number } {
  const words = text.split(/\s+/).filter(Boolean);
  let lines = 0;
  let line = "";
  let widest = 0;
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (line && textWidth(next, px) > maxW) {
      widest = Math.max(widest, textWidth(line, px));
      lines++;
      line = w;
    } else line = next;
  }
  if (line) {
    widest = Math.max(widest, textWidth(line, px));
    lines++;
  }
  return { lines: Math.max(1, lines), w: Math.min(maxW, widest) };
}

/* ── the words: Reel.tsx's layout ── */

const caps = (lang: Lang, t: string) => (lang === "ka" ? t : t.toUpperCase());
const str = (lang: Lang, key: string) => (STRINGS[lang] as Record<string, string>)[key] ?? key;
const LEFT = STAGE_LAYOUT.left;
const CAP_W = STAGE_LAYOUT.captionW;
const CAP_BOTTOM = STAGE_LAYOUT.captionBottom;

/** One size for a title's lines (Reel.tsx fitSize). */
const fitSize = (lang: Lang, lines: string[]) => {
  const base = lang === "ka" ? 104 : 112;
  const em = lang === "ka" ? 0.6 : 0.56;
  const longest = Math.max(...lines.map((l) => l.length), 1);
  return Math.min(base, Math.floor(730 / (longest * em)));
};
const LABEL_H = 42;

/** The chapter title on screen at `t` (Reel.tsx chaptersOf / Title), or null. */
function titleBox(plan: ReelPlan, t: number, lang: Lang): Element | null {
  const titled = plan.beats.filter((b) => b.played.beat.title);
  const outro = plan.total - plan.outroMs;
  const i = titled.findIndex((b, k) => {
    const from = k === 0 ? 0 : b.start;
    const to = titled[k + 1]?.start ?? outro;
    return t >= from && t < to;
  });
  if (i < 0) return null;
  const tt = titled[i]!.played.beat.title!;
  const label = caps(lang, tt.label ? pick(tt.label, lang) : plan.title);
  const l1 = caps(lang, pick(tt.l1, lang));
  const l2 = caps(lang, pick(tt.l2, lang));
  const sub = tt.sub ? caps(lang, pick(tt.sub, lang)) : "";
  const size = fitSize(lang, [l1, l2]);
  const lh = lang === "ka" ? 1.18 : 1.02;
  const ka = lang === "ka";
  const w = Math.max(
    textWidth(label, 28, ka ? 0.02 : 0.08) + 32,
    textWidth(l1, size),
    textWidth(l2, size) + 34,
    sub ? textWidth(sub, 28, ka ? 0.02 : 0.12) : 0,
  );
  const h = LABEL_H + 18 + size * lh * 2 + 4 + (sub ? 16 + 28 * 1.3 : 0);
  return {
    id: `title:${titled[i]!.index}`,
    label: `title "${l1} ${l2}"`,
    kind: "title",
    box: { x: LEFT, y: STAGE_LAYOUT.titleTop, w, h },
  };
}

/** The caption box (Reel.tsx Caption): inline-block, centred in 660 px, its bottom on the caption line. */
function captionBox(b: ReelBeat, t: number, lang: Lang): Element | null {
  const to = b.askAt ?? b.end;
  if (t < b.start + 150 || t >= to) return null;
  const text = parseCaption(pick(b.played.beat.say, lang)).text;
  const ka = lang === "ka";
  const px = ka ? 38 : 42;
  const { lines, w } = wrap(text, px, CAP_W);
  const bw = w + 56;
  const h = lines * px * (ka ? 1.32 : 1.18) + 30;
  const x = bw <= CAP_W ? LEFT + (CAP_W - bw) / 2 : LEFT;
  return {
    id: `caption:${b.index}`,
    label: `caption "${text.length > 40 ? `${text.slice(0, 40)}…` : text}"`,
    kind: "caption",
    box: { x, y: CAP_BOTTOM - h, w: bw, h },
  };
}

/** The question (Reel.tsx Question): its heading at the title's place, the answers on the caption line. */
function questionBoxes(b: ReelBeat, t: number, lang: Lang): Element[] {
  const q = b.played.beat.predict;
  if (!q || b.askAt === null || t < b.askAt || t >= b.end) return [];
  const ka = lang === "ka";
  const head = caps(lang, pick(q.question, lang));
  const words = head.split(" ");
  const cut = Math.max(1, Math.round(words.length / 2));
  const lines =
    words.length > 3 ? [words.slice(0, cut).join(" "), words.slice(cut).join(" ")] : [head];
  const size = Math.min(84, fitSize(lang, lines));
  const out: Element[] = [
    {
      id: `question:${b.index}`,
      label: `question "${head}"`,
      kind: "question",
      box: {
        x: LEFT,
        y: STAGE_LAYOUT.titleTop,
        w: Math.max(textWidth(caps(lang, str(lang, "story.yourCall")), 28, ka ? 0.02 : 0.08) + 32, ...lines.map((l) => textWidth(l, size))),
        h: LABEL_H + 18 + lines.length * size * (ka ? 1.18 : 1.04),
      },
    },
  ];
  const px = ka ? 34 : 38;
  let y = CAP_BOTTOM;
  [...q.options].reverse().forEach((o, k) => {
    const i = q.options.length - 1 - k;
    const text = pick(o.text, lang);
    const { lines: n } = wrap(text, px, CAP_W - 12 - 22 - 52 - 18);
    const h = 26 + Math.max(n * px * 1.15, px * 1.15 + 10);
    y -= h;
    out.push({
      id: `answer:${b.index}:${i}`,
      label: `answer ${"ABC"[i]} "${text}"`,
      kind: "answer",
      box: { x: LEFT, y, w: CAP_W, h },
    });
    y -= 14;
  });
  return out;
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

/** Everything on the frame at reel ms `t` that the checks look at. */
export function reelElements(plan: ReelPlan, t: number): { beat: ReelBeat | null; elements: Element[] } {
  const lang = plan.lang;
  const outroStart = plan.total - plan.outroMs;
  if (t >= outroStart) return { beat: null, elements: endCardBoxes(lang) };
  const intro = t < plan.introMs;
  const b = intro ? plan.beats[0] : plan.beats.find((x) => t < x.end) ?? plan.beats.at(-1);
  if (!b) return { beat: null, elements: [] };
  const asking = b.askAt !== null && t >= b.askAt;
  const els: Element[] = stageBoxes(plan, b, intro ? b.start : t, lang);
  if (!asking) {
    const title = titleBox(plan, t, lang);
    if (title) els.push(title);
  }
  if (!intro) {
    const cap = captionBox(b, t, lang);
    if (cap) els.push(cap);
  }
  els.push(...questionBoxes(b, t, lang));
  return { beat: intro ? null : b, elements: els };
}

/* ── the checks ── */

export type Rule = "words-safe" | "key-safe" | "covered" | "end-safe";
export const RULES: Record<Rule, string> = {
  "words-safe": "captions, titles and answers inside the safe area",
  "key-safe": "key drawings, the beat's players and the ball inside the safe area",
  covered: "nothing the beat is about under a caption, title or answer",
  "end-safe": "the end card inside the safe area",
};

export interface Finding {
  rule: Rule;
  element: string;
  /** Where the problem is: the beat (index and its title), or the intro / end card. */
  where: string;
  from: number;
  to: number;
  langs: Lang[];
  /** The platform (or "E320 caption line", or the covering words for `covered`). */
  by: string;
  /** The covered part, frame pixels, at its largest. */
  overlap: Rect;
  box: Rect;
}

/** A compact thing (player, ball, tag) counts as covered past this share of its box; a drawing past half. */
export const COVER_SHARE = { compact: 0.1, drawing: 0.5 } as const;

export interface CheckOptions {
  profiles: Record<string, Profile>;
  langs?: Lang[];
  /** Sample every this many ms of the reel. */
  stepMs?: number;
}

const whereOf = (b: ReelBeat | null, t: number, plan: ReelPlan): string => {
  if (!b) return t < plan.introMs ? "title card" : "end card";
  const tt = b.played.beat.title;
  return `beat ${b.index}${b.played.beat.tag ? ` (${b.played.beat.tag})` : ""}${tt ? ` "${pick(tt.l1, "en")} ${pick(tt.l2, "en")}"` : ""}`;
};

export function checkReel(lesson: unknown, opts: CheckOptions): Finding[] {
  const langs = opts.langs ?? (["en", "ka", "ru"] as Lang[]);
  const step = opts.stepMs ?? 100;
  const found = new Map<string, Finding>();
  const note = (key: string, f: Omit<Finding, "from" | "to" | "langs">, t: number, lang: Lang) => {
    const had = found.get(key);
    if (!had) {
      found.set(key, { ...f, from: t, to: t, langs: [lang] });
      return;
    }
    had.from = Math.min(had.from, t);
    had.to = Math.max(had.to, t);
    if (!had.langs.includes(lang)) had.langs.push(lang);
    if (area(f.overlap) > area(had.overlap)) {
      had.overlap = f.overlap;
      had.box = f.box;
    }
  };
  const captionLine: Cover = { name: "E320 caption line (y 1440)", x: 0, y: CAP_BOTTOM, w: W, h: H - CAP_BOTTOM };
  for (const lang of langs) {
    const plan = planReel(lesson, lang);
    for (let t = 0; t < plan.total; t += step) {
      const { beat, elements } = reelElements(plan, t);
      const where = whereOf(beat, t, plan);
      for (const e of elements) {
        const rule: Rule | null = WORDS.has(e.kind)
          ? "words-safe"
          : e.kind === "endcard"
            ? "end-safe"
            : "key-safe";
        // 1, 2, 4: inside every profile's safe area
        for (const [pid, prof] of Object.entries(opts.profiles))
          for (const c of prof.covers) {
            const o = intersect(e.box, c);
            if (o)
              note(`${rule}|${where}|${e.id}|${pid}|${c.name}`, { rule, element: e.label, where, by: `${prof.name}: ${c.name}`, overlap: o, box: e.box }, t, lang);
          }
        // E320: the caption and the answers end on the caption line
        if (ON_CAPTION_LINE.has(e.kind)) {
          const o = intersect(e.box, captionLine);
          if (o) note(`${rule}|${where}|${e.id}|E320`, { rule, element: e.label, where, by: captionLine.name, overlap: o, box: e.box }, t, lang);
        }
      }
      // 3: nothing the beat is about under the words
      const words = elements.filter((e) => WORDS.has(e.kind));
      for (const e of elements) {
        if (WORDS.has(e.kind) || e.kind === "endcard") continue;
        const share = e.kind === "drawing" ? COVER_SHARE.drawing : COVER_SHARE.compact;
        for (const w of words) {
          const o = intersect(e.box, w.box);
          if (o && area(o) / Math.max(1, area(e.box)) > share)
            note(`covered|${where}|${e.id}|${w.id}`, { rule: "covered", element: e.label, where, by: w.label, overlap: o, box: e.box }, t, lang);
        }
      }
    }
  }
  return [...found.values()].sort((a, b) => a.from - b.from);
}

/** The profiles a target checks: a group (`social`) or one profile. */
export function profilesFor(file: PlatformsFile, target: string): Record<string, Profile> {
  const ids = file.groups[target] ?? (file.profiles[target] ? [target] : null);
  if (!ids) throw new Error(`Unknown target "${target}"`);
  return Object.fromEntries(
    ids.map((id) => {
      const p = file.profiles[id];
      if (!p) throw new Error(`Group "${target}" names unknown profile "${id}"`);
      return [id, p];
    }),
  );
}

const sec = (ms: number) => `${(ms / 1000).toFixed(1)} s`;
const px = (r: Rect) => `x ${Math.round(r.x)}-${Math.round(right(r))}, y ${Math.round(r.y)}-${Math.round(bottom(r))}`;
const span = (from: number, to: number) => (from === to ? sec(from) : `${sec(from)}-${sec(to)}`);

/** The report: one line per element and moment, then one indented line per platform (or words) over it. */
export function formatFindings(findings: readonly Finding[]): string[] {
  const groups = new Map<string, Finding[]>();
  for (const f of findings) {
    const k = `${f.rule}|${f.where}|${f.element}`;
    groups.set(k, [...(groups.get(k) ?? []), f]);
  }
  const out: string[] = [];
  for (const fs of groups.values()) {
    const f0 = fs[0]!;
    const from = Math.min(...fs.map((f) => f.from));
    const to = Math.max(...fs.map((f) => f.to));
    const langs = [...new Set(fs.flatMap((f) => f.langs))];
    out.push(`✗ [${f0.rule}] ${f0.where}, ${span(from, to)} [${langs.join(", ")}]: ${f0.element} (${px(f0.box)})`);
    for (const f of fs)
      out.push(
        `    ${f.rule === "covered" ? "covered by" : "under"} ${f.by}: ${Math.round(f.overlap.w)} x ${Math.round(f.overlap.h)} px at ${px(f.overlap)}${fs.length > 1 && (f.from !== from || f.to !== to) ? `, ${span(f.from, f.to)}` : ""}`,
      );
  }
  return out;
}
