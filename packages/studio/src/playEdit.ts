/**
 * Editing a recorded play (docs/pm/specs/reel-director.md, phase 1): pure functions on a play file
 * or one of its takes, so the Playbook page's edits are tested here and not only in the UI.
 *
 * A player's legs in a take (`runs[id]`) are grouped into **runs**: legs that follow each other with
 * no pause (one drag while recording). A run is edited as one: shift it, make it faster or slower,
 * delete it; a point of its path is the `to` of one of its legs. Times are the take's action seconds
 * (before the take's `speed`). No runtime imports: the Studio's dev server uses `samePlay` too.
 */
import type { PlayFile, PlayStartPlayer, PlayTake } from "@pss/schema";

import type { Spot } from "./playbook";
type Leg = NonNullable<PlayTake["runs"]>[string][number];
type Ball = NonNullable<PlayTake["ball"]>[number];

/** the page's pitch: 68 m wide, 105 m long; their goal at my 105 */
export const PLAY_PITCH = { w: 68, l: 105 };
/** two legs with a pause shorter than this are the same run */
export const RUN_GAP = 0.05;
/** an edit keeps a player's runs at least this far apart, so they stay separate runs */
export const RUN_KEEP = 0.1;

const r2 = (v: number) => Math.round(v * 100) / 100;
const r3 = (v: number) => Math.round(v * 1000) / 1000;

// ------------------------------------------------------------------ runs

/** A player's runs: [first, last] leg indexes of each, in time order. */
export function runGroups(legs: readonly Leg[]): { first: number; last: number }[] {
  const out: { first: number; last: number }[] = [];
  legs.forEach((l, i) => {
    const prev = legs[i - 1];
    const cur = out[out.length - 1];
    if (cur && prev && l.at - (prev.at + prev.d) < RUN_GAP) cur.last = i;
    else out.push({ first: i, last: i });
  });
  return out;
}

/** Every run of a take, for the page: who, which, when it starts and ends, and its path (from where he stands when it starts). */
export interface RunInfo { player: string; run: number; first: number; last: number; at: number; end: number; path: Spot[] }
export function takeRuns(file: PlayFile, take: PlayTake): RunInfo[] {
  const out: RunInfo[] = [];
  for (const [player, legs] of Object.entries(take.runs ?? {})) {
    const start = file.start.players.find((p) => p.id === player)?.at as Spot | undefined;
    runGroups(legs).forEach((g, run) => {
      const from = (g.first > 0 ? legs[g.first - 1]!.to : start) as Spot | undefined;
      const path = legs.slice(g.first, g.last + 1).map((l) => l.to as Spot);
      out.push({ player, run, first: g.first, last: g.last, at: legs[g.first]!.at, end: legs[g.last]!.at + legs[g.last]!.d, path: from ? [from, ...path] : path });
    });
  }
  return out;
}

const withLegs = (take: PlayTake, player: string, legs: Leg[]): PlayTake => {
  const runs = { ...(take.runs ?? {}) };
  if (legs.length) runs[player] = legs;
  else delete runs[player];
  const { runs: _old, ...rest } = take;
  return Object.keys(runs).length ? { ...rest, runs } : rest;
};
const groupOf = (take: PlayTake, player: string, run: number) => {
  const legs = take.runs?.[player];
  const groups = legs ? runGroups(legs) : [];
  const g = groups[run];
  if (!legs || !g) throw new Error(`player ${player} has no run ${run + 1}`);
  return { legs, groups, g };
};

/** Move one point of a player's path: the end of leg `leg` (an index into runs[player]). */
export function movePathPoint(take: PlayTake, player: string, leg: number, to: Spot): PlayTake {
  const legs = take.runs?.[player];
  if (!legs?.[leg]) throw new Error(`player ${player} has no leg ${leg}`);
  return withLegs(take, player, legs.map((l, i) => (i === leg ? { ...l, to: [r2(to[0]), r2(to[1])] } : l)));
}

/**
 * Start a run `dt` seconds later (negative: earlier). It never starts before 0 nor overlaps the
 * player's run before or after it: the shift stops there.
 */
