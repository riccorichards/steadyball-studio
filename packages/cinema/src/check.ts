/**
 * `pnpm check-cinematic <cinematic.json>` (docs/pm/specs/studio-library.md, "The check"). It fails when:
 *   schema   the file doesn't match the schema;
 *   library  a zone, play, shot, edge, brand block or copy key doesn't exist in the library or in
 *            copy.json, in every language (or a voice file is missing); the `open` card or the
 *            `live-open` block is not the reel's first beat, or the live open has no shot; the
 *            reel's `accent` is no colour role of the page and no hex;
 *   voice    a voice line runs past its window: from its start to the next voice line (or the end
 *            of the reel), in any language;
 *   safe     a text or a key drawing (plate, "?", player, ball) leaves the social safe area; when a
 *            beat (or a play part) names its `focus`, only the focus' players, ball and marks are key
 *            drawings: the others may run under the platforms' buttons (texts, plates, "?" and brand
 *            blocks always count);
 *   overlap  two texts or plates overlap, a text or plate is cut by the frame's edge, a title or card
 *            line doesn't fit even wrapped and at its smallest size (words.ts), a rule-frame word
 *            doesn't fit its lane even at the smallest readable size (fit.ts), or the distance
 *            counter stands over the player it counts or the beat's focus, in any language;
 *   page     a page rule is broken: a red colour (or a red or green accent), or a third drawn under Zone 14 or the golden zone
 *            (every series draws on the Pitch Map's zones, so these hold for each; a reel that lights
 *            neither Zone 14 nor the golden zone meets the second by itself);
 *   length   the reel is longer or shorter than its series allows (Pitch Map: 35-45 s; Half-Space and
 *            Box-to-Box: 40-50 s; Channels: 40-45 s; page.ts SERIES),
 *            or the `open` card (1.2-2.0 s) or the `live-open` block (1.2-2.5 s) is outside its range.
 * The open card, the live open and the corner logo (brand.ts), the chip and the "?" bubbles of the
 * doubt mark (words.ts) are texts like the others: inside the safe area, overlapping no title,
 * plate or caption.
 * Every finding names the beat, the time and the element.
 */
import { cineLangs, parseCinematic, type Cinematic } from "@pss/schema";
import { DRAW_LOOK, compile, copyAt, shotPoses, type Program } from "./compile";
import { DRAW_COLOURS } from "./drawings";
import { cutAt } from "./scene";
import { ease } from "./maths";
import type { CineDrawing } from "@pss/schema";
import { BRAND_BLOCKS, EDGES, PLAYS, isTarget, zoneRect } from "./library";
import { NEAR, PLAYER_H, V, camera, scr, toCam } from "./maths";
import { NO_THIRDS_UNDER, PAGE, SERIES, ZONES, accentColour, zoneCentre, zoneDef, type Pt } from "./page";
import { PLATE, estimateWidth, fitPlate } from "./fit";
import { caps } from "./lang";
import { cornerLayout, liveOpenLayout, liveOpenParts, openLayout, openParts, type FaceMeasure } from "./brand";
import { compilePlay } from "./play";
import { DOUBT, MARK_CHIP, SPOT_TAG, chipBox, counterBox, doubtBox, endLayout, titleLayout } from "./words";

export type CineRule = "schema" | "library" | "voice" | "safe" | "overlap" | "page" | "length";
export const CINE_RULES: Record<CineRule, string> = {
  schema: "the file matches the shot-list schema",
  library: "every zone, play, shot, edge, brand block, accent and copy key exists, in every language; the open card (or live open) comes first",
  voice: "every voice line fits before the next one starts (and before the reel ends), in every language",
  safe: "every text and key drawing (the beat's focus, when it names one) inside the social safe area",
  overlap: "no two texts or plates overlap, no text is cut off, every title line and rule word fits, the counter is never over the focus, in every language",
  page: "the page's rules: no red (no red or green accent), no third under Zone 14 or the golden zone",
  length: "the reel's length is inside its series' range; the open card's inside 1.2-2.0 s, the live open's 1.2-2.5 s",
};
export interface CineFinding {
  rule: CineRule;
  /** the beat ("3 half-space"), or the file */
  where: string;
  /** reel seconds (from-to) */
  from?: number;
  to?: number;
  element: string;
  message: string;
  langs?: string[];
}
export interface Box { x: number; y: number; w: number; h: number }
export interface SafeProfile { name: string; covers: (Box & { name: string })[] }
export interface CineCheckOptions {
  /** copy.json: { en: {...}, ka: {...}, ru: {...}, tr?: {...} } */
  copy: Record<string, unknown>;
  /** the measured length of a voice line in seconds; undefined when the file is missing */
  voiceSeconds: (line: string, lang: string) => number | undefined;
  profiles: Record<string, SafeProfile>;
  /** a text's width in px at a font size (default: a glyph-width estimate) */
  textWidth?: (text: string, px: number) => number;
  /** the languages to check (default: every language the copy carries, cineLangs) */
  langs?: string[];
  stepMs?: number;
  /** a plate's text width in px at the plate's own font px, in a language (default: textWidth): the real font, as the scene draws it */
  plateWidth?: (text: string, size: number, lang: string) => number;
  /** the open card's and corner logo's text width in a face (brand.ts), with the real fonts (default: textWidth) */
  brandWidth?: FaceMeasure;
}

