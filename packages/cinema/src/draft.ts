/**
 * `pnpm draft-reel reels/<id>/director.json` (docs/pm/specs/reel-director.md, phase 5): a director
 * file and its play as a first shot list and a placeholder copy.json, in one default format, with no
 * AI and no voices. Pure: the script reads the files and writes what this returns.
 *
 * The format:
 *   open     the live open: the vision's topic (open.l1/l2) and hook question (open.sub), the first
 *            take already playing under it;
 *   takes    the reel's takes in the vision's order, one play in parts (on the open beat, so the
 *            players stay on the pitch from beat to beat); a wrong take followed by another ends with
 *            the rewind into it. Each take is a beat; each note starts a beat of its own (its words
 *            are the beat's caption), at least DRAFT.minBeat long;
 *   camera   a note's tags: follow #N = follow, close-up = push-in on his spot at that moment, wide
 *            view = establish; slow-mo = a slow motion around the note, freeze = a freeze at it,
 *            rewind to here = at the take's end, back to the note and again in slow motion. No tag:
 *            a take starts on the play's camera, a note keeps the camera it finds;
 *   drawings the takes' drawings come with them (the loader inlines them, phase 3);
 *   closing  the rule (what kids learn, as a card), the ask (the hook again) and the end card.
 * The shot list is marked `_madeBy: "draft-reel"` (check-cinematic doesn't hold a draft to its
 * series' length) and its id is `<reel id>-draft`, so its render never replaces the posted reel's.
 */
import type { DirectorFile, DirectorNote, DirectorTag, PlayFile, Slowmo, Freeze, Rewind } from "@pss/schema";
import { DRAFT_MADE_BY } from "./check";
import { takeNotes } from "./director";
import { labelKey } from "./drawings";
import { SERIES } from "./page";
import { actionClock, compilePlay } from "./play";
import { takeKind, takeToPlayDef } from "./playfile";

const r2 = (v: number) => Math.round(v * 100) / 100;

/** The draft's numbers, seconds. */
export const DRAFT = {
  /** the live open's length (LIVE: 1.2-2.5) */
  open: 2,
  /** the first take starts this far into the open */
  firstAt: 0.2,
  /** the shortest beat a note makes (time to read its caption) */
  minBeat: 1.6,
  /** the hold after a take's last move */
  hold: 1,
  /** the rewind into the next take, and the gap after it (as the posted reels) */
  rewind: 0.9,
  gap: 0.1,
  /** slow-mo: from this many action seconds before the note, for `for` beat seconds at `speed` */
  slowmo: { lead: 0.3, for: 2.4, speed: 0.4 },
  freeze: 1.2,
  /** rewind to here: the replay's speed and its longest length */
  replay: { speed: 0.5, max: 4 },
  /** close-up: the push-in's pose */
  closeup: { elev: 30, dist: 35 },
  caption: { at: 0.3, before: 0.2 },
  rule: 5,
  ask: 4.2,
  end: 3.6,
} as const;

/** The brand's own lines, as every posted reel's copy.json has them. */
export const DRAFT_BRAND = { slogan: "Think one pass ahead.", cta: "Join this week's league in SteadyBall · link in bio" } as const;

/** A text cut in two lines by words (the first half on l1, the rest on l2; one word: on l2). */
export function twoLines(text: string): { l1: string; l2: string } {
  const w = text.trim().split(/\s+/).filter(Boolean);
  const k = Math.floor(w.length / 2);
  return { l1: w.slice(0, k).join(" "), l2: w.slice(k).join(" ") };
}

type Beat = Record<string, unknown> & { id: string; d: number };
type Shot = Record<string, unknown>;
type Pt = [number, number];
export interface DraftReel {
  /** the shot list (cinematic.json) */
  cinematic: { kind: "cinematic"; _madeBy: string; id: string; series: string; page: string; copy: string; accent?: string; beats: Beat[] };
  /** the placeholder copy.json: en from the vision and the notes; ka, ru, tr copies marked `_draft` */
  copy: Record<string, unknown>;
}

/**
 * The draft of reel `id` from its director file and its play (both valid: check-director first).
 * `copyFile`: the name the copy is written under (copy.json, or copy.draft.json next to a hand-made one).
 */
