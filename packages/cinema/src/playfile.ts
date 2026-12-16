/**
 * Recorded plays (docs/pm/specs/playbook-recorder.md): a play file's take as a cinema play
 * (PlayDef), the shot list's take references inlined as defs, and `pnpm check-play`'s rules.
 * No file access here: the caller passes a loader (scripts/play-io.ts reads playbook/plays/).
 */
import { PLAY_TAKE_REF, parseCinematic, parsePlayFile, type BallEvent, type Cinematic, type PlayDef, type PlayFile, type PlayRule, type PlayTake } from "@pss/schema";
import { compilePlay, type CompiledPlay } from "./play";
import { PAGE, zoneDef, type Pt } from "./page";
import { checkCinematic, type CineCheckOptions } from "./check";
import { checkDrawings, reelDrawings } from "./drawings";

/** The kid-speed limits: a run over RUN_MAX m/s, a pass outside PASS_MIN-PASS_MAX m/s (warnings). */
export const RUN_MAX = 5.5;
export const PASS_MIN = 6;
export const PASS_MAX = 14;
/** a player this close to a lane edge at a key moment: the viewer can't tell his lane */
export const LANE_EDGE_M = 0.5;
/** default width of a passing lane or a cover shadow, metres */
export const LANE_WIDTH_M = 1.5;

export const takeKind = (name: string, take: PlayTake) => take.kind ?? (name === "wrong" || name === "right" ? name : "extra");

/** "half-space/sweet-spot#right" -> { name: "half-space/sweet-spot", take: "right" } */
export function splitTakeRef(ref: string): { name: string; take: string } | undefined {
  if (!PLAY_TAKE_REF.test(ref)) return undefined;
  const i = ref.indexOf("#");
  return { name: ref.slice(0, i), take: ref.slice(i + 1) };
}

/** A take of a play file as a cinema play. "start": everyone at the start spots, no runs. Times are divided by the take's speed. */
export function takeToPlayDef(file: PlayFile, takeName: string): PlayDef {
  const take: PlayTake | undefined = takeName === "start" && !file.takes.start ? {} : file.takes[takeName];
  if (!take) throw new Error(`no take "${takeName}" (${["start", ...Object.keys(file.takes).filter((k) => k !== "start")].join(", ")})`);
  const k = take.speed ?? 1;
  const T = (v: number) => (k === 1 ? v : +(v / k).toFixed(3));
  const ids = new Set(file.start.players.map((p) => p.id));
  for (const id of Object.keys(take.runs ?? {})) if (!ids.has(id)) throw new Error(`take "${takeName}" runs a player "${id}" who is not in the start`);
  const players = file.start.players.map((p) => {
    const runs = take.runs?.[p.id];
    return {
      id: p.id,
      kit: p.kit ?? p.team,
      at: p.at,
      ...(runs?.length ? { runs: k === 1 ? runs : runs.map((r) => ({ ...r, at: T(r.at), d: T(r.d) })) } : {}),
    };
  });
  const ball = take.ball?.map((e): BallEvent => (k === 1 ? e : { ...e, at: T(e.at), d: T(e.d), ...("netFor" in e && e.netFor ? { netFor: T(e.netFor) } : {}) }));
  return { players, ...(ball ? { ball } : {}), ...(take.ballDelay != null ? { ballDelay: take.ballDelay } : {}) };
}

/** Loads a play file by name ("half-space/sweet-spot"): its JSON, or undefined when there is none. */
export type PlayLoader = (name: string) => unknown | undefined;

/**
 * The shot list with every recorded take inlined as a def ("play": "<topic>/<name>#<take>", on a
 * beat or a part), so the compiler, the check and the render see plain plays. A reference that
 * can't be resolved stays as it is and is listed in `problems` (the check reports it too).
 */
