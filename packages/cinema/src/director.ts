/**
 * A reel's director file (docs/pm/specs/reel-director.md, phase 4): `reels/<id>/director.json`.
 * Pure functions: the edits the Studio makes (notes: add, write, move, delete; camera tags; the
 * vision; the take order) and `pnpm check-director`'s check. Note times are the take's action
 * seconds (before its speed), like drawings; a note may sit from 0 to the take's end plus the tail.
 */
import {
  DIRECTOR_TAG_TYPES,
  parseDirectorFile,
  parsePlayFile,
  type DirectorFile,
  type DirectorNote,
  type DirectorTag,
  type DirectorVision,
  type PlayFile,
} from "@pss/schema";
import { drawLimit } from "./drawings";
import { compilePlay } from "./play";
import { takeToPlayDef } from "./playfile";

const r3 = (v: number) => Math.round(v * 1000) / 1000;

// ---------------------------------------------------------------- a new file

/** A new director file for a play: an empty vision, and the takes wrong then right (those it has; else all). */
export function newDirector(playName: string, play: PlayFile | null): DirectorFile {
  const names = Object.keys(play?.takes ?? {});
  const wr = ["wrong", "right"].filter((n) => names.includes(n));
  return { kind: "director", play: playName, vision: { topic: "", learn: "", hook: "" }, takes: wr.length ? wr : names, notes: [] };
}

// ---------------------------------------------------------------- notes

/** A free note id: n1, n2… */
export function newNoteId(dir: DirectorFile): string {
  const ids = new Set(dir.notes.map((n) => n.id));
  let i = 1;
  while (ids.has(`n${i}`)) i++;
  return `n${i}`;
}
const clampAt = (at: number, limit: number) => r3(Math.max(0, Math.min(limit, at)));

/** Add a note on `take` at `at` (action seconds, kept inside 0..limit). Returns the file and the note's id. */
export function addNote(dir: DirectorFile, take: string, at: number, limit: number, text = ""): { dir: DirectorFile; id: string } {
  const id = newNoteId(dir);
  return { dir: { ...dir, notes: [...dir.notes, { id, take, at: clampAt(at, limit), text }] }, id };
}
const editNote = (dir: DirectorFile, id: string, fn: (n: DirectorNote) => DirectorNote): DirectorFile => {
  if (!dir.notes.some((n) => n.id === id)) throw new Error(`no note "${id}"`);
  return { ...dir, notes: dir.notes.map((n) => (n.id === id ? fn(n) : n)) };
};
/** Write a note's words. */
export function setNoteText(dir: DirectorFile, id: string, text: string): DirectorFile {
  return editNote(dir, id, (n) => ({ ...n, text }));
}
/** Move a note to `at` (action seconds, kept inside 0..limit). */
export function moveNote(dir: DirectorFile, id: string, at: number, limit: number): DirectorFile {
  return editNote(dir, id, (n) => ({ ...n, at: clampAt(at, limit) }));
}
/** Delete a note. */
export function deleteNote(dir: DirectorFile, id: string): DirectorFile {
  return { ...dir, notes: dir.notes.filter((n) => n.id !== id) };
}
/** A take's notes in time order. */
export function takeNotes(dir: DirectorFile | null, take: string): DirectorNote[] {
  return (dir?.notes ?? []).filter((n) => n.take === take).sort((a, b) => a.at - b.at);
}

// ---------------------------------------------------------------- camera tags

/** close-up and wide view are two framings: a note has at most one of them */
const FRAMING: readonly string[] = ["closeup", "wide"];
/**
 * Press a tag's button on a note: off when it is on (for close-up and follow: on the same player;
 * another player swaps him in); else on, and a close-up drops the wide view and the other way round.
 * The tags keep the buttons' order.
 */