export function shiftRun(take: PlayTake, player: string, run: number, dt: number): PlayTake {
  const { legs, groups, g } = groupOf(take, player, run);
  const prev = groups[run - 1], next = groups[run + 1];
  const at0 = legs[g.first]!.at, end0 = legs[g.last]!.at + legs[g.last]!.d;
  const lo = prev ? legs[prev.last]!.at + legs[prev.last]!.d + RUN_KEEP - at0 : -at0;
  const hi = next ? legs[next.first]!.at - RUN_KEEP - end0 : Infinity;
  const k = Math.min(hi, Math.max(lo, dt));
  return withLegs(take, player, legs.map((l, i) => (i >= g.first && i <= g.last ? { ...l, at: r3(Math.max(0, l.at + k)) } : l)));
}

/**
 * Make one run `factor` times faster (0.5 = twice as slow): it starts at the same time and every
 * leg lasts d / factor. It never runs into the player's next run: a slow-down stops there.
 */
export function setRunSpeed(take: PlayTake, player: string, run: number, factor: number): PlayTake {
  if (!(factor > 0)) throw new Error("a speed is more than 0");
  const { legs, groups, g } = groupOf(take, player, run);
  const next = groups[run + 1];
  const at0 = legs[g.first]!.at, end0 = legs[g.last]!.at + legs[g.last]!.d;
  const k = next ? Math.max(factor, (end0 - at0) / Math.max(0.01, legs[next.first]!.at - RUN_KEEP - at0)) : factor;
  return withLegs(take, player, legs.map((l, i) => (i >= g.first && i <= g.last ? { ...l, at: r3(at0 + (l.at - at0) / k), d: Math.max(0.01, r3(l.d / k)) } : l)));
}

/** Delete one run of a player (his other runs stay; with none left he stands still). */
export function deleteRun(take: PlayTake, player: string, run: number): PlayTake {
  const { legs, g } = groupOf(take, player, run);
  return withLegs(take, player, legs.filter((_, i) => i < g.first || i > g.last));
}

/** Delete the ball event at `index`. */
export function deleteBallEvent(take: PlayTake, index: number): PlayTake {
  if (!take.ball?.[index]) throw new Error(`no ball event ${index + 1}`);
  const ball = take.ball.filter((_, i) => i !== index);
  const { ball: _old, ...rest } = take;
  return ball.length ? { ...rest, ball } : rest;
}

/** The ball events as timeline ticks, in play seconds (after the take's speed). */
export function ballTicks(take: PlayTake): { index: number; type: Ball["type"]; at: number; end: number }[] {
  const k = take.speed ?? 1;
  return (take.ball ?? []).map((e, index) => ({ index, type: e.type, at: e.at / k, end: (e.at + e.d) / k }));
}

/** When the take ends, in play seconds: its last run or ball event. */
export function takeLength(take: PlayTake): number {
  const k = take.speed ?? 1;
  let end = 0;
  for (const legs of Object.values(take.runs ?? {})) for (const l of legs) end = Math.max(end, l.at + l.d);
  for (const e of take.ball ?? []) end = Math.max(end, e.at + e.d);
  return end / k;
}

// ------------------------------------------------------------------ players

/** Rename a player everywhere: the start, every take's runs, ball events and focus. */
export function renamePlayPlayer(f: PlayFile, from: string, to: string): PlayFile {
  const id = (s: string) => (s === from ? to : s);
  const takes = Object.fromEntries(
    Object.entries(f.takes).map(([n, t]) => [
      n,
      {
        ...t,
        ...(t.runs ? { runs: Object.fromEntries(Object.entries(t.runs).map(([k, v]) => [id(k), v])) } : {}),
        ...(t.ball ? { ball: t.ball.map((e) => ({ ...e, ...("from" in e ? { from: id(e.from) } : {}), ...("by" in e ? { by: id(e.by) } : {}), ...(e.type === "pass" && typeof e.to === "string" ? { to: id(e.to) } : {}) })) } : {}),
        ...(t.focus?.players ? { focus: { ...t.focus, players: t.focus.players.map(id) } } : {}),
      } as PlayTake,
    ]),
  );
  return { ...f, start: { ...f.start, players: f.start.players.map((p) => (p.id === from ? { ...p, id: to } : p)) }, takes };
}

