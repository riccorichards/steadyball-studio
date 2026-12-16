/**
 * Drawings on a recorded take (docs/pm/specs/reel-director.md, phase 2): `takes.<name>.drawings[]`
 * of a play file. Pure functions: the geometry of each kind at a moment (a pinned box, the automatic
 * offside line, a run arrow from the recording, a curved pass line), the edits the Studio makes
 * (add, change, move, delete, copy to another take, set the times) and check-play's checks.
 * The Studio shows them flat; phase 3 renders them from the same geometry.
 * Spots are page metres [mx, my]; drawing times are the take's action seconds (before its speed).
 */
import type { CineDrawing, PlayDrawing, PlayFile, PlayStartPlayer, PlayTake } from "@pss/schema";
import { PAGE, type Pt } from "./page";
import type { CompiledPlay } from "./play";

/** the timeline runs this long after the take's last event, and a drawing may stay until then (play seconds) */
export const DRAW_TAIL = 0.6;
/** two legs with a pause shorter than this are one run (as the Studio's runGroups) */
export const DRAW_RUN_GAP = 0.05;
/** the shortest a drawing lasts, seconds */
export const DRAW_MIN = 0.1;
/** the palette: the reel's accent, red (wrong), green (right), and the zone colour roles */
export const DRAW_COLOURS: readonly string[] = ["accent", "red", "green", ...Object.keys(PAGE.colour)];
export const DRAW_ACCENT = PAGE.colour.pocket;

const r2 = (v: number) => Math.round(v * 100) / 100;
const r3 = (v: number) => Math.round(v * 1000) / 1000;
const add = (a: Pt, b: Pt): Pt => [a[0] + b[0], a[1] + b[1]];

/** A colour name of the palette as a hex ("accent": the reel's accent, cyan by default). */
export function drawColour(c: string | undefined, accent: string = DRAW_ACCENT): string {
  if (!c || c === "accent") return accent;
  if (c === "red") return PAGE.red;
  if (c === "green") return PAGE.green;
  return (PAGE.colour as Record<string, string>)[c] ?? accent;
}

// ---------------------------------------------------------------- geometry

/** The frame of two players: e along a -> b (unit), n its left normal, len the distance (at least 0.01). */
function frame(a: Pt, b: Pt) {
  const dx = b[0] - a[0], dy = b[1] - a[1], len = Math.hypot(dx, dy);
  const e: Pt = len < 1e-6 ? [1, 0] : [dx / len, dy / len];
  return { e, n: [-e[1], e[0]] as Pt, len: Math.max(0.01, len) };
}
/** Page spots as a pinned box's points: [u, v], u = 0 at a and 1 at b, v = metres left of a -> b. */
export function pinPoints(points: readonly Pt[], a: Pt, b: Pt): Pt[] {
  const { e, n, len } = frame(a, b);
  return points.map((p) => {
    const d: Pt = [p[0] - a[0], p[1] - a[1]];
    return [r3((d[0] * e[0] + d[1] * e[1]) / len), r2(d[0] * n[0] + d[1] * n[1])];
  });
}
/** A pinned box's points on the page, with the two players at a and b. */
export function unpinPoints(local: readonly Pt[], a: Pt, b: Pt): Pt[] {
  const { e, n, len } = frame(a, b);
  return local.map(([u, v]) => [a[0] + u * len * e[0] + v * n[0], a[1] + u * len * e[1] + v * n[1]]);
}

/** Their last outfield player's my (the highest away player who isn't a keeper), never below halfway; null without one. */
export function autoOffside(players: readonly Pick<PlayStartPlayer, "id" | "team" | "kit">[], at: Record<string, Pt>): number | null {
  let best: number | null = null;
  for (const p of players) {
    if (p.team !== "away" || p.kit === "keeper") continue;
    const s = at[p.id];
    if (s && (best === null || s[1] > best)) best = s[1];
  }
  return best === null ? null : Math.max(PAGE.pitch.l / 2, best);
}