const RED = PAGE.red.toUpperCase();
/** red, or a colour close to it (a hue within 15° of red, saturated) */
export function isRed(hex: string): boolean {
  if (hex.toUpperCase() === RED) return true;
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx - mn < 0.35 || mx !== r) return false;
  const hue = (60 * (g - b)) / (mx - mn);
  return hue > -15 && hue < 15;
}
/** the right way's green, or a colour close to it (a saturated hue within 35° of it) */
export function isGreen(hex: string): boolean {
  if (hex.toUpperCase() === PAGE.green.toUpperCase()) return true;
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  if (mx - mn < 0.35 || mx !== g) return false;
  const hue = 60 * ((b - r) / (mx - mn) + 2), green = 142;
  return Math.abs(hue - green) < 35;
}

const sec = (n: number) => `${n.toFixed(2)} s`;

/** The step check-cinematic and make-cinematic's pre-check sample the reel at by default, ms (one constant: the two never differ). */
export const CHECK_STEP_MS = 100;
/** the fraction of an ease's time until it first reaches half */
const half = (name: string) => {
  const e = ease(name);
  for (let p = 0; p <= 1; p += 0.001) if (e(p) >= 0.5) return p;
  return 1;
};
const HALF = { tag: half("back.out(2.2)"), doubt: half("back.out(2.6)") };
/**
 * When the frames show a "?" bubble, and a spotlight tag to a "?" bubble: from half its size (scene.ts:
 * the bubble pops in with back.out(2.6) over DOUBT.pop, a spotlight tag 0.15 s after its ring with
 * back.out(2.2) over 0.4 s). Seconds after the mark's start. Other plates count once fully in, as before.
 */
export const SHOWN = { doubt: DOUBT.pop * HALF.doubt, spotTag: 0.15 + 0.4 * HALF.tag, spotTagFull: 0.55 };
/** The players a drawing names. */
const drawingIds = (d: CineDrawing): string[] =>
  d.type === "box" ? [...(d.pin ?? [])] : d.type === "run" ? (d.player ? [d.player] : []) : d.type === "pass" ? [d.from] : d.type === "spotlight" || d.type === "question" ? [d.player] : [];
const intersect = (a: Box, b: Box): Box | null => {
  const x = Math.max(a.x, b.x), y = Math.max(a.y, b.y);
  const w = Math.min(a.x + a.w, b.x + b.w) - x, h = Math.min(a.y + a.h, b.y + b.h) - y;
  return w > 0.5 && h > 0.5 ? { x, y, w, h } : null;
};

/** The `_madeBy` of a shot list draft-reel wrote (docs/pm/specs/reel-director.md, phase 5). */
export const DRAFT_MADE_BY = "draft-reel";

/**
 * The players of the play still on the pitch when beat `i` starts, from the latest earlier beat whose
 * play shows past that moment (its `hide`, default the beat's end less 0.15 s): what a follow shot on
 * a beat with no play of its own may follow (compile.ts finds the same player).
 */
export function carriedPlayers(list: Cinematic, i: number): Set<string> | undefined {
  const starts: number[] = [];
  let t = 0;
  for (const b of list.beats) (starts.push(t), (t += b.d));
  for (let k = i - 1; k >= 0; k--) {
    const b = list.beats[k]!;
    if (!b.play) continue;
    if (starts[k]! + (b.play.hide ?? b.d - 0.15) <= starts[i]! + 1e-6) return undefined;
    const defs = (b.play.parts ?? [b.play]).map((p) => p.def ?? (p.id ? PLAYS[p.id] : undefined));
    return new Set(defs.flatMap((d) => d?.players.map((q) => q.id) ?? []));
  }
  return undefined;
}