/** Remove a player: from the start, his runs, the ball events he is in, and the focus. */
export function removePlayPlayer(f: PlayFile, id: string): PlayFile {
  const takes = Object.fromEntries(
    Object.entries(f.takes).map(([n, t]) => {
      let out: PlayTake = t;
      if (t.runs?.[id]) out = withLegs(out, id, []);
      if (t.ball) {
        const ball = t.ball.filter((e) => !(("from" in e && e.from === id) || ("by" in e && e.by === id) || (e.type === "pass" && e.to === id)));
        if (ball.length !== t.ball.length) {
          const { ball: _b, ...rest } = out;
          out = ball.length ? { ...rest, ball } : rest;
        }
      }
      if (t.focus?.players?.includes(id)) out = { ...out, focus: { ...t.focus, players: t.focus.players.filter((p) => p !== id) } };
      return [n, out];
    }),
  );
  return { ...f, start: { ...f.start, players: f.start.players.filter((p) => p.id !== id) }, takes };
}

// ------------------------------------------------------------------ quick start

export type ShapeId = "their-back-four" | "their-back-four-and-two" | "our-front-three";
/** The shape presets: where each player stands (their back four on their 18-yard line area, facing down). */
export const SHAPES: Record<ShapeId, { label: string; players: PlayStartPlayer[] }> = (() => {
  const away = (n: number, at: Spot): PlayStartPlayer => ({ id: `t${n}`, team: "away", number: n, at });
  const home = (n: number, at: Spot): PlayStartPlayer => ({ id: String(n), team: "home", number: n, at });
  // they defend the top goal (my 105), so their right back (2) is on our left (small mx)
  const four = [away(2, [12, 80]), away(5, [27, 81]), away(4, [41, 81]), away(3, [56, 80])];
  return {
    "their-back-four": { label: "Their back four", players: four },
    "their-back-four-and-two": { label: "Their back four + 2 midfielders", players: [...four, away(6, [28, 69]), away(8, [40, 69])] },
    "our-front-three": { label: "Our front three", players: [home(11, [12, 76]), home(9, [34, 77]), home(7, [56, 76])] },
  };
})();

/** Put a shape on the start: its players are added; one with the same id moves to the shape's spot. */
export function applyShape(f: PlayFile, shape: ShapeId): PlayFile {
  const add = SHAPES[shape].players;
  const has = new Set(f.start.players.map((p) => p.id));
  const players = [
    ...f.start.players.map((p) => {
      const s = add.find((q) => q.id === p.id);
      return s ? { ...p, at: [...s.at] as Spot } : p;
    }),
    ...add.filter((q) => !has.has(q.id)).map((q) => ({ ...q, at: [...q.at] as Spot })),
  ];
  return { ...f, start: { ...f.start, players } };
}

/** Mirror the play left/right: the start, every take's spots (runs, ball), and the rules' spots. */
export function mirrorPlay(f: PlayFile, w = PLAY_PITCH.w): PlayFile {
  const m = (s: readonly number[]): Spot => [r2(w - s[0]!), s[1]!];
  const off = (s: readonly number[]): Spot => [r2(-s[0]!), s[1]!];
  const who = <T>(v: T): T => (Array.isArray(v) ? (m(v) as T) : v);
  const ball = (e: Ball): Ball => {
    const o = { ...e } as Ball & { to?: unknown; foot?: Spot };
    if (Array.isArray(o.to)) o.to = m(o.to as Spot);
    if (o.foot) o.foot = off(o.foot);
    return o;
  };
  const takes = Object.fromEntries(
    Object.entries(f.takes).map(([n, t]) => [
      n,
      {
        ...t,
        ...(t.runs ? { runs: Object.fromEntries(Object.entries(t.runs).map(([id, legs]) => [id, legs.map((l) => ({ ...l, to: m(l.to) }))])) } : {}),
        ...(t.ball ? { ball: t.ball.map(ball) } : {}),
      } as PlayTake,
    ]),
  );
  const rules = f.rules?.map((r) => {
    const o: Record<string, unknown> = { ...r };
    for (const k of ["from", "to", "a", "b"]) if (k in o) o[k] = who(o[k]);
    if (Array.isArray(o.between)) o.between = (o.between as unknown[]).map(who);
    return o as typeof r;
  });
  return {
    ...f,
    start: { ...f.start, players: f.start.players.map((p) => ({ ...p, at: m(p.at) })), ...(f.start.ball ? { ball: m(f.start.ball) } : {}) },
    takes,
    ...(rules ? { rules } : {}),
  };
}