/** A player's recorded run (1 = his first): its path from where he stood when it started, when it starts and ends, and when he reaches each point of the path (action seconds). */
export function recordedRun(file: PlayFile, take: PlayTake, player: string, run: number): { path: Pt[]; at: number; end: number; times: number[] } | null {
  const legs = take.runs?.[player];
  if (!legs?.length) return null;
  const groups: { first: number; last: number }[] = [];
  legs.forEach((l, i) => {
    const prev = legs[i - 1], cur = groups[groups.length - 1];
    if (cur && prev && l.at - (prev.at + prev.d) < DRAW_RUN_GAP) cur.last = i;
    else groups.push({ first: i, last: i });
  });
  const g = groups[run - 1];
  if (!g) return null;
  const start = g.first > 0 ? legs[g.first - 1]!.to : file.start.players.find((p) => p.id === player)?.at;
  const mine = legs.slice(g.first, g.last + 1);
  const path = mine.map((l) => [l.to[0], l.to[1]] as Pt);
  const times = mine.map((l) => l.at + l.d);
  return { path: start ? [[start[0], start[1]], ...path] : path, at: legs[g.first]!.at, end: legs[g.last]!.at + legs[g.last]!.d, times: start ? [legs[g.first]!.at, ...times] : times };
}

/** A pass line's points: straight (curve 0), or a bend of `curve` metres to the left at its middle. */
export function passPoints(from: Pt, to: Pt, curve = 0, steps = 16): Pt[] {
  if (!curve) return [from, to];
  const { n } = frame(from, to);
  const mid: Pt = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
  const c = add(mid, [n[0] * 2 * curve, n[1] * 2 * curve]); // a quadratic's middle is half way to its control
  return Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, s = 1 - t;
    return [s * s * from[0] + 2 * s * t * c[0] + t * t * to[0], s * s * from[1] + 2 * s * t * c[1] + t * t * to[1]] as Pt;
  });
}

/** A dragged curve as a run arrow's points: one every `gap` metres (the last point kept), at most `max`, rounded to cm. */
export function thinPath(points: readonly Pt[], gap = 1.5, max = 64): Pt[] {
  if (points.length < 2) return points.map((p) => [r2(p[0]), r2(p[1])]);
  const out: Pt[] = [points[0]!];
  for (const p of points.slice(1, -1)) {
    const l = out[out.length - 1]!;
    if (Math.hypot(p[0] - l[0], p[1] - l[1]) >= gap) out.push(p);
  }
  const last = points[points.length - 1]!, l = out[out.length - 1]!;
  if (out.length > 1 && Math.hypot(last[0] - l[0], last[1] - l[1]) < gap / 2) out[out.length - 1] = last;
  else out.push(last);
  const step = Math.ceil(out.length / max);
  const kept = step > 1 ? out.filter((_, i) => i % step === 0 || i === out.length - 1) : out;
  return kept.map((p) => [r2(p[0]), r2(p[1])]);
}

/** A drawing at one moment, as flat geometry. */
export type DrawShape =
  | { type: "box"; points: Pt[] }
  | { type: "offside"; my: number }
  | { type: "run"; points: Pt[] }
  | { type: "pass"; points: Pt[] }
  | { type: "spotlight"; at: Pt; tag?: string }
  | { type: "question"; at: Pt }
  | { type: "label"; at: Pt; text: string };
export interface DrawContext {
  file: PlayFile;
  take: PlayTake;
  /** every player's spot at the moment */
  at: Record<string, Pt>;
}

/** Where a drawing is at a moment; null when it can't be drawn (a player it names isn't there, no away outfield player). */
export function drawingShape(d: PlayDrawing, ctx: DrawContext): DrawShape | null {
  const who = (id: string) => ctx.at[id];
  switch (d.type) {
    case "box": {
      if (!d.pin) return { type: "box", points: d.points.map((p) => [p[0], p[1]] as Pt) };
      const a = who(d.pin[0]), b = who(d.pin[1]);
      return a && b ? { type: "box", points: unpinPoints(d.points as Pt[], a, b) } : null;
    }
    case "offside": {
      const my = d.my ?? autoOffside(ctx.file.start.players, ctx.at);
      return my == null ? null : { type: "offside", my };
    }
    case "run": {
      if (d.points) return { type: "run", points: d.points.map((p) => [p[0], p[1]] as Pt) };
      const r = d.player ? recordedRun(ctx.file, ctx.take, d.player, d.run ?? 1) : null;
      return r && r.path.length > 1 ? { type: "run", points: r.path } : null;
    }
    case "pass": {
      const a = who(d.from);
      return a ? { type: "pass", points: passPoints(a, [d.to[0], d.to[1]], d.curve) } : null;
    }
    case "spotlight": {
      const a = who(d.player);
      if (!a) return null;
      const num = ctx.file.start.players.find((p) => p.id === d.player)?.number;
      return { type: "spotlight", at: a, ...(d.tag ? { tag: String(num ?? d.player) } : {}) };
    }
    case "question": {
      const a = who(d.player);
      return a ? { type: "question", at: a } : null;
    }
    case "label":
      return { type: "label", at: [d.at[0], d.at[1]], text: d.text };
  }
}