export function checkCinematic(raw: unknown, opts: CineCheckOptions): CineFinding[] {
  const out: CineFinding[] = [];
  const parsed = parseCinematic(raw);
  if (!parsed.ok) {
    for (const i of parsed.issues) out.push({ rule: "schema", where: "file", element: i.path || "(root)", message: i.message });
    return out;
  }
  const list = parsed.value;
  // every language the copy carries (ka, en, ru, and tr when it has a tr block); en first: it decides a title's style
  const langs = opts.langs ?? ["en", ...cineLangs(opts.copy).filter((l) => l !== "en")];
  const tw = opts.textWidth ?? estimateWidth;
  const whereOf = (i: number) => `beat ${i + 1} (${list.beats[i]!.id})`;

  // ---------- library: every name exists ----------
  const lib = (i: number, element: string, message: string, ls?: string[]) => out.push({ rule: "library", where: whereOf(i), element, message, ...(ls ? { langs: ls } : {}) });
  const zoneOk = (id: string) => !!zoneDef(id);
  const copyNeeds = (i: number, element: string, key: string, fields: string[]) => {
    const missing = langs.filter((l) => {
      const v = copyAt(opts.copy[l], key);
      if (!fields.length) return typeof v !== "string";
      return !v || typeof v !== "object" || fields.some((f) => typeof (v as Record<string, unknown>)[f] !== "string");
    });
    if (missing.length) lib(i, element, `copy key "${key}"${fields.length ? ` (${fields.join(", ")})` : ""} is missing in copy.json`, missing);
  };
  if (list.accent != null && !accentColour(list.accent))
    out.push({ rule: "library", where: "file", element: "accent", message: `no colour role or hex "${list.accent}" (${Object.keys(PAGE.colour).join(", ")}, or #RRGGBB)` });
  if (!SERIES[list.series]) out.push({ rule: "library", where: "file", element: "series", message: `no series "${list.series}" in the library (${Object.keys(SERIES).join(", ")})` });
  list.beats.forEach((b, i) => {
    if (b.brand && !BRAND_BLOCKS[b.brand]?.built) lib(i, `brand "${b.brand}"`, "this brand block is not in the library yet");
    if (b.brand) copyNeeds(i, `brand "${b.brand}"`, "end", b.brand === "hook" || b.brand === "open" || b.brand === "live-open" ? ["slogan"] : ["slogan", "cta"]);
    if (b.brand === "open") {
      copyNeeds(i, `brand "open"`, "open", ["l1", "l2"]);
      if (i !== 0) lib(i, `brand "open"`, "the open card is the reel's first beat (and its only one)");
    }
    if (b.brand === "live-open") {
      copyNeeds(i, `brand "live-open"`, "open", ["l1", "l2"]);
      if (i !== 0) lib(i, `brand "live-open"`, "the live open is the reel's first beat (and its only one; no open card with it)");
      if (!b.shot) lib(i, `brand "live-open"`, "the live open needs a shot: the pitch moves under it from frame 1");
    }
    if (b.brand === "next-part" && !b.title) lib(i, `brand "next-part"`, "the next part's tease needs a title key (l1, l2)");
    if (b.shot) {
      for (const tgt of [b.shot.on, b.shot.from, b.shot.to]) if (tgt != null && !isTarget(tgt)) lib(i, `shot ${b.shot.type}`, `no zone or spot "${String(tgt)}"`);
      for (const p of shotPoses(b.shot, b.d)) {
        if (p.frame && !zoneRect(p.frame)) lib(i, `shot ${b.shot.type}`, `no zone "${p.frame}" to frame`);
        if (p.on != null && !isTarget(p.on)) lib(i, `shot ${b.shot.type}`, `no zone or spot "${String(p.on)}"`);
      }
    }
    for (const z of b.zones ?? []) {
      if (!zoneOk(z.id)) lib(i, `zone "${z.id}"`, `no zone "${z.id}" on the page (${ZONES.map((q) => q.id).join(", ")})`);
      if (z.do === "label") {
        if (!z.text) lib(i, `zone "${z.id}" label`, "a label needs a text key");
        else copyNeeds(i, `zone "${z.id}" label`, z.text, []);
      }
    }
    for (const m of b.marks ?? []) {
      if (m.mark === "line" && m.edge && !EDGES[m.edge]) lib(i, `line "${m.edge}"`, `no edge "${m.edge}" (${Object.keys(EDGES).join(", ")})`);
      if (m.mark === "line" && !m.edge && (!m.from || !m.to)) lib(i, "line", "a line needs an edge, or from and to");
      if (m.mark === "?" && !zoneOk(m.zone)) lib(i, `"?" on "${m.zone}"`, `no zone "${m.zone}"`);
      if (m.mark === "paint") copyNeeds(i, "painted word", m.text, []);
    }
    if (b.play) {
      for (const part of b.play.parts ?? [b.play]) {
        const def = part.def ?? (part.id ? PLAYS[part.id] : undefined);
        if (!def && part.play) lib(i, `play "${part.play}"`, `no recorded take "${part.play}" (playbook/plays/<topic>/<name>.json, take <take>): the shot list must be loaded with its plays (scripts/play-io.ts)`);
        else if (!def) lib(i, `play "${part.id}"`, `no play "${part.id}" in the library (${Object.keys(PLAYS).join(", ")})`);
        else
          try {
            compilePlay(def);
          } catch (e) {
            lib(i, "play", (e as Error).message);
          }
      }
      if (b.play.zone && !zoneOk(b.play.zone)) lib(i, "play", `no zone "${b.play.zone}"`);
    }
    // a focus names players of the beat's play
    const defs = (b.play ? (b.play.parts ?? [b.play]) : []).map((p) => p.def ?? (p.id ? PLAYS[p.id] : undefined));
    const ids = new Set(defs.flatMap((d) => d?.players.map((q) => q.id) ?? []));
    const inPlay = (id: string) => (ids.has(id) ? "" : `no player "${id}" in this beat's play${ids.size ? ` (${[...ids].join(", ")})` : ""}`);
    for (const m of b.marks ?? []) {
      if (m.mark === "spotlight" || m.mark === "counter" || m.mark === "doubt") {
        const no = inPlay(m.player);
        if (no) lib(i, `${m.mark} on "${m.player}"`, no);
      }
      if (m.mark === "spotlight" && m.label) copyNeeds(i, "spotlight tag", m.label, []);
      if (m.mark === "chip") copyNeeds(i, "chip", m.text, []);
      if (m.mark === "goal" && !defs.some((d) => d?.ball?.some((e) => e.type === "shot"))) lib(i, "goal", "a goal needs a shot in this beat's play");
    }
    if (b.shot?.type === "follow") {
      // a beat with no play of its own may follow a player of the play still on the pitch from an earlier beat
      const carried = b.play ? undefined : carriedPlayers(list, i);
      const no = !b.shot.player ? "a follow shot names the player it follows (shot.player)" : carried?.has(b.shot.player) ? "" : inPlay(b.shot.player);
      if (no) lib(i, "shot follow", no);
    }
    // the takes' drawings (reel director phase 3): their players in the play, their words in copy.json, a palette colour
    for (const part of b.play ? (b.play.parts ?? [b.play]) : [])
      for (const d of part.draw ?? []) {
        const el = `drawing ${d.id} (${d.type})`;
        if (d.colour && !DRAW_COLOURS.includes(d.colour)) lib(i, el, `colour "${d.colour}" isn't in the palette (${DRAW_COLOURS.join(", ")})`);
        for (const id of drawingIds(d)) {
          const no = inPlay(id);
          if (no) lib(i, el, no);
        }
        if (d.type === "run" && d.times && d.times.length !== d.points.length) lib(i, el, `times has ${d.times.length} entries for ${d.points.length} points`);
        if (d.type === "label") copyNeeds(i, `${el} "${d.text}"`, d.text, []);
        if (d.type === "box" && d.label) copyNeeds(i, `${el} plate`, d.label, []);
      }
    for (const f of [b.focus, ...(b.play?.parts ?? []).map((p) => p.focus)])
      for (const id of f?.players ?? []) if (!ids.has(id)) lib(i, `focus player "${id}"`, `no player "${id}" in this beat's play${ids.size ? ` (${[...ids].join(", ")})` : ""}`);
    if (b.rule) {
      for (const z of b.rule.zones) if (!zoneOk(z)) lib(i, "rule frame", `no zone "${z}"`);
      const short = langs.filter((l) => {
        const v = copyAt(opts.copy[l], b.rule!.words);
        return !Array.isArray(v) || v.length < b.rule!.zones.length || v.some((w) => typeof w !== "string");
      });
      if (short.length) lib(i, "rule frame", `copy key "${b.rule.words}" needs one word per zone (${b.rule.zones.length})`, short);
    }
    if (b.title) {
      const t = typeof b.title === "string" ? { key: b.title, zone: undefined, style: undefined } : b.title;
      if (t.zone && t.zone !== "thirds" && !zoneOk(t.zone)) lib(i, "title", `no zone "${t.zone}" for the bar`);
      const card = b.brand === "endcard" || b.brand === "next-part" || t.style === "card" || (!t.style && typeof copyAt(opts.copy[langs[0]!], `${t.key}.l1`) === "string");
      copyNeeds(i, "title", t.key, card ? ["l1", "l2"] : ["label"]);
    }
    if (b.caption) copyNeeds(i, "caption", typeof b.caption === "string" ? b.caption : b.caption.key, ["screen"]);
    if (b.voice) {
      copyNeeds(i, "voice", b.voice.line, ["voice"]);
      const missing = langs.filter((l) => opts.voiceSeconds(b.voice!.line, l) == null);
      if (missing.length) lib(i, "voice", `no voice file for "${b.voice.line}" (assets/voice/${list.id}/${b.voice.line}.<lang>.m4a)`, missing);
    }
  });
  if (out.length) return out; // the rest needs every name to exist

  const prog = compile(list, { copy: opts.copy[langs[0]!] as Record<string, unknown> });

  // ---------- length ----------
  const series = SERIES[list.series]!;
  // a draft from draft-reel (`_madeBy`) has no words or voices yet: its length is set later (reel director phase 5)
  if (!list.excerpt && list._madeBy !== DRAFT_MADE_BY && (prog.total < series.minSeconds || prog.total > series.maxSeconds))
    out.push({ rule: "length", where: "file", element: "reel", from: 0, to: prog.total, message: `${prog.total.toFixed(2)} s; the ${list.series} series allows ${series.minSeconds}-${series.maxSeconds} s` });

  const open = prog.brand.open, OB = BRAND_BLOCKS.open!;
  if (open && (open.d < OB.min! - 1e-6 || open.d > OB.max! + 1e-6))
    out.push({ rule: "length", where: whereOf(0), element: `brand "open"`, from: open.start, to: open.start + open.d, message: `the open card is ${open.d.toFixed(2)} s; it may be ${OB.min}-${OB.max} s (default ${OB.seconds})` });
  const live = prog.brand.liveOpen, LB = BRAND_BLOCKS["live-open"]!;
  if (live && (live.d < LB.min! - 1e-6 || live.d > LB.max! + 1e-6))
    out.push({ rule: "length", where: whereOf(0), element: `brand "live-open"`, from: live.start, to: live.start + live.d, message: `the live open is ${live.d.toFixed(2)} s; it may be ${LB.min}-${LB.max} s (default ${LB.seconds})` });

  // ---------- voice ----------
  prog.voices.forEach((v, k) => {
    const next = prog.voices[k + 1];
    const windowEnd = next ? next.start : prog.total;
    const over = langs
      .map((l) => [l, opts.voiceSeconds(v.line, l) ?? 0] as const)
      .filter(([, s]) => v.start + s > windowEnd + 1e-6);
    if (over.length) {
      const i = prog.beats.findIndex((b) => b.id === v.beat);
      out.push({
        rule: "voice", where: whereOf(i), element: `voice "${v.line}"`, from: v.start, to: v.start + Math.max(...over.map((o) => o[1])), langs: over.map((o) => o[0]),
        message: `runs ${over.map(([l, s]) => `${l} ${s.toFixed(2)} s`).join(", ")} from ${sec(v.start)}, past ${next ? `the next line ("${next.line}") at` : "the end of the reel at"} ${sec(windowEnd)}`,
      });
    }
  });

  // ---------- page ----------
  if (list.accent != null) {
    const a = accentColour(list.accent)!;
    if (isRed(a) || isGreen(a)) out.push({ rule: "page", where: "file", element: `accent ${list.accent}`, message: `${isRed(a) ? "red" : "green"} (${a}) means ${isRed(a) ? "wrong" : "right"}: never the reel's accent` });
  }
  list.beats.forEach((b, i) => {
    const reds = [
      ...(b.zones ?? []).filter((z) => z.colour && isRed(z.colour)).map((z) => `zone "${z.id}" ${z.do} colour ${z.colour}`),
      ...(b.marks ?? []).filter((m) => (m.mark === "line" || m.mark === "paint") && m.colour && isRed(m.colour)).map((m) => `${m.mark} colour ${(m as { colour: string }).colour}`),
    ];
    for (const r of reds) out.push({ rule: "page", where: whereOf(i), element: r, message: `red (${PAGE.red}) is never a zone colour on this page` });
  });
  for (const span of thirdsUnder(prog)) {
    const i = beatAt(prog, span.from);
    out.push({ rule: "page", where: whereOf(i), element: `${span.third} under ${span.zone}`, from: span.from, to: span.to, message: `no third may be drawn under ${span.zone === "zone14" ? "Zone 14" : "the golden zone"}` });
  }

  // ---------- safe area ----------
  out.push(...safeArea(list, prog, opts, langs, tw));
  return out;
}

