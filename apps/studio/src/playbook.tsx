import { StrictMode, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react";
import { createRoot } from "react-dom/client";
import { parsePlayFile, type PlayFile, type PlayStartPlayer, type PlayTake } from "@pss/schema";
import {
  SHAPES,
  applyShape,
  ballTicks,
  copyStart,
  deleteBallEvent,
  deleteRun,
  dropTarget,
  emptyHistory,
  mirrorPlay,
  movePathPoint,
  offsideLine,
  playForSave,
  pushHistory,
  recordingToTake,
  redoHistory,
  removePlayPlayer,
  renamePlayPlayer,
  setRunSpeed,
  shiftRun,
  takeLength,
  takeRuns,
  undoHistory,
  type BallGesture,
  type History,
  type MetreSample,
  type ShapeId,
} from "@pss/studio";
import { PAGE, ZONES, compilePlay, takeKind, takeToPlayDef, zoneDef, type PlayFinding } from "../../../packages/cinema/src/index";

/**
 * The Playbook page (docs/pm/specs/playbook-recorder.md, stage 2): Ricco sets the start, records
 * takes by dragging players and the ball, and saves playbook/plays/<topic>/<name>.json; the save
 * runs pnpm check-play and shows its findings. Takes play back through the cinema library's own
 * engine (compilePlay), so what he sees is what a shot list renders.
 *
 * Reel director phase 1 (docs/pm/specs/reel-director.md): a timeline under the pitch (play/pause,
 * scrub, ball-event ticks); edits after recording (drag a path point, shift a run, one run's speed,
 * delete a run or a ball event; Ctrl+Z / Ctrl+Y); quick-start shapes, mirror, copy a start; ghost
 * trails of the other takes and a faint offside line. The edits are pure functions in
 * packages/studio/src/playEdit.ts.
 */

type Spot = [number, number];
const C = { bg: "#0b1726", panel: "#12223a", line: "#1f3554", ink: "#eef3f8", muted: "#8ea3bd", cyan: "#45d6ff", gold: "#ffc81e", red: "#ff4d6d", green: "#4ade80" };
const KIT: Record<string, string> = { home: "#2f8bff", away: "#ff4d6d", keeper: "#ffc81e" };
const W = PAGE.pitch.w, L = PAGE.pitch.l;
const Y = (my: number) => L - my;
const r2 = (v: number) => Math.round(v * 100) / 100;
const today = () => new Date().toISOString().slice(0, 10);
const HIT_PLAYER = 1.8, HIT_BALL = 1.3, OWN_BALL = 2.5;

const blank = (): PlayFile => ({ kind: "play", start: { players: [] }, takes: { wrong: {}, right: {} }, meta: { by: "Ricco", date: today() } });

/** a player's position at the start, and the ball's holder: the nearest player within 2.5 m of it */
const holderOf = (ball: Spot | undefined, at: Record<string, Spot>): string | null => {
  if (!ball) return null;
  let best: { id: string; d: number } | null = null;
  for (const [id, p] of Object.entries(at)) {
    const d = Math.hypot(p[0] - ball[0], p[1] - ball[1]);
    if (d <= OWN_BALL && (!best || d < best.d)) best = { id, d };
  }
  return best?.id ?? null;
};
const footOf = (p: Spot): Spot => [p[0] + 0.5, p[1] + 0.6];

type Drag =
  | { kind: "start-player"; id: string }
  | { kind: "start-ball" }
  | { kind: "rec-player"; id: string; stroke: number; t0: number; dribble: boolean }
  | { kind: "rec-ball"; from: string; t0: number }
  | { kind: "path-point"; player: string; leg: number };

const HIT_POINT = 1.2, HIT_LINE = 0.8, TAIL = 0.6;
const TICK: Record<string, string> = { pass: C.cyan, dribble: C.gold, shot: C.red, touch: "#fff" };
const KIND_COLOUR: Record<string, string> = { wrong: C.red, right: C.green, extra: C.muted };
/** metres from a point to a segment */
const distSeg = (p: Spot, a: Spot, b: Spot) => {
  const dx = b[0] - a[0], dy = b[1] - a[1], L2 = dx * dx + dy * dy || 1;
  const k = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L2));
  return Math.hypot(p[0] - a[0] - k * dx, p[1] - a[1] - k * dy);
};
const pts = (path: Spot[]) => path.map((p) => `${p[0]},${Y(p[1])}`).join(" ");