/** The spots of a shape that must lie on the pitch. */
export function shapePoints(s: DrawShape): Pt[] {
  if (s.type === "box" || s.type === "run" || s.type === "pass") return s.points;
  if (s.type === "offside") return [[PAGE.pitch.w / 2, s.my]];
  return [s.at];
}

/** The players a drawing names. */
export function drawingPlayers(d: PlayDrawing): string[] {
  if (d.type === "box") return d.pin ? [...d.pin] : [];
  if (d.type === "run") return d.player ? [d.player] : [];
  if (d.type === "pass") return [d.from];
  if (d.type === "spotlight" || d.type === "question") return [d.player];
  return [];
}

// ---------------------------------------------------------------- times

/** When the take's last run or ball event ends, action seconds. */
export function takeEndAction(take: PlayTake): number {
  let end = 0;
  for (const legs of Object.values(take.runs ?? {})) for (const l of legs) end = Math.max(end, l.at + l.d);
  for (const e of take.ball ?? []) end = Math.max(end, e.at + e.d);
  return end;
}
/** The latest a drawing may end, action seconds: the timeline's end (the take's end, or the compiled play's when longer, plus the tail). */
export function drawLimit(take: PlayTake, compiledLength = 0): number {
  const k = take.speed ?? 1;
  return r3((Math.max(compiledLength, takeEndAction(take) / k) + DRAW_TAIL) * k);
}

/** The drawings as timeline bars, in play seconds (after the take's speed). */
export function drawingBars(take: PlayTake): { id: string; type: PlayDrawing["type"]; colour: string; at: number; end: number }[] {
  const k = take.speed ?? 1;
  return (take.drawings ?? []).map((d) => ({ id: d.id, type: d.type, colour: d.colour ?? "accent", at: d.in / k, end: d.out / k }));
}

// ---------------------------------------------------------------- edits

const PREFIX: Record<PlayDrawing["type"], string> = { box: "box", offside: "offside", run: "run", pass: "pass", spotlight: "spot", question: "q", label: "label" };
/** A free id for a new drawing of a type: box1, box2… */
export function newDrawingId(take: PlayTake, type: PlayDrawing["type"]): string {
  const used = new Set((take.drawings ?? []).map((d) => d.id));
  let n = 1;
  while (used.has(`${PREFIX[type]}${n}`)) n++;
  return `${PREFIX[type]}${n}`;
}
const withDrawings = (take: PlayTake, ds: PlayDrawing[]): PlayTake => {
  const { drawings: _old, ...rest } = take;
  return ds.length ? { ...rest, drawings: ds } : rest;
};
const find = (take: PlayTake, id: string) => {
  const d = take.drawings?.find((x) => x.id === id);
  if (!d) throw new Error(`no drawing "${id}"`);
  return d;
};

/** Add a drawing (its id must be free). */
export function addDrawing(take: PlayTake, d: PlayDrawing): PlayTake {
  if (take.drawings?.some((x) => x.id === d.id)) throw new Error(`there is already a drawing "${d.id}"`);
  return withDrawings(take, [...(take.drawings ?? []), d]);
}
/** Change a drawing: the fields in `patch` (undefined removes one); the type and id stay. */
export function updateDrawing(take: PlayTake, id: string, patch: Record<string, unknown>): PlayTake {
  find(take, id);
  return withDrawings(
    take,
    take.drawings!.map((d) => {
      if (d.id !== id) return d;
      const o: Record<string, unknown> = { ...d, ...patch, type: d.type, id: d.id };
      for (const k of Object.keys(o)) if (o[k] === undefined) delete o[k];
      return o as PlayDrawing;
    }),
  );
}
/** Delete a drawing (with none left the take has no drawings field, as before). */
export function deleteDrawing(take: PlayTake, id: string): PlayTake {
  find(take, id);
  return withDrawings(take, take.drawings!.filter((d) => d.id !== id));
}
/** Set when a drawing shows, action seconds: kept inside 0..limit, at least DRAW_MIN long. */
export function setDrawingTimes(take: PlayTake, id: string, inT: number, outT: number, limit = Infinity): PlayTake {
  const lim = Math.max(DRAW_MIN, limit);
  let a = Math.max(0, Math.min(inT, lim - DRAW_MIN));
  let b = Math.min(lim, Math.max(outT, a + DRAW_MIN));
  if (b - a < DRAW_MIN) a = Math.max(0, b - DRAW_MIN);
  return updateDrawing(take, id, { in: r3(a), out: r3(b) });
}
/** Slide a drawing in time by dt seconds, keeping its length, inside 0..limit. */
export function shiftDrawingTimes(take: PlayTake, id: string, dt: number, limit = Infinity): PlayTake {
  const d = find(take, id), len = d.out - d.in;
  const a = Math.max(0, Math.min(d.in + dt, limit - len));
  return updateDrawing(take, id, { in: r3(Math.max(0, a)), out: r3(Math.max(0, a) + len) });
}