export function draftReel(dir: DirectorFile, play: PlayFile, id: string, copyFile = "copy.json"): DraftReel {
  const takes = dir.takes.filter((t) => play.takes[t]);
  if (!takes.length) throw new Error(`none of the reel's takes (${dir.takes.join(", ")}) is in ${dir.play}`);
  const series = dir.vision.series ?? "pitch-map";
  const camOf = (take: string): Shot => {
    const c = play.takes[take]?.camera ?? play.camera;
    return c ? { type: "hold", poses: [{ at: 0, ...c, hold: true }] } : { type: "hold" };
  };
  const wideOn = play.camera?.on ?? "middle";

  // ---- the play: one part per take, on one clock from the reel's start
  interface Seg { t: number; notes: DirectorNote[] }
  const parts: Record<string, unknown>[] = [];
  const segs: { take: string; start: number; end: number; points: Seg[] }[] = [];
  const spots: Record<string, Pt> = {}; // note id -> the close-up player's spot at that moment
  let S: number = DRAFT.firstAt;
  takes.forEach((take, k) => {
    const def = takeToPlayDef(play, take);
    const cp = compilePlay(def);
    const len = cp.length, speed = play.takes[take]!.speed ?? 1;
    const notes = takeNotes(dir, take);
    const slow: Slowmo[] = [], freeze: Freeze[] = [];
    const clock = () => actionClock(S, len, 0, slow, freeze);
    /** the reel second the action reaches `a` (after the end: it holds there) */
    const reelOf = (a: number) => (a <= len ? clock().reelAt(a) : clock().reelAt(len) + (a - len));
    const busy = (a: number, b: number) => [...slow, ...freeze].some((w) => a < w.at + w.for - 1e-6 && b > w.at + 1e-6);
    for (const n of notes) {
      const a = n.at / speed, has = (t: DirectorTag["type"]) => n.tags?.some((x) => x.type === t);
      if (has("freeze")) {
        const at = r2(reelOf(a));
        if (!busy(at, at + DRAFT.freeze)) freeze.push({ at, for: DRAFT.freeze });
      }
      if (has("slowmo")) {
        const fz = has("freeze") ? freeze.find((w) => Math.abs(w.at - r2(reelOf(a))) < 0.02) : undefined;
        const at = r2(fz ? fz.at + fz.for : reelOf(Math.max(0, a - DRAFT.slowmo.lead)));
        if (!busy(at, at + DRAFT.slowmo.for)) slow.push({ at, for: DRAFT.slowmo.for, speed: DRAFT.slowmo.speed });
      }
      const close = n.tags?.find((x) => x.type === "closeup");
      if (close && "player" in close && cp.pos[close.player]) {
        const p = cp.pos[close.player]!(Math.min(a, len));
        spots[n.id] = [r2(p[0]), r2(p[1])];
      }
    }
    // the notes' reel seconds, now every window is in
    const at = notes.map((n) => reelOf(n.at / speed));
    const moved = clock().reelAt(len);
    const last = at.length ? Math.max(...at) : 0;
    let end = Math.max(moved + DRAFT.hold, last + DRAFT.minBeat);
    let rewind: Rewind | undefined;
    const back = notes.find((n) => n.tags?.some((x) => x.type === "rewind"));
    if (back && back.at / speed < len - 0.05) {
      const to = r2(back.at / speed), sp = Math.max(DRAFT.replay.speed, (len - to) / DRAFT.replay.max);
      rewind = { at: r2(end), for: DRAFT.rewind, to };
      const replay = r2((len - to) / sp);
      if (sp < 1) slow.push({ at: r2(end + DRAFT.rewind), for: replay, speed: r2(sp) });
      end = end + DRAFT.rewind + replay + DRAFT.hold / 2;
    } else if (k < takes.length - 1 && takeKind(take, play.takes[take]!) === "wrong") {
      rewind = { at: r2(end), for: DRAFT.rewind };
      end += DRAFT.rewind;
    }
    end = r2(end);
    parts.push({
      play: `${dir.play}#${take}`,
      at: r2(S),
      ...(slow.length ? { slowmo: slow.length === 1 ? slow[0] : slow.sort((x, y) => x.at - y.at) } : {}),
      ...(freeze.length ? { freeze: freeze.length === 1 ? freeze[0] : freeze } : {}),
      ...(rewind ? { rewind } : {}),
    });
    // the beats: the take's own, then one per note, each at least minBeat (a note too close to the last starts with it)
    const from = k === 0 ? DRAFT.open : S;
    const segEnd = k < takes.length - 1 ? r2(end + DRAFT.gap) : end;
    const points: Seg[] = [{ t: from, notes: [] }];
    notes.forEach((n, i) => {
      const prev = points[points.length - 1]!;
      const t = Math.max(at[i]!, prev.t + DRAFT.minBeat);
      if (at[i]! - prev.t < DRAFT.minBeat && !prev.notes.length) prev.notes.push(n);
      else if (t > segEnd - DRAFT.minBeat) prev.notes.push(n);
      else points.push({ t, notes: [n] });
    });
    segs.push({ take, start: from, end: segEnd, points });
    S = segEnd;
  });
  const takesEnd = segs[segs.length - 1]!.end;

  // ---- the copy (en): the vision and the notes
  const en: Record<string, unknown> = {
    open: { ...twoLines(dir.vision.topic), sub: dir.vision.hook },
    notes: {} as Record<string, { screen: string }>,
    rule: twoLines(dir.vision.learn),
    ask: { ...twoLines(dir.vision.hook), sub: "" },
    end: { ...twoLines(dir.vision.topic), sub: "", ...DRAFT_BRAND },
  };
  const labels: Record<string, string> = {};
  for (const t of takes) for (const d of play.takes[t]!.drawings ?? []) if (d.type === "label") labels[labelKey(d.text, d.id).slice("labels.".length)] = d.text;
  if (Object.keys(labels).length) en.labels = labels;

  // ---- the beats
  const beats: Beat[] = [];
  const ids = new Set<string>();
  const beatId = (want: string) => {
    let s = want.toLowerCase().replace(/[^\w-]+/g, "-").slice(0, 28) || "b";
    if (!/^[a-z0-9]/.test(s)) s = `b${s}`.slice(0, 28);
    let out = s, i = 2;
    while (ids.has(out) || ["open", "rule", "ask", "end"].includes(out)) out = `${s}-${i++}`;
    ids.add(out);
    return out;
  };
  beats.push({
    id: "open",
    d: DRAFT.open,
    brand: "live-open",
    shot: camOf(takes[0]!),
    play: { parts, hide: r2(takesEnd - 0.15) },
  });
  ids.add("open");
  for (const s of segs) {
    s.points.forEach((p, i) => {
      const end = i + 1 < s.points.length ? s.points[i + 1]!.t : s.end;
      const d = r2(end - p.t);
      const lead = p.notes[0];
      const beat: Beat = { id: beatId(i === 0 ? s.take : `${s.take}-${lead?.id ?? i}`), d };
      const shot = lead ? noteShot(lead, spots[lead.id], wideOn) : undefined;
      if (shot) beat.shot = shot;
      else if (i === 0) beat.shot = camOf(s.take);
      if (p.notes.length) {
        const key = `notes.${lead!.id}`;
        (en.notes as Record<string, { screen: string }>)[lead!.id] = { screen: p.notes.map((n) => n.text.trim()).join(" ") };
        beat.caption = { key, at: Math.min(DRAFT.caption.at, d / 4), until: r2(d - DRAFT.caption.before) };
      }
      beats.push(beat);
    });
  }
  beats.push(
    { id: "rule", d: DRAFT.rule, shot: { type: "top-down", on: wideOn }, title: { key: "rule", style: "card" } },
    { id: "ask", d: DRAFT.ask, shot: { type: "pull-back", on: "middle" }, title: { key: "ask", style: "card", until: DRAFT.ask } },
    { id: "end", d: DRAFT.end, brand: "endcard", title: "end" },
  );

  const others = Object.fromEntries((["ka", "ru", "tr"] as const).map((l) => [l, { _draft: true, ...structuredClone(en) }]));
  return {
    cinematic: {
      kind: "cinematic",
      _madeBy: DRAFT_MADE_BY,
      id: `${id}-draft`,
      series,
      page: SERIES[series]!.page,
      copy: copyFile,
      ...(dir.vision.accent ? { accent: dir.vision.accent } : {}),
      beats,
    },
    copy: {
      _madeBy: DRAFT_MADE_BY,
      _readme: `Draft words for ${id}, made by pnpm draft-reel from director.json: the vision's topic, hook and learn line, and the notes as captions (notes.<note id>.screen). ka, ru and tr are the en words, marked _draft: the words writer replaces them all.`,
      en,
      ...others,
    },
  };
}

/** A note's camera: follow wins, then close-up, then wide view; none: undefined (the camera carries on). */
function noteShot(n: DirectorNote, spot: Pt | undefined, wideOn: unknown): Shot | undefined {
  const tags = n.tags ?? [];
  const follow = tags.find((t) => t.type === "follow");
  if (follow && "player" in follow) return { type: "follow", player: follow.player };
  if (tags.some((t) => t.type === "closeup") && spot) return { type: "push-in", on: spot, elev: DRAFT.closeup.elev, dist: DRAFT.closeup.dist };
  if (tags.some((t) => t.type === "wide")) return { type: "establish", on: wideOn };
  return undefined;
}

/** Where draft-reel writes: over its own earlier draft, never over a hand-made file (no `_madeBy: "draft-reel"`): then next to it. */
export function draftTargets(existing: { cinematic?: unknown; copy?: unknown }): { cinematic: string; copy: string } {
  const ours = (j: unknown) => j === undefined || (!!j && typeof j === "object" && (j as { _madeBy?: unknown })._madeBy === DRAFT_MADE_BY);
  return { cinematic: ours(existing.cinematic) ? "cinematic.json" : "cinematic.draft.json", copy: ours(existing.copy) ? "copy.json" : "copy.draft.json" };
}
