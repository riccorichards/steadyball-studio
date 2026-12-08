import type { Lang } from "@steadyball/i18n";
import { pick } from "@steadyball/i18n";
import { STAGE_LAYOUT } from "@steadyball/playback";
import { W, H, planReel, type ReelBeat, type ReelPlan } from "./plan.ts";
import { WORDS, area, covers, intersect, reelElements, type ElementKind, type Rect } from "./layout.ts";

export { COVER_SHARE, intersect, reelElements, textWidth, wrap, type Element, type ElementKind, type Rect } from "./layout.ts";

/**
 * The reel's layout against the platforms' UI (docs/pm/specs/platform-targets.md): on every frame
 * of the planned reel, where each word and each drawing sits on the 1080 × 1920 frame (layout.ts,
 * the same layout Reel.tsx paints), and whether a platform's buttons, username or description
 * cover it, or the words cover what the beat is about.
 */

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

/** Words that sit on the caption line (E320). */
const ON_CAPTION_LINE: ReadonlySet<ElementKind> = new Set(["caption", "answer"]);
const CAP_BOTTOM = STAGE_LAYOUT.captionBottom;
const right = (r: Rect) => r.x + r.w;
const bottom = (r: Rect) => r.y + r.h;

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
        for (const w of words) {
          if (covers(w.box, e))
            note(`covered|${where}|${e.id}|${w.id}`, { rule: "covered", element: e.label, where, by: w.label, overlap: intersect(e.box, w.box)!, box: e.box }, t, lang);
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