/** Copy the start (players and ball) from another play; players the takes use who aren't in it are removed from the takes. */
export function copyStart(f: PlayFile, from: PlayFile): PlayFile {
  const ids = new Set(from.start.players.map((p) => p.id));
  let out = f;
  for (const p of f.start.players) if (!ids.has(p.id)) out = removePlayPlayer(out, p.id);
  const start = JSON.parse(JSON.stringify(from.start)) as PlayFile["start"];
  return { ...out, start };
}

// ------------------------------------------------------------------ guides

/**
 * The offside line (a faint guide): the my of their last outfield player (the highest away
 * player who isn't a keeper), never below the halfway line. None without away outfield players.
 */
export function offsideLine(players: readonly Pick<PlayStartPlayer, "id" | "team" | "kit">[], at: Record<string, Spot>): number | null {
  let best: number | null = null;
  for (const p of players) {
    if (p.team !== "away" || p.kit === "keeper") continue;
    const s = at[p.id];
    if (s && (best === null || s[1] > best)) best = s[1];
  }
  return best === null ? null : Math.max(PLAY_PITCH.l / 2, best);
}

// ------------------------------------------------------------------ saving

/** The same play, whatever the order of keys (JSON.parse puts "7" before "9"). */
export function samePlay(a: unknown, b: unknown): boolean {
  const canon = (v: unknown): unknown =>
    Array.isArray(v) ? v.map(canon) : v && typeof v === "object" ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, canon((v as Record<string, unknown>)[k])])) : v;
  return JSON.stringify(canon(a)) === JSON.stringify(canon(b));
}

/**
 * What the page saves: the file as it was opened when nothing changed (no new date), else the
 * file with today's date and its empty run lists left out.
 */
export function playForSave(file: PlayFile, opened: PlayFile | null, date: string): PlayFile {
  if (opened && samePlay(file, opened)) return opened;
  const takes = Object.fromEntries(
    Object.entries(file.takes).map(([n, t]) => {
      if (!t.runs) return [n, t];
      const runs = Object.fromEntries(Object.entries(t.runs).filter(([, v]) => v.length));
      const { runs: _r, ...rest } = t;
      return [n, Object.keys(runs).length ? { ...rest, runs } : rest];
    }),
  );
  return { ...file, takes, meta: { ...file.meta, by: file.meta?.by ?? "Ricco", date } };
}

// ------------------------------------------------------------------ undo / redo

/** Undo history: the states before the present (newest last) and the undone ones (newest last). */
export interface History<T> { past: T[]; future: T[] }
export const HISTORY_MAX = 200;
export const emptyHistory = <T>(): History<T> => ({ past: [], future: [] });
/** An edit happened: `before` is the state it changed. The redo list is dropped. */
export function pushHistory<T>(h: History<T>, before: T): History<T> {
  return { past: [...h.past, before].slice(-HISTORY_MAX), future: [] };
}
export function undoHistory<T>(h: History<T>, present: T): { history: History<T>; value: T } | null {
  const value = h.past[h.past.length - 1];
  if (value === undefined) return null;
  return { history: { past: h.past.slice(0, -1), future: [...h.future, present] }, value };
}
export function redoHistory<T>(h: History<T>, present: T): { history: History<T>; value: T } | null {
  const value = h.future[h.future.length - 1];
  if (value === undefined) return null;
  return { history: { past: [...h.past, present], future: h.future.slice(0, -1) }, value };
}