/** When each zone is shown: from a light/outline/halo until it is turned off or dimmed to 0. */
export function zoneSpans(prog: Program): Record<string, [number, number][]> {
  const spans: Record<string, [number, number][]> = {};
  const open: Record<string, number> = {};
  for (const op of [...prog.zoneOps].sort((a, b) => a.t - b.t)) {
    if (op.op === "light" || (op.op === "halo" && op.v > 0)) {
      if (open[op.zone] == null) open[op.zone] = op.t;
    } else if (op.op === "off" || (op.op === "dim" && op.level === 0)) {
      if (open[op.zone] != null) (spans[op.zone] ??= []).push([open[op.zone]!, op.t + op.d]), delete open[op.zone];
    }
  }
  for (const [z, t] of Object.entries(open)) (spans[z] ??= []).push([t, prog.stageEnd]);
  return spans;
}
function thirdsUnder(prog: Program) {
  const spans = zoneSpans(prog), found: { third: string; zone: string; from: number; to: number }[] = [];
  for (const th of ZONES.filter((z) => z.third))
    for (const zone of NO_THIRDS_UNDER)
      for (const a of spans[th.id] ?? [])
        for (const b of spans[zone] ?? []) {
          const from = Math.max(a[0], b[0]), to = Math.min(a[1], b[1]);
          if (to - from > 0.05) found.push({ third: th.id, zone, from, to });
        }
  return found;
}