export function resolvePlayRefs<T>(raw: T, load: PlayLoader): { list: T; problems: string[] } {
  const problems: string[] = [];
  const r = raw as { beats?: unknown };
  if (!r || typeof r !== "object" || !Array.isArray(r.beats)) return { list: raw, problems };
  const files = new Map<string, PlayFile | null>();
  const fileOf = (name: string): PlayFile | null => {
    if (files.has(name)) return files.get(name)!;
    const json = load(name);
    let f: PlayFile | null = null;
    if (json === undefined) problems.push(`no play file playbook/plays/${name}.json`);
    else {
      const p = parsePlayFile(json);
      if (p.ok) f = p.value;
      else problems.push(`playbook/plays/${name}.json: ${p.issues.map((i) => `${i.path}: ${i.message}`).join("; ")}`);
    }
    files.set(name, f);
    return f;
  };
  /** the take inlined as a def, with its drawings (reel director phase 3): the ref's own pick and labels, else the beat's */
  const inline = (o: Record<string, unknown>, up: { drawings?: unknown; labels?: unknown }): Record<string, unknown> => {
    if (typeof o.play !== "string") return o;
    const ref = splitTakeRef(o.play);
    if (!ref) return o; // the schema names it
    const f = fileOf(ref.name);
    if (!f) return o;
    try {
      const { play: _drop, drawings: pick0, labels: labels0, ...rest } = o;
      const focus = f.takes[ref.take]?.focus;
      const def = takeToPlayDef(f, ref.take);
      const pick = (pick0 ?? up.drawings) as false | (number | string)[] | undefined;
      const labels = ((labels0 ?? up.labels) ?? {}) as Record<string, string>;
      const { draw, problems: dp } = reelDrawings(f, ref.take, pick, labels);
      for (const m of dp) problems.push(`${o.play}: ${m}`);
      return { def, ...(focus ? { focus } : {}), ...rest, ...(draw.length ? { draw } : {}) };
    } catch (e) {
      problems.push(`${o.play}: ${(e as Error).message}`);
      return o;
    }
  };
  const beats = r.beats.map((b) => {
    if (!b || typeof b !== "object" || !("play" in b)) return b;
    const beat = b as Record<string, unknown>;
    let play = beat.play;
    if (typeof play === "string") play = { play };
    if (!play || typeof play !== "object") return b;
    const pl = play as Record<string, unknown>;
    const up = { drawings: pl.drawings ?? beat.drawings, labels: pl.labels ?? beat.labels };
    let p = inline(pl, up);
    if (Array.isArray(p.parts)) {
      const { drawings: _d, labels: _l, ...whole } = p;
      p = { ...whole, parts: p.parts.map((pt) => (pt && typeof pt === "object" ? inline(pt as Record<string, unknown>, up) : pt)) };
    }
    // a single play has no focus of its own: the take's becomes the beat's, unless the beat has one
    const { focus, ...ref } = p as Record<string, unknown> & { focus?: unknown };
    return { ...(focus && !beat.focus ? { focus } : {}), ...beat, play: ref };
  });
  return { list: { ...(raw as object), beats } as T, problems };
}

// ---------------------------------------------------------------- check-play

export type PlayCheckRule = "schema" | "speed" | "pass" | "lane-edge" | "rules" | "safe" | "drawings";
export const PLAY_CHECK_RULES: Record<PlayCheckRule, string> = {
  schema: "the file matches the play-file schema, and every take compiles",
  speed: `every run at kid speed (at most ${RUN_MAX} m/s); a warning`,
  pass: `every pass at ${PASS_MIN}-${PASS_MAX} m/s; a warning`,
  "lane-edge": `no player within ${LANE_EDGE_M} m of a lane edge at a key moment (the start, each strike, each ball arrival, the end); with a focus, only its players`,
  rules: "the right take keeps every rule; each wrong take breaks at least one",
  safe: "every player and the ball (with a focus: the focus) inside the 9:16 social safe area, from the suggested camera",
  drawings: "every drawing on the pitch the whole time it shows, its times inside the take, its players (and recorded run) there, its colour in the palette",
};
export interface PlayFinding {
  rule: PlayCheckRule;
  /** the take ("right"), "start" or "file" */
  take: string;
  /** action seconds */
  at?: number;
  element: string;
  message: string;
  /** a warning Ricco can accept: it doesn't fail the check */
  warning?: boolean;
}
export interface RuleResult { rule: PlayRule; index: number; ok: boolean; why: string }
export interface PlayCheckOptions {
  /** the safe-area check's options (as check-cinematic's); without them the safe area isn't checked */
  safe?: Pick<CineCheckOptions, "profiles" | "textWidth" | "plateWidth" | "stepMs">;
}