/**
 * Move a drawing by `delta` metres on the page. A pinned box moves in its players' frame (pass
 * their spots `at` now); drawings on a player (spotlight, question), the automatic offside line and a
 * recorded run stay where they are; a fixed offside line moves up or down.
 */
export function moveDrawing(d: PlayDrawing, delta: Pt, at: Record<string, Pt> = {}): PlayDrawing {
  const mv = (p: readonly number[]): Pt => [r2(p[0]! + delta[0]), r2(p[1]! + delta[1])];
  switch (d.type) {
    case "box": {
      if (!d.pin) return { ...d, points: d.points.map(mv) };
      const a = at[d.pin[0]], b = at[d.pin[1]];
      if (!a || !b) return d;
      return { ...d, points: pinPoints(unpinPoints(d.points as Pt[], a, b).map(mv), a, b) };
    }
    case "offside":
      return d.my == null ? d : { ...d, my: r2(d.my + delta[1]) };
    case "run":
      return d.points ? { ...d, points: d.points.map(mv) } : d;
    case "pass":
      return { ...d, to: mv(d.to) };
    case "label":
      return { ...d, at: mv(d.at) };
    default:
      return d;
  }
}
/** Move a drawing of a take (see moveDrawing). */
export function moveTakeDrawing(take: PlayTake, id: string, delta: Pt, at: Record<string, Pt> = {}): PlayTake {
  find(take, id);
  return withDrawings(take, take.drawings!.map((d) => (d.id === id ? moveDrawing(d, delta, at) : d)));
}

/** Pin a fixed box between two players (their spots now), or unpin a pinned one (where it is now). */
export function pinBox(d: PlayDrawing, pin: [string, string] | null, at: Record<string, Pt>): PlayDrawing {
  if (d.type !== "box") throw new Error("only a space box can be pinned");
  const now = d.pin ? (at[d.pin[0]] && at[d.pin[1]] ? unpinPoints(d.points as Pt[], at[d.pin[0]]!, at[d.pin[1]]!) : null) : (d.points as Pt[]);
  if (!now) throw new Error(`the players it is pinned to aren't there`);
  const { pin: _old, ...rest } = d;
  if (!pin) return { ...rest, points: now.map((p) => [r2(p[0]), r2(p[1])] as Pt) };
  const a = at[pin[0]], b = at[pin[1]];
  if (!a || !b) throw new Error(`no player ${!a ? pin[0] : pin[1]}`);
  if (pin[0] === pin[1] || Math.hypot(b[0] - a[0], b[1] - a[1]) < 1) throw new Error("pin it between two players at least 1 m apart");
  return { ...rest, pin, points: pinPoints(now, a, b) };
}

/** A run arrow on a player's recorded run (1 = his first), shown while he runs. */
export function runArrowFromRecording(file: PlayFile, take: PlayTake, player: string, run: number, id: string, colour?: string): PlayDrawing {
  const r = recordedRun(file, take, player, run);
  if (!r) throw new Error(`player ${player} has no run ${run}`);
  return { type: "run", id, player, run, in: r3(r.at), out: r3(Math.max(r.end, r.at + DRAW_MIN)), ...(colour ? { colour } : {}) };
}

/**
 * Copy a drawing of one take to another (a new id when its own is taken there); its times are kept
 * inside the other take's limit (action seconds of that take).
 */