export function toggleTag(dir: DirectorFile, id: string, tag: DirectorTag): DirectorFile {
  return editNote(dir, id, (n) => {
    const tags = n.tags ?? [];
    const same = tags.find((t) => t.type === tag.type);
    let next: DirectorTag[];
    if (same && (!("player" in tag) || ("player" in same && same.player === tag.player))) next = tags.filter((t) => t !== same);
    else next = [...tags.filter((t) => t.type !== tag.type && !(FRAMING.includes(tag.type) && FRAMING.includes(t.type))), tag];
    next.sort((a, b) => DIRECTOR_TAG_TYPES.indexOf(a.type) - DIRECTOR_TAG_TYPES.indexOf(b.type));
    const { tags: _t, ...rest } = n;
    return next.length ? { ...rest, tags: next } : rest;
  });
}
/** A tag as a short word for the Studio and the check ("close-up #10"). */
export function tagLabel(tag: DirectorTag, number?: (id: string) => string): string {
  const who = (p: string) => `#${number ? number(p) : p}`;
  switch (tag.type) {
    case "slowmo":
      return "slow-mo";
    case "freeze":
      return "freeze";
    case "rewind":
      return "rewind to here";
    case "closeup":
      return `close-up ${who(tag.player)}`;
    case "follow":
      return `follow ${who(tag.player)}`;
    case "wide":
      return "wide view";
  }
}

// ---------------------------------------------------------------- the vision and the take order

/** Change the vision; an empty famous player, series or accent is left out (the defaults). */
export function setVision(dir: DirectorFile, patch: Partial<DirectorVision>): DirectorFile {
  const v = { ...dir.vision, ...patch };
  if (!v.famous) delete v.famous;
  if (!v.series) delete v.series;
  if (!v.accent) delete v.accent;
  return { ...dir, vision: v };
}
/** Add a take at the end of the reel's order (once). */
export function addOrderTake(dir: DirectorFile, take: string): DirectorFile {
  return dir.takes.includes(take) ? dir : { ...dir, takes: [...dir.takes, take] };
}
/** Take a take out of the reel's order (its notes stay). */
export function removeOrderTake(dir: DirectorFile, take: string): DirectorFile {
  return { ...dir, takes: dir.takes.filter((t) => t !== take) };
}
/** Move a take earlier (-1) or later (+1) in the reel's order. */
export function moveOrderTake(dir: DirectorFile, take: string, by: -1 | 1): DirectorFile {
  const i = dir.takes.indexOf(take), j = i + by;
  if (i < 0 || j < 0 || j >= dir.takes.length) return dir;
  const takes = [...dir.takes];
  [takes[i], takes[j]] = [takes[j]!, takes[i]!];
  return { ...dir, takes };
}

// ---------------------------------------------------------------- check-director

export const DIRECTOR_CHECK_RULES = {
  schema: "the file matches the director schema",
  vision: "a topic, what kids learn (one sentence) and a hook question",
  play: "the play file exists and parses",
  takes: "the reel's takes exist in the play, once each",
  notes: "every note has words, sits inside its take, and tags players who are in the play",
} as const;
export type DirectorCheckRule = keyof typeof DIRECTOR_CHECK_RULES;
export interface DirectorFinding {
  rule: DirectorCheckRule;
  /** "file", "vision", "takes" or the note's id */
  element: string;
  message: string;
  /** doesn't fail the check */
  warning?: boolean;
}

/** The latest a note may sit on a take: its end plus the tail, action seconds (as drawings). */
export function noteLimit(play: PlayFile, take: string): number {
  const t = play.takes[take];
  if (!t) return 0;
  let len = 0;
  try {
    len = compilePlay(takeToPlayDef(play, take)).length;
  } catch {
    len = 0;
  }
  return drawLimit(t, len);
}

/**
 * check-director: the schema; the vision filled (one sentence to learn, a hook that asks); the play
 * file there (`loadPlay(name)` returns its JSON, or undefined when there is none); the reel's takes
 * in the play, once each; every note on a take of the play, inside it (0 to its end plus the tail),
 * with words, its tagged players in the play's start, one framing. A note on a take the reel
 * doesn't use, a learn line of more than one sentence and a hook without "?" are warnings.
 */