const dist = (a: Pt, b: Pt) => Math.hypot(b[0] - a[0], b[1] - a[1]);
/** distance from p to the segment a-b, and where along it (0-1) p's foot falls */
function toSegment(p: Pt, a: Pt, b: Pt): { d: number; k: number } {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy;
  const k = L2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2 : 0;
  const c = Math.max(0, Math.min(1, k));
  return { d: dist(p, [a[0] + c * dx, a[1] + c * dy]), k };
}
function inZone(id: string, p: Pt): boolean | undefined {
  const z = zoneDef(id);
  if (!z) return undefined;
  if (z.rect) return p[0] >= z.rect[0] && p[0] <= z.rect[1] && p[1] >= z.rect[2] && p[1] <= z.rect[3];
  let inside = false;
  const poly = z.poly!;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i]!, [xj, yj] = poly[j]!;
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
const f1 = (n: number) => n.toFixed(1);

/** One take's rules, at their times. */
export function evaluateRules(file: PlayFile, cp: CompiledPlay): RuleResult[] {
  const team = new Map(file.start.players.map((p) => [p.id, p.team] as const));
  return (file.rules ?? []).map((rule, index) => {
    const m = rule.at === "end" ? cp.length : rule.at;
    const where = (w: string | readonly number[]): Pt => {
      if (typeof w !== "string") return [w[0]!, w[1]!];
      if (w === "ball") {
        if (!cp.ball) throw new Error("this take has no ball");
        return cp.ball.pos(m);
      }
      const f = cp.pos[w];
      if (!f) throw new Error(`no player "${w}"`);
      return f(m);
    };
    const name = (w: string | readonly number[]) => (typeof w === "string" ? w : `[${w.join(", ")}]`);
    try {
      switch (rule.type) {
        case "count_in_zone": {
          if (!zoneDef(rule.zone)) throw new Error(`no zone "${rule.zone}"`);
          const ids = cp.ids.filter((id) => team.get(id) === rule.team && inZone(rule.zone, cp.pos[id]!(m)));
          const ok = (rule.min == null || ids.length >= rule.min) && (rule.max == null || ids.length <= rule.max);
          return { rule, index, ok, why: `${ids.length} ${rule.team} in ${rule.zone} (${ids.join(", ") || "none"}); wanted ${rule.min ?? 0}-${rule.max ?? "any"}` };
        }
        case "lane_open": {
          const a = where(rule.from), b = where(rule.to), w = rule.width ?? LANE_WIDTH_M;
          const fromTeam = typeof rule.from === "string" ? team.get(rule.from) : undefined;
          const against = rule.against ?? (fromTeam === "away" ? "home" : "away");
          const inLane = cp.ids.filter((id) => {
            if (team.get(id) !== against || id === rule.to) return false;
            const s = toSegment(cp.pos[id]!(m), a, b);
            return s.k > 0 && s.k < 1 && s.d < w;
          });
          return { rule, index, ok: !inLane.length, why: inLane.length ? `${inLane.join(", ")} within ${w} m of the line ${name(rule.from)} -> ${name(rule.to)}` : `no ${against} player within ${w} m of the line ${name(rule.from)} -> ${name(rule.to)}` };
        }
        case "in_shadow": {
          const a = where(rule.from ?? "ball"), b = where(rule.player), w = rule.width ?? LANE_WIDTH_M;
          const s = toSegment(where(rule.by), a, b);
          const ok = s.k > 0 && s.k < 1 && s.d < w;
          return { rule, index, ok, why: `${rule.by} is ${f1(s.d)} m off the line ${name(rule.from ?? "ball")} -> ${rule.player}${s.k <= 0 || s.k >= 1 ? " and not between them" : ""} (shadow: within ${w} m)` };
        }
        case "gap_width": {
          const d = dist(where(rule.between[0]), where(rule.between[1]));
          const ok = (rule.min == null || d >= rule.min) && (rule.max == null || d <= rule.max);
          return { rule, index, ok, why: `gap ${name(rule.between[0])}-${name(rule.between[1])} ${f1(d)} m; wanted ${rule.min ?? 0}-${rule.max ?? "any"} m` };
        }
        case "min_distance":
        case "max_distance": {
          const d = dist(where(rule.a), where(rule.b));
          const ok = rule.type === "min_distance" ? d >= rule.m : d <= rule.m;
          return { rule, index, ok, why: `${name(rule.a)}-${name(rule.b)} ${f1(d)} m; wanted ${rule.type === "min_distance" ? "at least" : "at most"} ${rule.m} m` };
        }
      }
    } catch (e) {
      return { rule, index, ok: false, why: (e as Error).message };
    }
  });
}