export function copyDrawing(file: PlayFile, from: string, id: string, to: string, limit = Infinity): PlayFile {
  const src = file.takes[from], dst = file.takes[to];
  if (!src || !dst) throw new Error(`no take "${!src ? from : to}"`);
  const d = JSON.parse(JSON.stringify(find(src, id))) as PlayDrawing;
  const nid = dst.drawings?.some((x) => x.id === d.id) ? newDrawingId(dst, d.type) : d.id;
  const len = Math.min(d.out - d.in, Math.max(DRAW_MIN, limit));
  const a = Math.max(0, Math.min(d.in, limit - len));
  const copy = { ...d, id: nid, in: r3(a), out: r3(a + len) } as PlayDrawing;
  return { ...file, takes: { ...file.takes, [to]: addDrawing(dst, copy) } };
}

// ---------------------------------------------------------------- the reel (phase 3)

/** A label's default copy key: "labels." and its words, lower case, dashed ("sweet spot" -> "labels.sweet-spot"). */
export function labelKey(text: string, id = "label"): string {
  const slug = text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  return `labels.${/^[a-z]/.test(slug) ? slug : `${id}${slug ? `-${slug}` : ""}`}`;
}

/**
 * A take's drawings as a shot list's `draw` (CineDrawing): times in the play's action seconds
 * (divided by the take's speed, as takeToPlayDef's runs), a recorded run as its path and the time he
 * reaches each point, a spotlight's tag as his number, a label's words as a copy key (`labels[id]`,
 * else labelKey), a box's plate as `labels[id]` when given. `pick`: false = none; indexes or ids = only
 * those (an index or id that isn't there is a problem).
 */