/** Every text and key drawing, sampled, against every profile's covers. */
function safeArea(list: Cinematic, prog: Program, opts: CineCheckOptions, langs: string[], tw: (t: string, px: number) => number): CineFinding[] {
  const found = new Map<string, CineFinding>();
  const step = (opts.stepMs ?? CHECK_STEP_MS) / 1000;
  /** overlap findings: one per beat, pair of elements (or element and problem) */
  const clash = new Map<string, CineFinding>();
  const noteClash = (beatIdx: number, element: string, problem: string, message: string, t: number, lang: string) => {
    const key = `${beatIdx}|${element}|${problem}`;
    const had = clash.get(key);
    if (had) {
      had.from = Math.min(had.from!, t); had.to = Math.max(had.to!, t);
      if (!had.langs!.includes(lang)) had.langs!.push(lang);
    } else clash.set(key, { rule: "overlap", where: `beat ${beatIdx + 1} (${list.beats[beatIdx]!.id})`, element, from: t, to: t, langs: [lang], message });
  };
  const note = (beatIdx: number, element: string, t: number, lang: string, box: Box) => {
    for (const prof of Object.values(opts.profiles))
      for (const c of prof.covers) {
        const o = intersect(box, c);
        if (!o) continue;
        const key = `${beatIdx}|${element}|${prof.name}|${c.name}`;
        const had = found.get(key);
        if (had) {
          had.from = Math.min(had.from!, t); had.to = Math.max(had.to!, t);
          if (!had.langs!.includes(lang)) had.langs!.push(lang);
        } else
          found.set(key, {
            rule: "safe", where: `beat ${beatIdx + 1} (${list.beats[beatIdx]!.id})`, element, from: t, to: t, langs: [lang],
            message: `under ${prof.name}: ${c.name} (x ${Math.round(box.x)}-${Math.round(box.x + box.w)}, y ${Math.round(box.y)}-${Math.round(box.y + box.h)})`,
          });
      }
  };
  const beatOf = (id: string) => prog.beats.findIndex((b) => b.id === id);
  /** a drawing the beat is not about (it names a focus without it) may run under the buttons */
  const offFocus = (beat: string, t: number, what: { player?: string; ball?: true; mark?: true }) => {
    const f = prog.focus(beat, t);
    if (!f) return false;
    if (what.player != null) return !(f.players ?? []).includes(what.player);
    if (what.ball) return !f.ball;
    return !f.marks;
  };
  // zone-attached plates hide when their zone goes off
  const offAfter = (zone: string, t: number) => prog.zoneOps.filter((o) => o.zone === zone && o.op === "off" && o.t > t).map((o) => o.t)[0] ?? prog.stageEnd;

  for (const lang of langs) {
    const copy = opts.copy[lang];
    const str = (key: string) => {
      const v = copyAt(copy, key);
      return typeof v === "string" ? v : "";
    };
    // fixed layouts (compositions/cinema/*.html, brand.html, endcard.html)
    /** span: it runs across beats (the corner logo, a chip): its findings name the beat at the time */
    const fixed: { beat: number; element: string; from: number; to: number; box: Box; span?: boolean }[] = [];
    const centred = (w: number, y: number, h: number): Box => ({ x: 510 - w / 2, y, w, h });
    const bw: FaceMeasure = opts.brandWidth ?? ((_f, s, px) => tw(s, px));
    if (prog.brand.open) {
      const o = prog.brand.open, lay = openLayout({ label: str("open.label"), l1: str("open.l1"), l2: str("open.l2"), sub: str("open.sub"), slogan: str("end.slogan") }, lang, bw);
      for (const [el, box] of openParts(lay)) fixed.push({ beat: 0, element: el, from: o.start, to: o.start + o.d, box });
      for (const p of lay.problems) noteClash(0, "open card", p, `${p}: shorter words`, o.start, lang);
    }
    if (prog.brand.liveOpen) {
      const o = prog.brand.liveOpen, lay = liveOpenLayout({ label: str("open.label"), l1: str("open.l1"), l2: str("open.l2"), sub: str("open.sub"), slogan: str("end.slogan") }, lang, bw);
      for (const [el, box] of liveOpenParts(lay)) fixed.push({ beat: 0, element: el, from: o.start, to: o.start + o.d, box });
      for (const p of lay.problems) noteClash(0, "live open", p, `${p}: shorter words`, o.start, lang);
    }
    if (prog.brand.corner) {
      const c = prog.brand.corner;
      fixed.push({ beat: beatAt(prog, c.start), element: "corner logo", from: c.start, to: c.end, box: cornerLayout(bw).box, span: true });
    }
    for (const c of prog.chips) {
      const box = chipBox(str(c.text), lang, bw), el = `chip "${box.text}"`;
      fixed.push({ beat: beatOf(c.beat), element: el, from: c.t, to: c.hide, box, span: true });
      if (!box.fits) noteClash(beatOf(c.beat), el, "fit", `doesn't fit ${MARK_CHIP.maxW} px even at ${MARK_CHIP.min} px: shorter words`, c.t, lang);
    }
    for (const ti of prog.titles) {
      const c = copyAt(copy, ti.key) as Record<string, string> | undefined;
      if (!c) continue;
      const bi = beatOf(ti.beat);
      const lay = titleLayout(c, ti.style, lang, bw, { hook: list.beats[bi]?.brand === "hook" });
      lay.lines.forEach((l, k) => fixed.push({ beat: bi, element: `title "${ti.key}" line ${k + 1}`, from: ti.start, to: ti.end, box: l.box }));
      for (const p of lay.problems) noteClash(bi, `title "${ti.key}"`, p, `${p}: shorter words`, ti.start, lang);
    }
    for (const ca of prog.captions) {
      const text = str(`${ca.key}.screen`).replace(/\*/g, "");
      const px = lang === "ka" ? 38 : 42, lh = px * (lang === "ka" ? 1.32 : 1.18);
      const full = tw(text, px), rows = Math.max(1, Math.ceil(full / 724));
      const w = Math.min(780, full / rows + 56), h = rows * lh + 30;
      fixed.push({ beat: beatOf(ca.beat), element: `caption "${ca.key}"`, from: ca.start, to: ca.end, box: { x: 510 - w / 2, y: 1450 - h, w, h } });
    }
    if (prog.brand.hook) {
      const b = prog.beats.findIndex((x) => x.beat.brand === "hook"), h = prog.brand.hook;
      fixed.push({ beat: b, element: "brand logo", from: h.start, to: h.start + h.d, box: { x: 462, y: 222, w: 96, h: 96 } });
      const px = lang === "ka" ? 29 : 32;
      fixed.push({ beat: b, element: "brand slogan", from: h.start + 0.9, to: h.start + h.d, box: centred(tw(str("end.slogan"), px), 328, px * 1.3) });
    }
    if (prog.brand.endcard) {
      const e = prog.brand.endcard, b = prog.beats.findIndex((x) => x.beat.brand === "endcard" || x.beat.brand === "next-part");
      const T = (e.title ? copyAt(copy, e.title) : undefined) as Record<string, string> | undefined;
      const lay = endLayout({ label: T?.label, l1: T?.l1, l2: T?.l2, sub: T?.sub, slogan: str("end.slogan"), cta: str("end.cta") }, lang, bw);
      const parts: [string, Box][] = [...lay.lines.map((l, k): [string, Box] => [`end card line ${k + 1}`, l.box]), ["end card mark", lay.mark], ["end card word", lay.word]];
      for (const [el, box] of parts) if (box.w > 1) fixed.push({ beat: b, element: el, from: e.start + 0.5, to: e.start + e.d, box });
      for (const p of lay.problems) noteClash(b, "end card", p, `${p}: shorter words`, e.start, lang);
    }

    for (const c of prog.counters) fixed.push({ beat: beatOf(c.beat), element: `counter on "${c.player}"`, from: c.t, to: c.hide, box: counterBox(c, lang, bw) });

    for (let t = 0; t < prog.total; t += step) {
      for (const f of fixed) if (t >= f.from && t < f.to) note(f.span ? beatAt(prog, t) : f.beat, f.element, +t.toFixed(2), lang, f.box);
      if (t >= prog.stageEnd) continue;
      const cam = camera(prog.camera(t));
      const proj = (p: readonly number[]) => {
        const c = toCam(cam, V(p));
        return c[2] > NEAR ? { s: scr(cam, c), z: c[2] } : null;
      };
      const tt = +t.toFixed(2);
      const measure = (size: number) => (s: string, px: number) => ((opts.plateWidth ? opts.plateWidth(s, size, lang) : tw(s, size)) * px) / size;
      /** a plate's box at this camera; with a lane, shrunk (and stacked) to fit it as the scene does (fit.ts) */
      const plate = (text: string, size: number, spot: Pt, lane?: readonly [number, number]) => {
        const P = proj(spot);
        if (!P) return null;
        let avail: number | undefined;
        if (lane) {
          const a = proj([lane[0], spot[1]]), b = proj([lane[1], spot[1]]);
          if (a && b) avail = Math.abs(b.s[0] - a.s[0]) - 2 * PLATE.gap;
        }
        const f = fitPlate(text, size, avail, measure(size));
        return { box: { x: P.s[0] - f.w / 2, y: P.s[1] - f.h / 2, w: f.w, h: f.h } as Box, fit: f, avail };
      };
      // the texts and plates on screen now, to check against each other; the parts of one fixed
      // layout (a title card, the end card) are laid out together, and the end card covers the stage
      const shown: { beat: number; element: string; box: Box; plate: boolean; group: string; early?: boolean; doubt?: boolean }[] = [];
      for (const f of fixed) if (t >= f.from && t < f.to) shown.push({ beat: f.span ? beatAt(prog, t) : f.beat, element: f.element, box: f.box, plate: false, group: f.element.split(" ")[0]! });
      // the end card and the open card cover the pitch: its plates are not on screen
      const endCardUp = shown.some((x) => x.group === "end" || x.group === "open");
      for (const tg of prog.tags) {
        if (t < tg.t + (tg.d ?? 0.4) || (tg.hide != null && t >= tg.hide)) continue;
        const text = tg.raw ? tg.text : caps(str(tg.text), lang);
        const p = plate(text, tg.size, tg.follow ? tg.follow(t) : tg.spot, tg.lane);
        if (!p) continue;
        const el = `plate "${text}"`, bi = beatOf(tg.beat);
        note(bi, el, tt, lang, p.box);
        if (!endCardUp) shown.push({ beat: bi, element: el, box: p.box, plate: true, group: "plate" });
        if (!p.fit.fits)
          noteClash(bi, el, "lane", `doesn't fit its lane (${Math.round(p.avail! + 2 * PLATE.gap)} px wide at this camera) even at ${PLATE.min} px${p.fit.lines.length === 1 && !text.includes(" ") ? " (one word: it cannot stack)" : ""}: a shorter word, or a camera closer to the lanes`, tt, lang);
      }
      for (const op of prog.zoneOps) {
        if (op.op !== "label" || t < op.t + 0.4 || t >= offAfter(op.zone, op.t)) continue;
        const text = op.raw ? op.text : caps(str(op.text), lang);
        const p = plate(text, op.size ?? 40, zoneCentre(op.zone)!);
        if (!p) continue;
        const el = op.raw && op.text === "?" ? `"?" on ${op.zone}` : `plate "${text}"`, bi = beatAt(prog, op.t);
        note(bi, el, tt, lang, p.box);
        if (!endCardUp) shown.push({ beat: bi, element: el, box: p.box, plate: true, group: "plate" });
      }
      for (const sp of prog.spotlights) {
        if (!sp.label || t < sp.t + SHOWN.spotTag || t >= sp.hide) continue;
        const text = sp.labelRaw ? sp.label : caps(str(sp.label), lang), at = sp.pos(t);
        const P = proj([at[0], at[1], SPOT_TAG.lift]);
        if (!P) continue;
        const f = fitPlate(text, SPOT_TAG.size, undefined, measure(SPOT_TAG.size));
        const box = { x: P.s[0] - f.w / 2, y: P.s[1] - f.h / 2, w: f.w, h: f.h }, el = `spotlight tag "${text}"`, bi = beatOf(sp.beat);
        // still popping in: the frames show it, but until it is fully in it is checked only against the "?" bubbles
        const early = t < sp.t + SHOWN.spotTagFull;
        if (!early) note(bi, el, tt, lang, box);
        if (!endCardUp) shown.push({ beat: bi, element: el, box, plate: true, group: "plate", ...(early ? { early } : {}) });
      }
      // the "?" bubbles over their players (each its own group: two bubbles may not overlap either)
      for (const d of prog.doubts) {
        if (t < d.t + SHOWN.doubt || t >= d.hide) continue;
        const at = d.pos(t), H = proj([at[0], at[1], PLAYER_H]);
        if (!H) continue;
        const box = doubtBox([H.s[0], H.s[1]]), el = `"?" over ${d.player}`, bi = beatOf(d.beat);
        note(bi, el, tt, lang, box);
        shown.push({ beat: bi, element: el, box, plate: false, group: `doubt-${d.player}`, doubt: true });
      }
      // the counter never stands over the player it counts, nor over the beat's focus
      for (const c of prog.counters) {
        if (t < c.t || t >= c.hide) continue;
        const box = counterBox(c, lang, bw), f = prog.focus(c.beat, t);
        for (const p of prog.players) {
          if (p.beat !== c.beat || t < p.show || t >= p.hide || (p.id !== c.player && !(f?.players ?? []).includes(p.id))) continue;
          const at = p.pos(t), foot = proj(at), top = proj([at[0], at[1], PLAYER_H]);
          if (!foot || !top) continue;
          const s = (foot.s[1] - top.s[1]) / 118;
          if (intersect(box, { x: foot.s[0] - 25 * s, y: foot.s[1] - 115 * s, w: 50 * s, h: 115 * s }))
            noteClash(beatOf(c.beat), `counter on "${c.player}" and player ${p.id}`, "focus", "the counter stands over the beat's focus: another shot, or a shorter counter", tt, lang);
        }
      }
      for (const s of shown) {
        if (s.early) continue;
        const b = s.box;
        if (b.x < -0.5 || b.y < -0.5 || b.x + b.w > 1080.5 || b.y + b.h > 1920.5)
          noteClash(s.beat, s.element, "frame", `cut by the frame's edge (x ${Math.round(b.x)}-${Math.round(b.x + b.w)}, y ${Math.round(b.y)}-${Math.round(b.y + b.h)})`, tt, lang);
      }
      for (let a = 0; a < shown.length; a++)
        for (let c = a + 1; c < shown.length; c++) {
          const A = shown[a]!, C = shown[c]!;
          if (!A.plate && !C.plate && A.group === C.group) continue;
          if ((A.early && !C.doubt) || (C.early && !A.doubt)) continue;
          // two plates share their skew: side by side they meet at their mid-height width, not their corners
          const sk = A.plate && C.plate ? PLATE.skew : 0;
          const o = intersect({ ...A.box, x: A.box.x + sk, w: A.box.w - 2 * sk }, { ...C.box, x: C.box.x + sk, w: C.box.w - 2 * sk });
          if (o && (o.w <= 2 || o.h <= 2)) continue; // a touch under the plates' 3 px outline
          if (o) noteClash(Math.max(A.beat, C.beat), `${A.element} and ${C.element}`, "overlap", `overlap (x ${Math.round(o.x)}-${Math.round(o.x + o.w)}, y ${Math.round(o.y)}-${Math.round(o.y + o.h)})`, tt, lang);
        }
      for (const m of prog.marks) {
        if (t < m.t + 0.35 || t >= m.hide || offFocus(m.beat, t, { mark: true })) continue;
        const pts = [[-1, 0], [1, 0], [0, -1], [0, 1]].map(([dx, dy]) => proj([m.spot[0] + dx! * m.size, m.spot[1] + dy! * m.size]));
        if (pts.some((q) => !q)) continue;
        const xs = pts.map((q) => q!.s[0]), ys = pts.map((q) => q!.s[1]);
        note(beatOf(m.beat), `${m.kind === "ring" ? "red ring" : "green tick"}`, +t.toFixed(2), lang, { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) });
      }
      // a run arrow's head and a pass line's end (the take's drawings) are key drawings, like the marks
      for (const pa of prog.paths) {
        if (pa.kind === "offside" || t < pa.t + 0.1 || t >= pa.hide) continue;
        if (pa.player != null ? offFocus(pa.beat, t, { player: pa.player }) : offFocus(pa.beat, t, { mark: true })) continue;
        const pts = pa.points(t);
        if (pts.length < 2) continue;
        const tip = pa.progress ? cutAt(pts, pa.progress(t)).pop()! : pts[pts.length - 1]!;
        const P = proj(tip);
        if (!P) continue;
        const r = pa.kind === "run" ? DRAW_LOOK.run.head * 0.6 : DRAW_LOOK.pass.width * 2;
        note(beatOf(pa.beat), `${pa.kind === "run" ? "run arrow" : "pass line"} ${pa.id}`, tt, lang, { x: P.s[0] - r, y: P.s[1] - r, w: 2 * r, h: 2 * r });
      }
      for (const p of prog.players) {
        if (t < p.show + 0.3 || t >= p.hide || offFocus(p.beat, t, { player: p.id })) continue;
        const at = p.pos(t), foot = proj(at), top = proj([at[0], at[1], PLAYER_H]);
        if (!foot || !top || foot.z < NEAR + 0.5) continue;
        const s = (foot.s[1] - top.s[1]) / 118;
        note(beatOf(p.beat), `player ${p.id}`, +t.toFixed(2), lang, { x: foot.s[0] - 25 * s, y: foot.s[1] - 115 * s, w: 50 * s, h: 115 * s });
      }
      for (const b of prog.balls) {
        if (t < b.show + 0.15 || t >= b.hide || offFocus(b.beat, t, { ball: true })) continue;
        const at = b.pos(t), c = proj([at[0], at[1], 0.3 + b.h(t)]);
        if (!c) continue;
        const r = Math.max(4, (cam.lens.f * 0.3) / c.z);
        note(beatOf(b.beat), "ball", +t.toFixed(2), lang, { x: c.s[0] - r, y: c.s[1] - r, w: 2 * r, h: 2 * r });
      }
    }
  }
  return [...found.values(), ...clash.values()].sort((a, b) => (a.from ?? 0) - (b.from ?? 0));
}
const beatAt = (prog: Program, t: number) => {
  const i = prog.beats.findIndex((b) => t < b.end);
  return i < 0 ? prog.beats.length - 1 : i;
};

/** The report: one line per finding. */
export function formatCineFindings(fs: readonly CineFinding[]): string[] {
  return fs.map((f) => {
    const when = f.from == null ? "" : f.to == null || Math.abs(f.to - f.from) < 1e-6 ? `, ${sec(f.from)}` : `, ${sec(f.from)}-${sec(f.to)}`;
    return `✗ [${f.rule}] ${f.where}${when}${f.langs?.length ? ` [${f.langs.join(", ")}]` : ""}: ${f.element}: ${f.message}`;
  });
}