/** The key moments of a take: the start, each strike and arrival of the ball, the end. */
export function keyMoments(def: PlayDef, cp: CompiledPlay): number[] {
  const ts = [0, cp.length, ...(def.ball ?? []).flatMap((e) => [e.at, e.at + e.d])];
  return [...new Set(ts.map((t) => +t.toFixed(3)))].sort((a, b) => a - b);
}

/** `pnpm check-play`'s findings for a play file (raw JSON). */
export function checkPlay(raw: unknown, opts: PlayCheckOptions = {}): PlayFinding[] {
  const out: PlayFinding[] = [];
  const parsed = parsePlayFile(raw);
  if (!parsed.ok) return parsed.issues.map((i) => ({ rule: "schema", take: "file", element: i.path || "(root)", message: i.message }));
  const file = parsed.value;
  const ids = file.start.players.map((p) => p.id);
  for (const id of ids.filter((id, i) => ids.indexOf(id) !== i)) out.push({ rule: "schema", take: "start", element: `player ${id}`, message: "two players have this id" });
  if (file.meta?.zone && !zoneDef(file.meta.zone)) out.push({ rule: "schema", take: "file", element: "meta.zone", message: `no zone "${file.meta.zone}" on the page` });

  const takes: { name: string; def: PlayDef; cp: CompiledPlay }[] = [];
  for (const name of Object.keys(file.takes)) {
    try {
      const def = takeToPlayDef(file, name);
      takes.push({ name, def, cp: compilePlay(def) });
    } catch (e) {
      out.push({ rule: "schema", take: name, element: "take", message: (e as Error).message });
    }
  }

  // lane edges at the start (shared, once), then at each take's key moments for the players who moved
  const startAt = new Map(file.start.players.map((p) => [p.id, p.at as Pt] as const));
  /** the players a take is about: its focus' players (none named: none), or everyone without a focus */
  const about = (name: string): Set<string> | null => {
    const f = file.takes[name]?.focus;
    return f ? new Set(f.players ?? []) : null;
  };
  const edgeAt = (take: string, cp: CompiledPlay, m: number, seen: Set<string>, moved: boolean, only: Set<string> | null) => {
    for (const id of cp.ids) {
      if (only && !only.has(id)) continue;
      const p = cp.pos[id]!(m);
      if (moved && dist(p, startAt.get(id)!) < 0.05) continue;
      for (const e of PAGE.laneEdges) {
        const d = Math.abs(p[0] - e), key = `${id}|${e}|${f1(p[0])}|${f1(p[1])}`;
        if (d >= LANE_EDGE_M || seen.has(key)) continue;
        seen.add(key);
        out.push({ rule: "lane-edge", take, at: m, element: `player ${id}`, message: `at [${f1(p[0])}, ${f1(p[1])}], ${d.toFixed(2)} m from the lane edge at mx ${e}: move him at least ${LANE_EDGE_M} m into one lane` });
      }
    }
  };
  // the start is shared: it counts the players any take is about (everyone, when a take has no focus)
  const starters = takes.map((t) => about(t.name));
  const startOnly = starters.some((x) => x === null) ? null : new Set(starters.flatMap((x) => [...x!]));
  if (takes.length) edgeAt("start", takes[0]!.cp, 0, new Set(), false, startOnly);
  for (const t of takes) {
    const seen = new Set<string>();
    for (const m of keyMoments(t.def, t.cp).filter((m) => m > 0)) edgeAt(t.name, t.cp, m, seen, true, about(t.name));

    // kid speeds (warnings)
    for (const p of t.def.players)
      for (const r of p.runs ?? []) {
        const d = dist(t.cp.pos[p.id]!(r.at), r.to as Pt), v = d / r.d;
        if (v > RUN_MAX + 1e-9) out.push({ rule: "speed", take: t.name, at: r.at, element: `player ${p.id}`, warning: true, message: `runs ${f1(d)} m in ${r.d.toFixed(2)} s = ${v.toFixed(2)} m/s (a kid: at most ${RUN_MAX} m/s)` });
      }
    if (t.cp.ball)
      for (const e of t.def.ball ?? []) {
        if (e.type !== "pass") continue;
        const d = dist(t.cp.ball.pos(e.at), t.cp.ball.pos(e.at + e.d)), v = d / e.d;
        if (v < PASS_MIN - 1e-9 || v > PASS_MAX + 1e-9)
          out.push({ rule: "pass", take: t.name, at: e.at, element: `pass ${e.from} -> ${typeof e.to === "string" ? e.to : `[${e.to.join(", ")}]`}`, warning: true, message: `${f1(d)} m in ${e.d.toFixed(2)} s = ${v.toFixed(2)} m/s (a kid's pass: ${PASS_MIN}-${PASS_MAX} m/s)` });
      }
  }

  // drawings (reel director phase 2): on the pitch, inside the take, the players they name exist
  for (const name of Object.keys(file.takes)) {
    const t = file.takes[name]!;
    if (!t.drawings?.length) continue;
    const cp = takes.find((x) => x.name === name)?.cp ?? null;
    for (const f of checkDrawings(file, t, cp)) out.push({ rule: "drawings", take: name, ...f });
  }

  // rules: the right take keeps them all, each wrong take breaks at least one
  if (file.rules?.length) {
    for (const t of takes) {
      const kind = takeKind(t.name, file.takes[t.name]!);
      if (kind === "extra") continue;
      const res = evaluateRules(file, t.cp);
      if (kind === "right")
        for (const r of res.filter((x) => !x.ok))
          out.push({ rule: "rules", take: t.name, at: r.rule.at === "end" ? t.cp.length : r.rule.at, element: `rule ${r.index + 1} (${r.rule.type})`, message: `the right take must keep it: ${r.why}${r.rule.note ? ` (${r.rule.note})` : ""}` });
      if (kind === "wrong" && res.every((x) => x.ok))
        out.push({ rule: "rules", take: t.name, element: "rules", message: `the wrong take keeps every rule: it must break at least one (${res.map((r) => `${r.index + 1}: ${r.why}`).join("; ")})` });
    }
    if (!takes.some((t) => takeKind(t.name, file.takes[t.name]!) === "right")) out.push({ rule: "rules", take: "file", element: "takes", message: "rules but no right take to keep them" });
  }

  // the safe area from the suggested camera: the same check as check-cinematic, on a one-beat reel per take
  if (opts.safe)
    for (const t of takes) {
      const cam = file.takes[t.name]!.camera ?? file.camera;
      if (!cam) continue;
      const d = +(t.cp.length + 1).toFixed(2);
      const list: Cinematic = {
        kind: "cinematic", id: "check-play", series: "pitch-map", page: "playbook/pitch-map.md", copy: "copy.json", excerpt: true,
        beats: [{ id: t.name.slice(0, 32).replace(/^[^a-z0-9]/, "t"), d, shot: { type: "hold", poses: [{ ...cam, at: 0, hold: true }] }, play: { def: t.def, at: 0.3, show: 0, hide: d }, ...(file.takes[t.name]!.focus ? { focus: file.takes[t.name]!.focus } : {}) }],
      };
      const p = parseCinematic(list);
      if (!p.ok) {
        out.push({ rule: "schema", take: t.name, element: "camera", message: p.issues.map((i) => `${i.path}: ${i.message}`).join("; ") });
        continue;
      }
      for (const f of checkCinematic(p.value, { copy: {}, voiceSeconds: () => undefined, langs: ["en"], ...opts.safe }))
        out.push({ rule: f.rule === "safe" ? "safe" : "schema", take: t.name, ...(f.from != null ? { at: +Math.max(0, f.from - 0.3).toFixed(2) } : {}), element: f.element, message: f.message });
    }
  return out;
}

/** The report: one line per finding. */
export function formatPlayFindings(fs: readonly PlayFinding[]): string[] {
  return fs.map((f) => `${f.warning ? "!" : "✗"} [${f.rule}] ${f.take}${f.at != null ? `, ${f.at.toFixed(2)} s` : ""}: ${f.element}: ${f.message}`);
}