export function reelDrawings(
  file: PlayFile,
  takeName: string,
  pick: false | readonly (number | string)[] | undefined,
  labels: Record<string, string> = {},
): { draw: CineDrawing[]; problems: string[] } {
  const take = file.takes[takeName];
  const all = take?.drawings ?? [];
  const problems: string[] = [];
  if (pick === false || !take) return { draw: [], problems };
  let chosen: PlayDrawing[] = all;
  if (pick) {
    chosen = [];
    for (const p of pick) {
      const d = typeof p === "number" ? all[p] : all.find((x) => x.id === p);
      if (!d) problems.push(`take "${takeName}" has no drawing ${typeof p === "number" ? `#${p} (it has ${all.length})` : `"${p}"`}`);
      else if (!chosen.includes(d)) chosen.push(d);
    }
  }
  for (const id of Object.keys(labels))
    if (!chosen.some((d) => d.id === id && (d.type === "label" || d.type === "box"))) problems.push(`labels: "${id}" is no label or space box this beat brings`);
  const k = take.speed ?? 1;
  const T = (v: number) => r3(v / k);
  const draw: CineDrawing[] = [];
  for (const d of chosen) {
    const base = { id: d.id, in: T(d.in), out: T(d.out), ...(d.colour ? { colour: d.colour } : {}) };
    switch (d.type) {
      case "box":
        draw.push({ type: "box", points: d.points.map((p) => [p[0], p[1]] as Pt), ...(d.pin ? { pin: [d.pin[0], d.pin[1]] as [string, string] } : {}), ...(labels[d.id] ? { label: labels[d.id]! } : {}), ...base });
        break;
      case "offside":
        draw.push({ type: "offside", ...(d.my != null ? { my: d.my } : {}), ...base });
        break;
      case "run": {
        if (d.points) {
          draw.push({ type: "run", points: d.points.map((p) => [p[0], p[1]] as Pt), ...base });
          break;
        }
        const r = d.player ? recordedRun(file, take, d.player, d.run ?? 1) : null;
        if (!r || r.path.length < 2) {
          problems.push(`drawing ${d.id}: player ${d.player} has no run ${d.run ?? 1} in take "${takeName}"`);
          break;
        }
        draw.push({ type: "run", points: r.path, player: d.player!, times: r.times.map(T), ...base });
        break;
      }
      case "pass":
        draw.push({ type: "pass", from: d.from, to: [d.to[0], d.to[1]], ...(d.curve ? { curve: d.curve } : {}), ...base });
        break;
      case "spotlight": {
        const num = file.start.players.find((p) => p.id === d.player)?.number;
        draw.push({ type: "spotlight", player: d.player, ...(d.tag ? { tag: String(num ?? d.player).slice(0, 4) } : {}), ...base });
        break;
      }
      case "question":
        draw.push({ type: "question", player: d.player, ...base });
        break;
      case "label":
        draw.push({ type: "label", at: [d.at[0], d.at[1]], text: labels[d.id] ?? labelKey(d.text, d.id), ...base });
        break;
    }
  }
  return { draw, problems };
}

/** How much of a polyline is drawn (0-1 of its length) when its runner stands at `at`, between point i and i + 1. */
export function alongPath(points: readonly Pt[], i: number, at: Pt): number {
  const len = points.slice(1).map((q, j) => Math.hypot(q[0] - points[j]![0], q[1] - points[j]![1]));
  const total = len.reduce((a, b) => a + b, 0);
  if (total < 1e-6) return 1;
  const j = Math.max(0, Math.min(len.length - 1, i));
  const a = points[j]!, b = points[j + 1]!, L = len[j]!;
  const k = L < 1e-6 ? 1 : Math.max(0, Math.min(1, ((at[0] - a[0]) * (b[0] - a[0]) + (at[1] - a[1]) * (b[1] - a[1])) / (L * L)));
  return Math.min(1, (len.slice(0, j).reduce((x, y) => x + y, 0) + k * L) / total);
}

// ---------------------------------------------------------------- check-play

export interface DrawFinding { at?: number; element: string; message: string }
const ON_PITCH = 0.01;
const onPitch = (p: Pt) => p[0] >= -ON_PITCH && p[0] <= PAGE.pitch.w + ON_PITCH && p[1] >= -ON_PITCH && p[1] <= PAGE.pitch.l + ON_PITCH;

/**
 * check-play on a take's drawings: a known colour; the players it names in the start (and a
 * recorded run that exists); in and out inside the take (0 to its end plus the tail); and on the
 * pitch the whole time it shows (sampled every 0.1 s on the compiled take; without one, only the
 * fixed spots). Times in the findings are action seconds.
 */
export function checkDrawings(file: PlayFile, take: PlayTake, cp: CompiledPlay | null): DrawFinding[] {
  const out: DrawFinding[] = [];
  const ids = new Set(file.start.players.map((p) => p.id));
  const k = take.speed ?? 1;
  const limit = drawLimit(take, cp?.length ?? 0);
  for (const d of take.drawings ?? []) {
    const el = `drawing ${d.id} (${d.type})`;
    if (d.colour && !DRAW_COLOURS.includes(d.colour)) out.push({ element: el, message: `colour "${d.colour}" isn't in the palette (${DRAW_COLOURS.join(", ")})` });
    const missing = drawingPlayers(d).filter((p) => !ids.has(p));
    for (const p of missing) out.push({ element: el, message: `player ${p} isn't in the start` });
    if (d.type === "box" && d.pin && d.pin[0] === d.pin[1]) out.push({ element: el, message: "pinned between a player and himself" });
    if (d.type === "run" && d.player && !missing.length && !recordedRun(file, take, d.player, d.run ?? 1)) out.push({ element: el, message: `player ${d.player} has no run ${d.run ?? 1} in this take` });
    if (d.out > limit + 1e-6) out.push({ at: d.out, element: el, message: `ends at ${d.out.toFixed(2)} s, after the take (${limit.toFixed(2)} s with the tail)` });
    if (missing.length) continue;
    const times = cp ? Array.from({ length: Math.floor((d.out - d.in) / k / 0.1) + 2 }, (_, i) => Math.min(d.out / k, d.in / k + i * 0.1)) : [0];
    for (const m of times) {
      const at: Record<string, Pt> = cp ? Object.fromEntries(cp.ids.map((id) => [id, cp.pos[id]!(m)])) : Object.fromEntries(file.start.players.map((p) => [p.id, [p.at[0], p.at[1]] as Pt]));
      if (!cp && (d.type === "box" ? !!d.pin : d.type !== "label" && !(d.type === "run" && d.points))) break; // moves with players: needs the compiled take
      const s = drawingShape(d, { file, take, at });
      const off = s ? shapePoints(s).find((p) => !onPitch(p)) : undefined;
      if (off) {
        out.push({ at: r3(m * k), element: el, message: `off the pitch at [${off[0].toFixed(1)}, ${off[1].toFixed(1)}]: keep it inside 0-${PAGE.pitch.w} x 0-${PAGE.pitch.l}` });
        break;
      }
    }
  }
  return out;
}