function App() {
  const [names, setNames] = useState<string[]>([]);
  const [name, setName] = useState("half-space/new-play");
  const [file, setFile] = useState<PlayFile>(blank);
  const [tab, setTab] = useState<string>("start");
  const [sel, setSel] = useState<string | null>(null);
  const [mode, setMode] = useState<"idle" | "rec" | "play">("idle");
  const [live, setLive] = useState<{ at: Record<string, Spot>; ball: Spot | null } | null>(null);
  const [clock, setClock] = useState(0);
  const [newTake, setNewTake] = useState("");
  const [msg, setMsg] = useState("");
  const [check, setCheck] = useState<{ ok: boolean; path?: string; findings: PlayFinding[] } | null>(null);
  const svg = useRef<SVGSVGElement>(null);
  const drag = useRef<Drag | null>(null);
  const rec = useRef<{ t0: number; samples: MetreSample[]; gestures: BallGesture[]; holder: string | null; stroke: number; lastT: number } | null>(null);
  const anim = useRef(0);
  // phase 1: the opened file (an unedited save leaves it as it was), the timeline head, the selection, undo
  const [opened, setOpened] = useState<{ name: string; file: PlayFile } | null>(null);
  const [head, setHead] = useState(0);
  const [selRun, setSelRun] = useState<{ player: string; run: number } | null>(null);
  const [selBall, setSelBall] = useState<number | null>(null);
  const hist = useRef<History<PlayFile>>(emptyHistory());
  const prev = useRef(file);
  const quiet = useRef(false);
  const lastPush = useRef(0);
  const [, setHistTick] = useState(0);

  const loadList = () => fetch("/api/playbook/list").then((r) => r.json()).then(setNames).catch(() => setNames([]));
  useEffect(() => {
    loadList();
  }, []);
  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  // ------------------------------------------------------------ undo / redo
  /** every change of the file is one undo step; a drag is one step; changes within 0.5 s (a slider) are one step */
  const settle = (f: PlayFile) => {
    if (prev.current === f) return;
    const t = performance.now();
    if (t - lastPush.current > 500) hist.current = pushHistory(hist.current, prev.current);
    lastPush.current = t;
    prev.current = f;
    setHistTick((n) => n + 1);
  };
  useEffect(() => {
    if (quiet.current) {
      quiet.current = false;
      prev.current = file;
      return;
    }
    if (!drag.current) settle(file);
  }, [file]);
  const replace = (f: PlayFile, history: History<PlayFile>) => {
    quiet.current = true;
    hist.current = history;
    lastPush.current = 0;
    setFile(f);
    setSelRun(null);
    setSelBall(null);
    setHistTick((n) => n + 1);
  };
  const fileRef = useRef(file);
  fileRef.current = file;
  const modeRef = useRef(mode);
  modeRef.current = mode;
  const doUndo = () => {
    const r = modeRef.current === "idle" && !drag.current ? undoHistory(hist.current, fileRef.current) : null;
    if (r) replace(r.value, r.history);
  };
  const doRedo = () => {
    const r = modeRef.current === "idle" && !drag.current ? redoHistory(hist.current, fileRef.current) : null;
    if (r) replace(r.value, r.history);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey)) return;
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === "INPUT" && (el as HTMLInputElement).type === "text")) return; // the field's own undo
      const k = e.key.toLowerCase();
      if (k === "z" && !e.shiftKey) (e.preventDefault(), doUndo());
      else if (k === "y" || (k === "z" && e.shiftKey)) (e.preventDefault(), doRedo());
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  const startAt = (): Record<string, Spot> => Object.fromEntries(file.start.players.map((p) => [p.id, [p.at[0], p.at[1]] as Spot]));
  const take: PlayTake | undefined = tab === "start" ? undefined : file.takes[tab];
  const setTake = (t: PlayTake) => setFile((f) => ({ ...f, takes: { ...f.takes, [tab]: t } }));
  /** "this player is the point" (the take's focus): toggle a player, or the ball; nothing chosen = no focus (everything counts) */
  const toggleFocus = (what: { player?: string; ball?: true }) => {
    const t = take ?? {};
    const f = t.focus ?? {};
    let players = f.players ?? [];
    let ballOn = f.ball;
    if (what.player) players = players.includes(what.player) ? players.filter((x) => x !== what.player) : [...players, what.player];
    if (what.ball) ballOn = !ballOn || undefined;
    const focus = players.length || ballOn ? { ...(players.length ? { players } : {}), ...(ballOn ? { ball: true } : {}), ...(f.marks ? { marks: true } : {}) } : undefined;
    const { focus: _old, ...rest } = t;
    setTake({ ...rest, ...(focus ? { focus } : {}) });
  };

  // ------------------------------------------------------------ pointer
  const toM = (e: { clientX: number; clientY: number }): Spot => {
    const s = svg.current!, pt = s.createSVGPoint();
    pt.x = e.clientX;
    pt.y = e.clientY;
    const p = pt.matrixTransform(s.getScreenCTM()!.inverse());
    return [r2(Math.max(-2, Math.min(W + 2, p.x))), r2(Math.max(-2, Math.min(L + 2, L - p.y)))];
  };
  const nearest = (at: Spot, where: Record<string, Spot>, within: number) => {
    let best: { id: string; d: number } | null = null;
    for (const [id, p] of Object.entries(where)) {
      const d = Math.hypot(p[0] - at[0], p[1] - at[1]);
      if (d <= within && (!best || d < best.d)) best = { id, d };
    }
    return best?.id ?? null;
  };
  /** the ball is grabbed only when the press is on it and closer to it than to any player (a dribbler's foot is 0.8 m from him) */
  const onBall = (at: Spot, b: Spot | null | undefined, where: Record<string, Spot>) => {
    if (!b) return false;
    const d = Math.hypot(b[0] - at[0], b[1] - at[1]);
    return d <= HIT_BALL && Object.values(where).every((p) => Math.hypot(p[0] - at[0], p[1] - at[1]) > d);
  };
  const now = () => performance.now() - (rec.current?.t0 ?? 0);
  const sample = (id: string, stroke: number, at: Spot) => {
    const r = rec.current!;
    const t = now();
    const last = r.samples[r.samples.length - 1];
    if (last && last.id === id && last.stroke === stroke && t - last.t < 1000 / 60 - 0.5) return;
    r.samples.push({ id, stroke, t, at });
  };

  const down = (e: RPointerEvent<SVGSVGElement>) => {
    if (mode === "play") return;
    const at = toM(e);
    if (tab === "start") {
      if (onBall(at, file.start.ball, startAt())) drag.current = { kind: "start-ball" };
      else {
        const id = nearest(at, startAt(), HIT_PLAYER);
        setSel(id);
        if (id) drag.current = { kind: "start-player", id };
      }
    } else if (mode === "idle") {
      // a path point (drag it), a run's line (select it), else a player (the take's focus)
      let best: { player: string; leg: number; run: number; d: number } | null = null;
      for (const r of runs) {
        const skip = r.path.length - (r.last - r.first + 1); // 1: the path starts where he stood before the run
        for (let i = skip; i < r.path.length; i++) {
          const p = r.path[i]!, d = Math.hypot(p[0] - at[0], p[1] - at[1]);
          if (d <= HIT_POINT && (!best || d < best.d)) best = { player: r.player, leg: r.first + i - skip, run: r.run, d };
        }
      }
      if (best) {
        setSelRun({ player: best.player, run: best.run });
        setSelBall(null);
        drag.current = { kind: "path-point", player: best.player, leg: best.leg };
      } else {
        const line = runs.find((r) => r.path.some((p, i) => i > 0 && distSeg(at, r.path[i - 1]!, p) <= HIT_LINE));
        const id = nearest(at, shown, HIT_PLAYER);
        if (line && !id) {
          setSelRun({ player: line.player, run: line.run });
          setSelBall(null);
          return;
        }
        if (id) toggleFocus({ player: id });
        return;
      }
    } else if (mode === "rec" && live) {
      const r = rec.current!;
      if (live.ball && onBall(at, live.ball, live.at)) {
        const from = r.holder ?? nearest(live.ball, live.at, OWN_BALL);
        if (!from) return setMsg("The ball needs a player next to it to pass it.");
        drag.current = { kind: "rec-ball", from, t0: now() };
      } else {
        const id = nearest(at, live.at, HIT_PLAYER);
        if (!id) return;
        const stroke = r.stroke++;
        drag.current = { kind: "rec-player", id, stroke, t0: now(), dribble: r.holder === id };
        sample(id, stroke, live.at[id]!);
      }
    } else return;
    (e.target as Element).setPointerCapture?.(e.pointerId);
  };
  const move = (e: RPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    if (!d) return;
    const at = toM(e);
    if (d.kind === "start-player")
      setFile((f) => ({ ...f, start: { ...f.start, players: f.start.players.map((p) => (p.id === d.id ? { ...p, at } : p)) } }));
    else if (d.kind === "start-ball") setFile((f) => ({ ...f, start: { ...f.start, ball: at } }));
    else if (d.kind === "path-point") setFile((f) => ({ ...f, takes: { ...f.takes, [tab]: movePathPoint(f.takes[tab]!, d.player, d.leg, at) } }));
    else if (d.kind === "rec-player") {
      sample(d.id, d.stroke, at);
      setLive((l) => (l ? { at: { ...l.at, [d.id]: at }, ball: d.dribble ? footOf(at) : l.ball } : l));
    } else if (d.kind === "rec-ball") setLive((l) => (l ? { ...l, ball: at } : l));
  };
  const up = (e: RPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null;
    if (d && (d.kind === "start-player" || d.kind === "start-ball" || d.kind === "path-point")) settle(fileRef.current);
    if (!d || !live) return;
    const at = toM(e), r = rec.current;
    if (!r) return;
    if (d.kind === "rec-player") {
      sample(d.id, d.stroke, at);
      if (d.dribble) r.gestures.push({ kind: "dribble", by: d.id, t0: d.t0, t1: now() });
    } else if (d.kind === "rec-ball") {
      const players = Object.entries(live.at).map(([id, p]) => ({ id, at: p }));
      const t = dropTarget(at, players, d.from);
      const t1 = Math.max(now(), d.t0 + 200);
      if (t.kind === "shot") {
        r.gestures.push({ kind: "shot", from: d.from, to: t.to, t0: d.t0, t1 });
        r.holder = null;
        setLive((l) => (l ? { ...l, ball: [Math.max(30.6, Math.min(37.4, at[0])), L + 1] } : l));
      } else {
        r.gestures.push({ kind: "pass", from: d.from, to: t.to, t0: d.t0, t1 });
        r.holder = typeof t.to === "string" ? t.to : null;
        setLive((l) => (l ? { ...l, ball: typeof t.to === "string" ? footOf(l.at[t.to as string]!) : at } : l));
      }
    }
  };

  // ------------------------------------------------------------ record / play
  const record = () => {
    cancelAnimationFrame(anim.current);
    const at = startAt();
    const holder = holderOf(file.start.ball, at);
    rec.current = { t0: performance.now(), samples: [], gestures: [], holder, stroke: 0, lastT: 0 };
    setLive({ at, ball: file.start.ball ? (holder ? footOf(at[holder]!) : file.start.ball) : null });
    setMode("rec");
    setHead(0);
    setSelRun(null);
    setSelBall(null);
    setMsg(file.start.ball ? "Recording: drag players; drag the ball onto a player (pass), onto their goal (shot); drag the player on the ball to dribble." : "Recording players only: place the ball in Start to record passes.");
    const tick = () => {
      setClock(now() / 1000);
      anim.current = requestAnimationFrame(tick);
    };
    anim.current = requestAnimationFrame(tick);
  };
  const stop = () => {
    cancelAnimationFrame(anim.current);
    const r = rec.current;
    rec.current = null;
    setMode("idle");
    setLive(null);
    if (!r) return;
    const got = recordingToTake(r.samples, r.gestures);
    setHead(0);
    const old = take ?? {};
    setTake({ ...(old.kind ? { kind: old.kind } : {}), ...(old.speed ? { speed: old.speed } : {}), ...(old.camera ? { camera: old.camera } : {}), ...got });
    setMsg(`Recorded ${Object.keys(got.runs ?? {}).length} player(s) running and ${got.ball?.length ?? 0} ball event(s). Play it back, or record again.`);
  };
  /** the open take, compiled by the cinema library (what a shot list renders) */
  const cp = useMemo(() => {
    if (tab === "start" || !file.takes[tab]) return null;
    try {
      return compilePlay(takeToPlayDef(file, tab));
    } catch {
      return null;
    }
  }, [file, tab]);
  const length = take ? Math.max(cp?.length ?? 0, takeLength(take)) + TAIL : 0;
  const pause = () => {
    cancelAnimationFrame(anim.current);
    setMode("idle");
  };
  const play = () => {
    if (tab === "start") return;
    if (!cp) {
      try {
        compilePlay(takeToPlayDef(file, tab));
      } catch (e) {
        return setMsg((e as Error).message);
      }
      return;
    }
    const from = head >= length - 0.05 ? 0 : head;
    setMode("play");
    const t0 = performance.now();
    const tick = () => {
      const m = from + (performance.now() - t0) / 1000;
      if (m < length) {
        setHead(m);
        anim.current = requestAnimationFrame(tick);
      } else {
        setHead(length);
        setMode("idle");
      }
    };
    anim.current = requestAnimationFrame(tick);
  };
  const scrub = (m: number) => {
    if (mode === "play") pause();
    setHead(Math.max(0, Math.min(length, m)));
  };

  // ------------------------------------------------------------ start editor
  const addPlayer = (team: "home" | "away", keeper = false) => {
    const used = new Set(file.start.players.filter((p) => p.team === team).map((p) => p.number));
    let n = keeper ? 1 : 2;
    while (used.has(n)) n++;
    const id = `${team === "away" ? "t" : ""}${n}`;
    const at: Spot = keeper ? [34, team === "home" ? 3 : 102] : [team === "home" ? 30 : 38, 52.5 + (file.start.players.length % 6) * 2];
    const p: PlayStartPlayer = { id, team, number: n, at, ...(keeper ? { kit: "keeper" as const } : {}) };
    setFile((f) => ({ ...f, start: { ...f.start, players: [...f.start.players, p] } }));
    setSel(id);
  };
  const selected = file.start.players.find((p) => p.id === sel);
  const setNumber = (n: number) => {
    if (!selected || !Number.isInteger(n) || n < 1 || n > 99) return;
    const id = `${selected.team === "away" ? "t" : ""}${n}`;
    if (id !== selected.id && file.start.players.some((p) => p.id === id)) return setMsg(`There is already a ${id}.`);
    setFile((f) => {
      const g = renamePlayPlayer(f, selected.id, id);
      return { ...g, start: { ...g.start, players: g.start.players.map((p) => (p.id === id ? { ...p, number: n } : p)) } };
    });
    setSel(id);
  };

  // ------------------------------------------------------------ files
  const open = (n: string) =>
    fetch(`/api/playbook/file?name=${encodeURIComponent(n)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("not found"))))
      .then((j) => {
        const p = parsePlayFile(j);
        if (!p.ok) throw new Error(p.issues.map((i) => `${i.path}: ${i.message}`).join("; "));
        replace(p.value, emptyHistory());
        setOpened({ name: n, file: p.value });
        setName(n);
        setHead(0);
        setTab("start");
        setCheck(null);
        setMsg(`Opened ${n}.`);
      })
      .catch((e: Error) => setMsg(`Couldn't open ${n}: ${e.message}`));
  const save = () => {
    // unedited: the file as it was opened (the server then leaves it alone); edited: today's date, empty run lists left out
    const out = playForSave(file, opened?.name === name ? opened.file : null, today());
    const p = parsePlayFile(out);
    if (!p.ok) return setMsg(`Not saved: ${p.issues.map((i) => `${i.path}: ${i.message}`).join("; ")}`);
    setMsg("Saving and checking…");
    fetch(`/api/playbook/save?name=${encodeURIComponent(name)}`, { method: "POST", body: JSON.stringify(out) })
      .then(async (r) => (r.ok ? r.json() : Promise.reject(new Error(await r.text()))))
      .then((j) => {
        setCheck(j);
        setOpened({ name, file: out });
        setMsg(`Saved ${j.path}. Use a take in a shot list as "play": "${name}#right".`);
        loadList();
      })
      .catch((e: Error) => setMsg(`Not saved: ${e.message}`));
  };

  // ------------------------------------------------------------ drawing
  // on a take: the players where the timeline's head is (the start at 0)
  const atHead = cp && mode !== "rec" ? { at: Object.fromEntries(cp.ids.map((id) => [id, cp.pos[id]!(head) as Spot])), ball: cp.ball ? (cp.ball.pos(head) as Spot) : null } : null;
  const shown: Record<string, Spot> = live?.at ?? atHead?.at ?? startAt();
  const ball = live ? live.ball : atHead ? atHead.ball : file.start.ball ?? null;
  const zone = file.meta?.zone ? zoneDef(file.meta.zone) : undefined;
  const runs = take ? takeRuns(file, take) : [];
  const selInfo = selRun ? runs.find((r) => r.player === selRun.player && r.run === selRun.run) : undefined;
  const ticks = take ? ballTicks(take) : [];
  const offside = take ? offsideLine(file.start.players, shown) : null;
  /** while recording: the other takes' runs, faint, in their kind's colour */
  const ghosts = mode === "rec" ? Object.entries(file.takes).filter(([n]) => n !== tab).flatMap(([n, t]) => takeRuns(file, t).map((r) => ({ key: `${n}-${r.player}-${r.run}`, colour: KIND_COLOUR[takeKind(n, t)] ?? C.muted, path: r.path }))) : [];
  const editTake = (fn: (t: PlayTake) => PlayTake) => {
    try {
      setTake(fn(take ?? {}));
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  const quickStart = (fn: (f: PlayFile) => PlayFile, said: string) => {
    setFile(fn);
    setSel(null);
    setMsg(said);
  };
  const copyFrom = (n: string) =>
    fetch(`/api/playbook/file?name=${encodeURIComponent(n)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("not found"))))
      .then((j) => {
        const p = parsePlayFile(j);
        if (!p.ok) throw new Error(p.issues.map((i) => `${i.path}: ${i.message}`).join("; "));
        quickStart((f) => copyStart(f, p.value), `Copied the start from ${n}. Ctrl+Z to undo.`);
      })
      .catch((e: Error) => setMsg(`Couldn't copy from ${n}: ${e.message}`));
  const takeNames = Object.keys(file.takes);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(380px, 1fr) 420px", height: "100vh" }}>
      <div style={{ padding: 12, display: "flex", flexDirection: "column", minHeight: 0 }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
          {["start", ...takeNames].map((n) => (
            <button key={n} style={tabBtn(n === tab)} disabled={mode !== "idle"} onClick={() => (setTab(n), setSel(null), setSelRun(null), setSelBall(null), setHead(0))}>
              {n}
              {n !== "start" ? <span style={{ opacity: 0.65 }}> · {takeKind(n, file.takes[n]!)}</span> : null}
            </button>
          ))}
          <input style={{ ...field, width: 90 }} placeholder="new take" value={newTake} onChange={(e) => setNewTake(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, ""))} />
          <button style={btn} disabled={!newTake || !!file.takes[newTake] || newTake === "start"} onClick={() => (setFile((f) => ({ ...f, takes: { ...f.takes, [newTake]: {} } })), setTab(newTake), setNewTake(""))}>
            + take
          </button>
        </div>
        <svg ref={svg} viewBox={`-4 -5 ${W + 8} ${L + 10}`} style={{ flex: 1, minHeight: 0, width: "100%", touchAction: "none", cursor: mode === "rec" ? "crosshair" : "default" }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
          <rect x={-4} y={-5} width={W + 8} height={L + 10} fill="#1d5c32" />
          {zone?.rect ? <rect x={zone.rect[0]} y={Y(zone.rect[3])} width={zone.rect[1] - zone.rect[0]} height={zone.rect[3] - zone.rect[2]} fill={PAGE.colour[zone.colour]} opacity={0.22} /> : null}
          {zone?.poly ? <polygon points={zone.poly.map((p) => `${p[0]},${Y(p[1])}`).join(" ")} fill={PAGE.colour[zone.colour]} opacity={0.22} /> : null}
          {PAGE.laneEdges.map((x) => <line key={x} x1={x} x2={x} y1={0} y2={L} stroke="#fff" strokeWidth={0.12} strokeDasharray="1 1" opacity={0.35} />)}
          {PAGE.thirdLines.map((y) => <line key={y} x1={0} x2={W} y1={Y(y)} y2={Y(y)} stroke="#fff" strokeWidth={0.12} strokeDasharray="1 1" opacity={0.35} />)}
          <g fill="none" stroke="#fff" strokeWidth={0.2} opacity={0.8}>
            <rect x={0} y={0} width={W} height={L} />
            <line x1={0} x2={W} y1={L / 2} y2={L / 2} />
            <circle cx={W / 2} cy={L / 2} r={9.15} />
            {/* our box at the bottom (my 0), theirs at the top (my 105) */}
            {[true, false].map((ours) => (
              <g key={String(ours)}>
                <rect x={13.84} y={ours ? Y(16.5) : 0} width={40.32} height={16.5} />
                <rect x={24.84} y={ours ? Y(5.5) : 0} width={18.32} height={5.5} />
                <rect x={30.34} y={ours ? L : -2} width={7.32} height={2} />
              </g>
            ))}
          </g>
          {offside != null ? <line x1={0} x2={W} y1={Y(offside)} y2={Y(offside)} stroke={C.gold} strokeWidth={0.2} strokeDasharray="1.5 1" opacity={0.45} /> : null}
          {ghosts.map((g) => (g.path.length > 1 ? <polyline key={g.key} points={pts(g.path)} fill="none" stroke={g.colour} strokeWidth={0.35} opacity={0.3} /> : null))}
          {!live
            ? runs.map((r) => {
                const on = selInfo === r;
                const skip = r.path.length - (r.last - r.first + 1);
                return (
                  <g key={`${r.player}-${r.run}`}>
                    {r.path.length > 1 ? <polyline points={pts(r.path)} fill="none" stroke={on ? C.cyan : "#fff"} strokeWidth={on ? 0.4 : 0.25} strokeDasharray="0.8 0.6" opacity={on ? 0.95 : 0.6} /> : null}
                    {mode === "idle" ? r.path.slice(skip).map((p, i) => <circle key={i} cx={p[0]} cy={Y(p[1])} r={on ? 0.6 : 0.4} fill={on ? C.cyan : "#fff"} opacity={on ? 0.95 : 0.55} />) : null}
                  </g>
                );
              })
            : null}
          {file.start.players.map((p) => {
            const at = shown[p.id] ?? (p.at as Spot);
            return (
              <g key={p.id} transform={`translate(${at[0]} ${Y(at[1])})`}>
                {take?.focus?.players?.includes(p.id) ? <circle r={2.2} fill="none" stroke={C.gold} strokeWidth={0.35} /> : null}
                <circle r={1.4} fill={KIT[p.kit ?? p.team]} stroke={sel === p.id && tab === "start" ? "#fff" : "#0b1726"} strokeWidth={0.3} />
                <text y={0.55} textAnchor="middle" fontSize={1.5} fontWeight={700} fill="#0b1726" style={{ pointerEvents: "none", userSelect: "none" }}>
                  {p.number ?? p.id}
                </text>
              </g>
            );
          })}
          {ball ? <circle cx={ball[0]} cy={Y(ball[1])} r={0.75} fill="#fff" stroke="#0b1726" strokeWidth={0.2} /> : null}
        </svg>
        {take ? (
          <div style={{ paddingTop: 8 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {mode === "play" ? <button style={btn} onClick={pause}>❚❚ Pause</button> : <button style={btn} disabled={mode !== "idle"} onClick={play}>▶ Play</button>}
              <div style={{ position: "relative", flex: 1, height: 34 }}>
                {/* the selected run's span, and the ball events as ticks */}
                {selInfo && length ? <div style={{ position: "absolute", left: `${(selInfo.at / (take.speed ?? 1) / length) * 100}%`, width: `${((selInfo.end - selInfo.at) / (take.speed ?? 1) / length) * 100}%`, top: 2, height: 6, background: C.cyan, opacity: 0.5, borderRadius: 3 }} /> : null}
                {length
                  ? ticks.map((t) => (
                      <div
                        key={t.index}
                        title={`${t.type} at ${t.at.toFixed(1)} s`}
                        onClick={() => (setSelBall(t.index), setSelRun(null), scrub(t.at))}
                        style={{ position: "absolute", left: `calc(${(t.at / length) * 100}% - 4px)`, top: 0, width: 8, height: 12, cursor: "pointer", background: TICK[t.type], borderRadius: 2, outline: selBall === t.index ? "2px solid #fff" : "none" }}
                      />
                    ))
                  : null}
                <input type="range" min={0} max={length || 1} step={0.01} value={mode === "rec" ? 0 : Math.min(head, length)} disabled={mode === "rec" || !length} onChange={(e) => scrub(Number(e.target.value))} style={{ position: "absolute", left: 0, right: 0, bottom: 0, width: "100%", margin: 0 }} />
              </div>
              <span style={{ color: C.gold, fontVariantNumeric: "tabular-nums", minWidth: 92, textAlign: "right" }}>{(mode === "rec" ? clock : head).toFixed(1)} s{mode !== "rec" && length ? ` / ${length.toFixed(1)}` : ""}</span>
            </div>
            <div style={{ ...hint, display: "flex", gap: 10 }}>
              {Object.entries(TICK).map(([k, c]) => <span key={k}><span style={{ color: c }}>■</span> {k}</span>)}
              <span><span style={{ color: C.gold }}>- -</span> offside line</span>
            </div>
          </div>
        ) : null}
      </div>

      <aside style={{ background: C.panel, borderLeft: `1px solid ${C.line}`, padding: 16, overflowY: "auto" }}>
        <a href="/" style={{ color: C.muted, textDecoration: "none", fontSize: 13 }}>← Studio</a>
        <h2 style={{ margin: "4px 0 10px", fontSize: 18 }}>Playbook</h2>
        <div style={row}>
          <input style={{ ...field, flex: 1 }} value={name} onChange={(e) => setName(e.target.value.toLowerCase())} placeholder="topic/name" />
          <button style={btnHi} onClick={save} disabled={mode !== "idle"}>Save</button>
          <button style={btn} disabled={mode !== "idle" || !hist.current.past.length} onClick={doUndo} title="Ctrl+Z">↶ Undo</button>
          <button style={btn} disabled={mode !== "idle" || !hist.current.future.length} onClick={doRedo} title="Ctrl+Y">↷ Redo</button>
        </div>
        <div style={row}>
          <select style={{ ...field, flex: 1 }} value="" onChange={(e) => e.target.value && open(e.target.value)}>
            <option value="">Open a play…</option>
            {names.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          <button style={btn} onClick={() => (replace(blank(), emptyHistory()), setOpened(null), setHead(0), setTab("start"), setCheck(null), setMsg("New play."))}>New</button>
        </div>
        <div style={row}>
          <span style={{ color: C.muted }}>Zone</span>
          <select style={{ ...field, flex: 1 }} value={file.meta?.zone ?? ""} onChange={(e) => setFile((f) => ({ ...f, meta: { ...f.meta, zone: e.target.value || undefined } }))}>
            <option value="">(none)</option>
            {ZONES.map((z) => <option key={z.id} value={z.id}>{z.id}</option>)}
          </select>
        </div>
        <hr style={{ borderColor: C.line }} />

        {tab === "start" ? (
          <>
            <h3 style={h3}>Start position</h3>
            <div style={{ ...row, flexWrap: "wrap" }}>
              <button style={btn} onClick={() => addPlayer("home")}>+ Home</button>
              <button style={btn} onClick={() => addPlayer("away")}>+ Away</button>
              <button style={btn} onClick={() => addPlayer("home", true)}>+ Our keeper</button>
              <button style={btn} onClick={() => addPlayer("away", true)}>+ Their keeper</button>
              <button style={btn} onClick={() => setFile((f) => ({ ...f, start: { ...f.start, ball: f.start.ball ? undefined : [34, 52.5] } }))}>{file.start.ball ? "Remove ball" : "+ Ball"}</button>
            </div>
            <p style={hint}>Drag players and the ball. Put the ball within 2.5 m of the player who has it.</p>
            <h3 style={h3}>Quick start</h3>
            <div style={{ ...row, flexWrap: "wrap" }}>
              {(Object.keys(SHAPES) as ShapeId[]).map((k) => (
                <button key={k} style={btn} onClick={() => quickStart((f) => applyShape(f, k), `${SHAPES[k].label} added. Ctrl+Z to undo.`)}>
                  + {SHAPES[k].label}
                </button>
              ))}
              <button style={btn} disabled={!file.start.players.length} onClick={() => quickStart((f) => mirrorPlay(f), "Mirrored left/right (the start and every take). Ctrl+Z to undo.")}>⇆ Mirror</button>
              <select style={field} value="" onChange={(e) => e.target.value && copyFrom(e.target.value)}>
                <option value="">Copy the start from…</option>
                {names.filter((n) => n !== opened?.name).map((n) => <option key={n} value={n}>{n}</option>)}
              </select>
            </div>
            {selected ? (
              <div style={row}>
                <span>{selected.team} {selected.kit === "keeper" ? "keeper" : "player"} · shirt</span>
                <input type="number" style={{ ...field, width: 60 }} value={selected.number ?? ""} onChange={(e) => setNumber(Number(e.target.value))} />
                <span style={{ color: C.muted }}>[{selected.at[0].toFixed(1)}, {selected.at[1].toFixed(1)}]</span>
                <button style={btn} onClick={() => (setFile((f) => removePlayPlayer(f, selected.id)), setSel(null))}>Delete</button>
              </div>
            ) : null}
          </>
        ) : (
          <>
            <h3 style={h3}>Take "{tab}"</h3>
            <div style={row}>
              {mode === "rec" ? <button style={{ ...btnHi, background: C.red }} onClick={stop}>Stop</button> : <button style={btnHi} disabled={mode !== "idle" || !file.start.players.length} onClick={record}>● Record</button>}
              <button style={btn} disabled={mode !== "idle"} onClick={() => setTake({ ...(take?.kind ? { kind: take.kind } : {}) })}>Clear</button>
            </div>
            <div style={row}>
              <span>Speed</span>
              <input type="range" min={0.5} max={2} step={0.05} value={take?.speed ?? 1} disabled={mode !== "idle"} onChange={(e) => setTake({ ...take, speed: Number(e.target.value) === 1 ? undefined : Number(e.target.value) })} />
              <span>{(take?.speed ?? 1).toFixed(2)}×</span>
            </div>
            <div style={row}>
              <span>Kind</span>
              <select style={field} value={take?.kind ?? ""} onChange={(e) => setTake({ ...take, kind: (e.target.value || undefined) as PlayTake["kind"] })}>
                <option value="">from the name ({takeKind(tab, {})})</option>
                <option value="wrong">wrong</option>
                <option value="right">right</option>
                <option value="extra">extra</option>
              </select>
              {tab !== "wrong" && tab !== "right" ? <button style={btn} onClick={() => (setFile((f) => { const t = { ...f.takes }; delete t[tab]; return { ...f, takes: t }; }), setTab("start"))}>Delete take</button> : null}
            </div>
            <div style={{ margin: "8px 0" }}>
              <div>The point of this take <span style={{ color: C.muted }}>(click a player on the pitch, or tick here; none = everyone counts)</span></div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 10, marginTop: 4 }}>
                {file.start.players.map((p) => (
                  <label key={p.id} style={{ cursor: "pointer" }}>
                    <input type="checkbox" checked={!!take?.focus?.players?.includes(p.id)} disabled={mode !== "idle"} onChange={() => toggleFocus({ player: p.id })} /> {p.id}
                  </label>
                ))}
                <label style={{ cursor: "pointer" }}>
                  <input type="checkbox" checked={!!take?.focus?.ball} disabled={mode !== "idle"} onChange={() => toggleFocus({ ball: true })} /> ball
                </label>
              </div>
            </div>
            <h3 style={h3}>Edit the take</h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {runs.map((r) => (
                <button key={`${r.player}-${r.run}`} style={tabBtn(selInfo === r)} disabled={mode !== "idle"} onClick={() => (setSelRun({ player: r.player, run: r.run }), setSelBall(null))}>
                  {r.player}
                  {runs.filter((q) => q.player === r.player).length > 1 ? ` run ${r.run + 1}` : ""} · {r.at.toFixed(1)}-{r.end.toFixed(1)} s
                </button>
              ))}
              {!runs.length ? <span style={hint}>No runs yet: record the take.</span> : null}
            </div>
            {selInfo && selRun ? (
              <div style={{ border: `1px solid ${C.line}`, borderRadius: 6, padding: "4px 8px", margin: "8px 0" }}>
                <div style={row}>
                  <b>{selInfo.player}</b>
                  <span style={{ color: C.muted }}>starts {selInfo.at.toFixed(1)} s, lasts {(selInfo.end - selInfo.at).toFixed(1)} s · drag its points on the pitch</span>
                </div>
                <div style={row}>
                  <span>Start</span>
                  {[-0.5, -0.1, 0.1, 0.5].map((dt) => (
                    <button key={dt} style={btn} disabled={mode !== "idle"} onClick={() => editTake((t) => shiftRun(t, selRun.player, selRun.run, dt))}>
                      {dt < 0 ? `◀ ${-dt}` : `${dt} ▶`}
                    </button>
                  ))}
                </div>
                <div style={row}>
                  <span>Speed</span>
                  <button style={btn} disabled={mode !== "idle"} onClick={() => editTake((t) => setRunSpeed(t, selRun.player, selRun.run, 1 / 1.1))}>slower</button>
                  <button style={btn} disabled={mode !== "idle"} onClick={() => editTake((t) => setRunSpeed(t, selRun.player, selRun.run, 1.1))}>faster</button>
                  <button style={{ ...btn, color: C.red }} disabled={mode !== "idle"} onClick={() => (editTake((t) => deleteRun(t, selRun.player, selRun.run)), setSelRun(null))}>Delete run</button>
                </div>
              </div>
            ) : null}
            {take?.ball?.length ? (
              <div style={{ margin: "8px 0" }}>
                {take.ball.map((e, i) => (
                  <div key={i} style={{ ...row, margin: "2px 0", background: selBall === i ? C.line : "transparent", borderRadius: 4, padding: "0 4px" }}>
                    <span style={{ color: TICK[e.type] }}>■</span>
                    <span style={{ flex: 1, cursor: "pointer" }} onClick={() => (setSelBall(i), setSelRun(null), scrub(e.at / (take.speed ?? 1)))}>
                      {e.type} {"from" in e ? e.from : e.by}
                      {e.type === "pass" && typeof e.to === "string" ? ` → ${e.to}` : ""} · {(e.at / (take.speed ?? 1)).toFixed(1)} s
                    </span>
                    <button style={btn} disabled={mode !== "idle"} onClick={() => (editTake((t) => deleteBallEvent(t, i)), setSelBall(null))}>Delete</button>
                  </div>
                ))}
              </div>
            ) : null}
            <p style={hint}>
              Record restarts from the start. While recording, the other takes show as faint trails. Drag a player to run. Drag the ball onto a player to pass, onto their goal to shoot, onto grass to pass into space. Drag the player who has the ball to dribble. {Object.keys(take?.runs ?? {}).length} player(s) running, {take?.ball?.length ?? 0} ball event(s).
            </p>
          </>
        )}
        {msg ? <p style={{ color: C.cyan, margin: "8px 0" }}>{msg}</p> : null}
        {check ? (
          <div style={{ marginTop: 10 }}>
            <h3 style={h3}>check-play: {check.ok ? <span style={{ color: C.green }}>passes</span> : <span style={{ color: C.red }}>fails</span>}</h3>
            {check.findings.length ? (
              <ul style={{ paddingLeft: 18, margin: 0 }}>
                {check.findings.map((f, i) => (
                  <li key={i} style={{ color: f.warning ? C.gold : C.red, marginBottom: 4 }}>
                    <b>[{f.rule}]</b> {f.take}
                    {f.at != null ? `, ${f.at.toFixed(2)} s` : ""}: {f.element}: <span style={{ color: C.ink }}>{f.message}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p style={{ color: C.green }}>No problems.</p>
            )}
          </div>
        ) : null}
      </aside>
    </div>
  );
}

const field: CSSProperties = { background: C.bg, color: C.ink, border: `1px solid ${C.line}`, borderRadius: 6, padding: "5px 8px" };
const btn: CSSProperties = { ...field, cursor: "pointer" };
const btnHi: CSSProperties = { ...btn, background: C.cyan, color: C.bg, fontWeight: 700, border: "none" };
const tabBtn = (on: boolean): CSSProperties => ({ ...btn, background: on ? C.cyan : C.panel, color: on ? C.bg : C.ink, fontWeight: on ? 700 : 400 });
const row: CSSProperties = { display: "flex", gap: 8, alignItems: "center", margin: "8px 0" };
const h3: CSSProperties = { fontSize: 15, margin: "8px 0" };
const hint: CSSProperties = { color: C.muted, fontSize: 13, margin: "6px 0" };

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