export function checkDirector(raw: unknown, loadPlay: (name: string) => unknown): DirectorFinding[] {
  const out: DirectorFinding[] = [];
  const p = parseDirectorFile(raw);
  if (!p.ok) return p.issues.map((i) => ({ rule: "schema", element: i.path || "file", message: i.message }));
  const dir = p.value;
  const v = dir.vision;
  if (!v.topic.trim()) out.push({ rule: "vision", element: "vision", message: "no topic (the reel's title)" });
  if (!v.learn.trim()) out.push({ rule: "vision", element: "vision", message: "no line on what kids should learn" });
  else if (/[.!?]\s+\S/.test(v.learn.trim())) out.push({ rule: "vision", element: "vision", message: "what kids learn is more than one sentence", warning: true });
  if (!v.hook.trim()) out.push({ rule: "vision", element: "vision", message: "no hook question" });
  else if (!v.hook.trim().endsWith("?")) out.push({ rule: "vision", element: "vision", message: "the hook question has no \"?\"", warning: true });

  const rawPlay = loadPlay(dir.play);
  if (rawPlay === undefined) {
    out.push({ rule: "play", element: "file", message: `no play file playbook/plays/${dir.play}.json` });
    return out;
  }
  const pp = parsePlayFile(rawPlay);
  if (!pp.ok) {
    out.push({ rule: "play", element: "file", message: `playbook/plays/${dir.play}.json doesn't parse: ${pp.issues.map((i) => `${i.path}: ${i.message}`).join("; ")}` });
    return out;
  }
  const play = pp.value;
  const names = Object.keys(play.takes);
  if (!dir.takes.length) out.push({ rule: "takes", element: "takes", message: `no takes chosen (the play has ${names.join(", ")})` });
  dir.takes.forEach((t, i) => {
    if (!names.includes(t)) out.push({ rule: "takes", element: "takes", message: `take "${t}" isn't in ${dir.play} (${names.join(", ")})` });
    if (dir.takes.indexOf(t) !== i) out.push({ rule: "takes", element: "takes", message: `take "${t}" is in the order twice` });
  });

  const ids = new Set(play.start.players.map((x) => x.id));
  const seen = new Set<string>();
  const limits: Record<string, number> = {};
  for (const n of dir.notes) {
    const el = n.id;
    if (seen.has(n.id)) out.push({ rule: "notes", element: el, message: `two notes are "${n.id}"` });
    seen.add(n.id);
    if (!n.text.trim()) out.push({ rule: "notes", element: el, message: "no words: what happens and why" });
    if (!names.includes(n.take)) {
      out.push({ rule: "notes", element: el, message: `on take "${n.take}", which isn't in ${dir.play}` });
    } else {
      if (!dir.takes.includes(n.take)) out.push({ rule: "notes", element: el, message: `on take "${n.take}", which the reel doesn't use`, warning: true });
      const lim = (limits[n.take] ??= noteLimit(play, n.take));
      if (n.at > lim + 1e-6) out.push({ rule: "notes", element: el, message: `at ${n.at.toFixed(2)} s, after the take "${n.take}" (${lim.toFixed(2)} s with the tail)` });
    }
    const types = new Set<string>();
    for (const t of n.tags ?? []) {
      if (types.has(t.type)) out.push({ rule: "notes", element: el, message: `the ${t.type} tag twice` });
      types.add(t.type);
      if ("player" in t && !ids.has(t.player)) out.push({ rule: "notes", element: el, message: `${tagLabel(t)}: player ${t.player} isn't in the play` });
    }
    if (types.has("closeup") && types.has("wide")) out.push({ rule: "notes", element: el, message: "close-up and wide view on one note: pick one" });
  }
  return out;
}

/** The findings as lines for the command and the Studio. */
export function formatDirectorFindings(fs: readonly DirectorFinding[]): string[] {
  return fs.map((f) => `${f.warning ? "!" : "✗"} ${f.rule} · ${f.element}: ${f.message}`);
}
