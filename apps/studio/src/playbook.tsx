import { StrictMode, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react";
import { createRoot } from "react-dom/client";
import { DIRECTOR_TAG_TYPES, parseDirectorFile, parsePlayFile, type DirectorFile, type DirectorTag, type PlayDrawing, type PlayFile, type PlayStartPlayer, type PlayTake } from "@pss/schema";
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
import {
  DRAW_COLOURS,
  PAGE,
  SERIES,
  ZONES,
  addDrawing,
  addNote,
  addOrderTake,
  compilePlay,
  copyDrawing,
  deleteDrawing,
  deleteNote,
  drawColour,
  drawLimit,
  drawingBars,
  drawingShape,
  moveDrawing,
  moveNote,
  moveOrderTake,
  newDirector,
  newDrawingId,
  pinBox,
  removeOrderTake,
  runArrowFromRecording,
  setDrawingTimes,
  setNoteText,
  setVision,
  shiftDrawingTimes,
  tagLabel,
  takeKind,
  takeNotes,
  takeToPlayDef,
  thinPath,
  toggleTag,
  updateDrawing,
  zoneDef,
  type DirectorFinding,
  type DrawShape,
  type PlayFinding,
} from "../../../packages/cinema/src/index";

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
 *
 * Phase 2: drawing tools on a take (space box, offside line, run arrow, pass line, spotlight, "?",
 * label), each with an in/out bar on the timeline and a palette colour; select, move, delete, copy
 * to another take, undo. Saved as takes.<name>.drawings[]; shown flat here (the cinematic look is
 * phase 3). The geometry and edits are pure functions in packages/cinema/src/drawings.ts.
 *
 * Phase 4: a reel's director file, reels/<id>/director.json (typed or picked under Reel): the vision
 * box, the takes in the reel's order, and timed notes on the timeline with camera tags. One undo
 * history covers the play and the director file; Save writes both (check-play, check-director). The
 * edits and the check are pure functions in packages/cinema/src/director.ts.
 */

type Spot = [number, number];
/** what one undo step restores: the play and the reel's director file */
type Doc = { play: PlayFile; dir: DirectorFile | null };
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
  | { kind: "path-point"; player: string; leg: number }
  | { kind: "draw-rect"; from: Spot; to: Spot }
  | { kind: "draw-run"; points: Spot[] }
  | { kind: "move-draw"; id: string; last: Spot }
  | { kind: "bar" }
  | { kind: "note" };

type Tool = "box" | "shape" | "run" | "pass" | "spotlight" | "question" | "label";
const TOOLS: { id: Tool; label: string; how: string }[] = [
  { id: "box", label: "▭ Space box", how: "drag a rectangle on the pitch" },
  { id: "shape", label: "⬠ Space shape", how: "click the corners; click the first one (or Done) to close" },
  { id: "run", label: "➜ Run arrow", how: "drag a curve on the pitch" },
  { id: "pass", label: "⇢ Pass line", how: "click the passer, then the spot" },
  { id: "spotlight", label: "◎ Spotlight", how: "click a player" },
  { id: "question", label: "? Question", how: "click a player" },
  { id: "label", label: "T Label", how: "type 1-3 words, then click a spot" },
];
const clampPitch = (p: Spot): Spot => [Math.max(0, Math.min(W, p[0])), Math.max(0, Math.min(L, p[1]))];
const inPoly = (p: Spot, poly: Spot[]) => {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!, b = poly[j]!;
    if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
};
/** an arrowhead at the end of a path, metres */
const head3 = (path: Spot[], size = 1.6): string => {
  const b = path[path.length - 1]!, a = path[path.length - 2] ?? b;
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l;
  const p = (x: number, y: number) => `${x},${Y(y)}`;
  return [p(b[0], b[1]), p(b[0] - ux * size - uy * size * 0.55, b[1] - uy * size + ux * size * 0.55), p(b[0] - ux * size + uy * size * 0.55, b[1] - uy * size - ux * size * 0.55)].join(" ");
};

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
  // phase 4: the reel id, the reels there are, its director file (null: no reel open), its check, the selected note
  const [reelId, setReelId] = useState("");
  const [reels, setReels] = useState<string[]>([]);
  const [dir, setDir] = useState<DirectorFile | null>(null);
  const [dirCheck, setDirCheck] = useState<{ ok: boolean; path?: string; findings: DirectorFinding[] } | null>(null);
  const [selNote, setSelNote] = useState<string | null>(null);
  // phase 5: "Make draft reel": its progress, the scripts' output, the result (the MP4 to play)
  const [draft, setDraft] = useState<{ busy: boolean; step: string; log: string; error?: string; check?: boolean; video?: string; mp4?: string; cinematic?: string } | null>(null);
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
  const hist = useRef<History<Doc>>(emptyHistory());
  const prev = useRef<Doc>({ play: file, dir });
  const fileRef = useRef(file);
  fileRef.current = file;
  const dirRef = useRef(dir);
  dirRef.current = dir;
  const quiet = useRef(false);
  const lastPush = useRef(0);
  const [, setHistTick] = useState(0);
  // phase 2: the drawing tool, the selected drawing, the colour for new ones, a shape being clicked, the pass's passer
  const [tool, setTool] = useState<Tool | null>(null);
  const [selDraw, setSelDraw] = useState<string | null>(null);
  const [colour, setColour] = useState("accent");
  const [poly, setPoly] = useState<Spot[]>([]);
  const [passFrom, setPassFrom] = useState<string | null>(null);
  const [labelText, setLabelText] = useState("");
  const [curve, setCurve] = useState(0);
  const [tagOn, setTagOn] = useState(false);
  const [sketch, setSketch] = useState<Drag | null>(null);
  const lane = useRef<HTMLDivElement>(null);

  const loadList = () => fetch("/api/playbook/list").then((r) => r.json()).then(setNames).catch(() => setNames([]));
  const loadReels = () => fetch("/api/playbook/reels").then((r) => r.json()).then(setReels).catch(() => setReels([]));
  useEffect(() => {
    loadList();
    loadReels();
  }, []);
  useEffect(() => () => cancelAnimationFrame(anim.current), []);

  // ------------------------------------------------------------ undo / redo
  /** every change of the play or the director file is one undo step; a drag is one step; changes within 0.5 s (a slider, typing) are one step */
  const settle = () => {
    const now: Doc = { play: fileRef.current, dir: dirRef.current };
    if (prev.current.play === now.play && prev.current.dir === now.dir) return;
    const t = performance.now();
    if (t - lastPush.current > 500) hist.current = pushHistory(hist.current, prev.current);
    lastPush.current = t;
    prev.current = now;
    setHistTick((n) => n + 1);
  };
  useEffect(() => {
    if (quiet.current) {
      quiet.current = false;
      prev.current = { play: file, dir };
      return;
    }
    if (!drag.current) settle();
  }, [file, dir]);
  const replace = (d: Doc, history: History<Doc>) => {
    quiet.current = true;
    hist.current = history;
    lastPush.current = 0;
    setFile(d.play);
    setDir(d.dir);
    setSelRun(null);
    setSelBall(null);
    setHistTick((n) => n + 1);
  };
  const modeRef = useRef(mode);
  modeRef.current = mode;
  /** Delete: the selected drawing; Escape: put the tool down */
  const keyDel = useRef<(() => void) | null>(null);
  const keyEsc = useRef<(() => void) | null>(null);
  const doUndo = () => {
    const r = modeRef.current === "idle" && !drag.current ? undoHistory(hist.current, { play: fileRef.current, dir: dirRef.current }) : null;
    if (r) replace(r.value, r.history);
  };
  const doRedo = () => {
    const r = modeRef.current === "idle" && !drag.current ? redoHistory(hist.current, { play: fileRef.current, dir: dirRef.current }) : null;
    if (r) replace(r.value, r.history);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      const typing = !!el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT");
      if (!typing && (e.key === "Delete" || e.key === "Backspace") && keyDel.current) return e.preventDefault(), keyDel.current();
      if (e.key === "Escape") return keyEsc.current?.();
      if (!(e.ctrlKey || e.metaKey)) return;
      if (el && ((el.tagName === "INPUT" && (el as HTMLInputElement).type === "text") || el.tagName === "TEXTAREA")) return; // the field's own undo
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
    } else if (mode === "idle" && tool) {
      const p = clampPitch(at);
      if (tool === "box") drag.current = { kind: "draw-rect", from: p, to: p };
      else if (tool === "run") drag.current = { kind: "draw-run", points: [p] };
      else if (tool === "shape") {
        if (poly.length >= 3 && Math.hypot(poly[0]![0] - p[0], poly[0]![1] - p[1]) <= HIT_POINT) closePoly();
        else setPoly([...poly, p]);
        return;
      } else if (tool === "pass") {
        if (!passFrom) {
          const id = nearest(at, shown, HIT_PLAYER);
          if (!id) return setMsg("Click the passer first.");
          setPassFrom(id);
          return setMsg(`Pass from ${id}: now click the spot.`);
        }
        addNew({ type: "pass", from: passFrom, to: [r2(p[0]), r2(p[1])], ...(curve ? { curve } : {}) });
        setPassFrom(null);
        return;
      } else if (tool === "spotlight" || tool === "question") {
        const id = nearest(at, shown, HIT_PLAYER);
        if (!id) return setMsg("Click a player.");
        addNew(tool === "spotlight" ? { type: "spotlight", player: id, ...(tagOn ? { tag: true } : {}) } : { type: "question", player: id });
        return;
      } else if (tool === "label") {
        const words = labelText.trim().split(/\s+/).filter(Boolean);
        if (!words.length || words.length > 3) return setMsg("Type the label first: 1-3 words.");
        addNew({ type: "label", at: [r2(p[0]), r2(p[1])], text: words.join(" ").slice(0, 24) });
        return;
      }
      setSketch(drag.current);
    } else if (mode === "idle") {
      // a path point (drag it), a drawing (select it, drag it), a run's line (select it), else a player (the take's focus)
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
        setSelDraw(null);
        drag.current = { kind: "path-point", player: best.player, leg: best.leg };
      } else {
        const line = runs.find((r) => r.path.some((p, i) => i > 0 && distSeg(at, r.path[i - 1]!, p) <= HIT_LINE));
        const id = nearest(at, shown, HIT_PLAYER);
        const hit = hitDrawing(at, false) ?? (!id && !line ? hitDrawing(at, true) : null);
        if (hit) {
          setSelDraw(hit);
          setSelRun(null);
          setSelBall(null);
          drag.current = { kind: "move-draw", id: hit, last: at };
        } else {
          setSelDraw(null);
          if (line && !id) {
            setSelRun({ player: line.player, run: line.run });
            setSelBall(null);
            return;
          }
          if (id) toggleFocus({ player: id });
          return;
        }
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
    else if (d.kind === "draw-rect") setSketch((d.to = clampPitch(at), { ...d }));
    else if (d.kind === "draw-run") {
      const p = clampPitch(at), l = d.points[d.points.length - 1]!;
      if (Math.hypot(p[0] - l[0], p[1] - l[1]) >= 0.3) d.points.push(p);
      setSketch({ ...d, points: [...d.points] });
    } else if (d.kind === "move-draw") {
      const delta: Spot = [at[0] - d.last[0], at[1] - d.last[1]];
      if (!delta[0] && !delta[1]) return;
      d.last = at;
      setFile((f) => {
        const t = f.takes[tab]!, d0 = t.drawings?.find((x) => x.id === d.id);
        const d1 = d0 ? moveDrawing(d0, delta, shown) : d0;
        return !d0 || d1 === d0 ? f : { ...f, takes: { ...f.takes, [tab]: { ...t, drawings: t.drawings!.map((x) => (x === d0 ? d1! : x)) } } };
      });
    }
    else if (d.kind === "rec-player") {
      sample(d.id, d.stroke, at);
      setLive((l) => (l ? { at: { ...l.at, [d.id]: at }, ball: d.dribble ? footOf(at) : l.ball } : l));
    } else if (d.kind === "rec-ball") setLive((l) => (l ? { ...l, ball: at } : l));
  };
  const up = (e: RPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null;
    if (d && (d.kind === "start-player" || d.kind === "start-ball" || d.kind === "path-point" || d.kind === "move-draw")) settle();
    if (d?.kind === "draw-rect") {
      setSketch(null);
      const [x0, x1] = [Math.min(d.from[0], d.to[0]), Math.max(d.from[0], d.to[0])].map(r2) as [number, number];
      const [y0, y1] = [Math.min(d.from[1], d.to[1]), Math.max(d.from[1], d.to[1])].map(r2) as [number, number];
      if (x1 - x0 < 1 || y1 - y0 < 1) return setMsg("Drag a bigger box (at least 1 m each way).");
      return addNew({ type: "box", points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] });
    }
    if (d?.kind === "draw-run") {
      setSketch(null);
      const path = thinPath(d.points);
      const len = path.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - path[i - 1]![0], p[1] - path[i - 1]![1]) : 0), 0);
      if (path.length < 2 || len < 2) return setMsg("Drag a longer arrow (at least 2 m).");
      return addNew({ type: "run", points: path });
    }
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
    setTool(null);
    setSelDraw(null);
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
  const fetchPlay = (n: string) =>
    fetch(`/api/playbook/file?name=${encodeURIComponent(n)}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("not found"))))
      .then((j) => {
        const p = parsePlayFile(j);
        if (!p.ok) throw new Error(p.issues.map((i) => `${i.path}: ${i.message}`).join("; "));
        return p.value;
      });
  /** show a play (and a director file, or none); a fresh undo history */
  const show = (n: string, play: PlayFile, d: DirectorFile | null) => {
    replace({ play, dir: d }, emptyHistory());
    setOpened({ name: n, file: play });
    setName(n);
    setHead(0);
    setTab("start");
    setCheck(null);
    setSelNote(null);
  };
  /** open a play; the open reel stays open only when it is this play's */
  const open = (n: string) =>
    fetchPlay(n)
      .then((play) => {
        const keep = dir && dir.play === n ? dir : null;
        show(n, play, keep);
        if (!keep) setDirCheck(null);
        setMsg(`Opened ${n}.${dir && !keep ? ` The reel ${reelId} is closed (it uses ${dir.play}).` : ""}`);
      })
      .catch((e: Error) => setMsg(`Couldn't open ${n}: ${e.message}`));
  /** open a reel: its director file and its play; with no file yet, a new one for the play on the pitch */
  const openReel = (id: string) => {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) return setMsg("A reel id is small letters, digits and dashes, e.g. half-space-01-sweet-spot.");
    fetch(`/api/playbook/director?id=${encodeURIComponent(id)}`)
      .then(async (r) => (r.status === 404 ? null : r.ok ? r.json() : Promise.reject(new Error(await r.text()))))
      .then(async (j) => {
        setDirCheck(null);
        setDraft(null);
        setReelId(id);
        if (j === null) {
          setDir(newDirector(name, file));
          setSelNote(null);
          return setMsg(`New director file for reel ${id}, on the play ${name}. Fill the vision, add notes on the timeline, then Save (reels/${id}/director.json).`);
        }
        const p = parseDirectorFile(j);
        if (!p.ok) throw new Error(p.issues.map((i) => `${i.path}: ${i.message}`).join("; "));
        show(p.value.play, await fetchPlay(p.value.play), p.value);
        setMsg(`Opened reel ${id} (play ${p.value.play}).`);
      })
      .catch((e: Error) => setMsg(`Couldn't open reel ${id}: ${e.message}`));
  };
  /** save the director file; resolves true when it was written (and its check passes) */
  const saveDirector = (said: string): Promise<boolean> => {
    if (!dir) return Promise.resolve(false);
    const out = dir.play === name ? dir : { ...dir, play: name };
    const p = parseDirectorFile(out);
    if (!p.ok) return (setMsg(`${said} Director file not saved: ${p.issues.map((i) => `${i.path}: ${i.message}`).join("; ")}`), Promise.resolve(false));
    if (out !== dir) setDir(out);
    return fetch(`/api/playbook/director?id=${encodeURIComponent(reelId)}`, { method: "POST", body: JSON.stringify(out) })
      .then(async (r) => (r.ok ? r.json() : Promise.reject(new Error(await r.text()))))
      .then((j) => {
        setDirCheck(j);
        setMsg(`${said} Saved ${j.path}.`);
        loadReels();
        return !!j.ok;
      })
      .catch((e: Error) => (setMsg(`${said} Director file not saved: ${e.message}`), false));
  };
  /** save the play (and the open reel's director file); resolves true when everything was written */
  const save = (): Promise<boolean> => {
    // unedited: the file as it was opened (the server then leaves it alone); edited: today's date, empty run lists left out
    const out = playForSave(file, opened?.name === name ? opened.file : null, today());
    const p = parsePlayFile(out);
    if (!p.ok) return (setMsg(`Not saved: ${p.issues.map((i) => `${i.path}: ${i.message}`).join("; ")}`), Promise.resolve(false));
    setMsg("Saving and checking…");
    return fetch(`/api/playbook/save?name=${encodeURIComponent(name)}`, { method: "POST", body: JSON.stringify(out) })
      .then(async (r) => (r.ok ? r.json() : Promise.reject(new Error(await r.text()))))
      .then((j) => {
        setCheck(j);
        setOpened({ name, file: out });
        const said = `Saved ${j.path}. Use a take in a shot list as "play": "${name}#right".`;
        setMsg(said);
        loadList();
        return dir ? saveDirector(said) : true;
      })
      .catch((e: Error) => (setMsg(`Not saved: ${e.message}`), false));
  };
  /** phase 5: save, then draft-reel, check-cinematic and a fast English render on the server; the MP4 plays on the page */
  const makeDraft = async () => {
    if (!dir || !reelId) return;
    setDraft({ busy: true, step: "Saving the play and the director file…", log: "" });
    if (!(await save())) return setDraft({ busy: false, step: "", log: "", error: "Not saved, or check-director fails: fix what it says (below), then press Make draft reel again." });
    setDraft({ busy: true, step: "Starting…", log: "" });
    let log = "", step = "Starting…";
    try {
      const r = await fetch(`/api/playbook/draft?id=${encodeURIComponent(reelId)}`, { method: "POST" });
      if (!r.ok || !r.body) throw new Error(await r.text());
      const rd = r.body.getReader(), dec = new TextDecoder();
      for (;;) {
        const { done, value } = await rd.read();
        if (done) break;
        log += dec.decode(value, { stream: true });
        const steps = log.match(/^## .*$/gm);
        if (steps) step = steps[steps.length - 1]!.slice(3);
        setDraft({ busy: true, step, log });
      }
      const m = /^@@result (.*)$/m.exec(log);
      if (!m) throw new Error("the server stopped before the end");
      const res = JSON.parse(m[1]!) as { ok: boolean; check?: boolean; error?: string; video?: string; mp4?: string; cinematic?: string };
      setDraft({ busy: false, step: res.ok ? "Done." : "Stopped.", log: log.replace(/^@@result .*$/m, "").trim(), ...res, ...(res.ok ? {} : { error: res.error ?? "Something went wrong (see the output)." }) });
    } catch (e) {
      setDraft({ busy: false, step: "Stopped.", log, error: `Couldn't make the draft: ${(e as Error).message}` });
    }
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

  // ------------------------------------------------------------ drawings (phase 2)
  const k = take?.speed ?? 1;
  /** the latest a drawing may end, action seconds */
  const limitA = take ? drawLimit(take, cp?.length ?? 0) : 0;
  const drawings = take?.drawings ?? [];
  const selD = drawings.find((d) => d.id === selDraw) ?? null;
  /** the drawings showing at the head (and the selected one, faint, when it isn't) */
  const drawn = take && !live
    ? drawings.flatMap((d) => {
        const on = head * k >= d.in - 1e-6 && head * k <= d.out + 1e-6;
        if (!on && d.id !== selDraw) return [];
        const sh = drawingShape(d, { file, take, at: shown });
        return sh ? [{ d, sh, on }] : [];
      })
    : [];
  /** a new drawing: a free id, from the head for 2 s (inside the take), in the chosen colour */
  const addNew = (part: { type: PlayDrawing["type"] } & Record<string, unknown>) => {
    if (!take) return;
    const id = newDrawingId(take, part.type);
    const a = Math.round(Math.min(head * k, Math.max(0, limitA - 0.1)) * 1000) / 1000;
    const d = { ...part, id, in: a, out: Math.round(Math.min(limitA, a + 2 * k) * 1000) / 1000, ...(colour !== "accent" ? { colour } : {}) } as PlayDrawing;
    editTake((t) => addDrawing(t, d));
    setSelDraw(id);
    setSelRun(null);
    setSelBall(null);
    setMsg(`Added ${id}. Drag its bar under the timeline to set when it shows.`);
  };
  const closePoly = () => {
    if (poly.length >= 3) addNew({ type: "box", points: poly.map((p) => [r2(p[0]), r2(p[1])]) });
    setPoly([]);
  };
  const pickTool = (t: Tool | null) => {
    setTool(t);
    setPoly([]);
    setPassFrom(null);
    if (t) setMsg(TOOLS.find((x) => x.id === t)!.how);
  };
  /** a drawing under the pointer: lines, arrows and labels; boxes (inside) only when asked */
  const hitDrawing = (at: Spot, boxes: boolean): string | null => {
    for (const { d, sh } of [...drawn].reverse()) {
      if (sh.type === "run" || sh.type === "pass") {
        if (sh.points.some((p, i) => i > 0 && distSeg(at, sh.points[i - 1]!, p) <= HIT_LINE * 1.3)) return d.id;
      } else if (sh.type === "offside") {
        if (Math.abs(at[1] - sh.my) <= HIT_LINE) return d.id;
      } else if (sh.type === "label") {
        if (Math.abs(at[0] - sh.at[0]) <= sh.text.length * 0.6 + 0.8 && Math.abs(at[1] - sh.at[1]) <= 1.6) return d.id;
      } else if (sh.type === "box" && boxes && inPoly(at, sh.points)) return d.id;
    }
    return null;
  };
  const delDrawing = (id: string) => {
    editTake((t) => deleteDrawing(t, id));
    setSelDraw(null);
  };
  keyDel.current = mode === "idle" && selD ? () => delDrawing(selD.id) : null;
  keyEsc.current = () => (pickTool(null), setSketch(null));
  const editSel = (patch: Record<string, unknown>) => selD && editTake((t) => updateDrawing(t, selD.id, patch));
  const [pinA, setPinA] = useState("");
  const [pinB, setPinB] = useState("");
  const timeLabel = (d: PlayDrawing) => `${(d.in / k).toFixed(1)}-${(d.out / k).toFixed(1)} s`;
  /** drag a drawing's bar: its middle slides it, its ends set in or out; one undo step */
  const barDown = (e: RPointerEvent<HTMLDivElement>, d: PlayDrawing) => {
    if (mode !== "idle" || !take || !lane.current) return;
    e.stopPropagation();
    const el = e.currentTarget, r = el.getBoundingClientRect(), w = lane.current.getBoundingClientRect().width || 1;
    const edge = e.clientX - r.left < 6 ? "in" : r.right - e.clientX < 6 ? "out" : "move";
    const base = take, x0 = e.clientX, perPx = (length / w) * k;
    drag.current = { kind: "bar" };
    setSelDraw(d.id);
    setSelRun(null);
    setSelBall(null);
    el.setPointerCapture(e.pointerId);
    const mv = (ev: PointerEvent) => {
      const dt = (ev.clientX - x0) * perPx;
      const t = edge === "move" ? shiftDrawingTimes(base, d.id, dt, limitA) : edge === "in" ? setDrawingTimes(base, d.id, d.in + dt, d.out, limitA) : setDrawingTimes(base, d.id, d.in, d.out + dt, limitA);
      setFile((f) => ({ ...f, takes: { ...f.takes, [tab]: t } }));
    };
    const end = () => {
      el.removeEventListener("pointermove", mv);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
      drag.current = null;
      setTimeout(() => settle());
    };
    el.addEventListener("pointermove", mv);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  };
  // ------------------------------------------------------------ notes and camera tags (phase 4)
  const notes = take ? takeNotes(dir, tab) : [];
  const selN = notes.find((n) => n.id === selNote) ?? null;
  const editDir = (fn: (d: DirectorFile) => DirectorFile) => {
    try {
      if (dirRef.current) setDir(fn(dirRef.current));
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  const numberOf = (id: string) => String(file.start.players.find((p) => p.id === id)?.number ?? id);
  /** a note on this take at a moment (play seconds), selected, the head there */
  const noteAt = (m: number) => {
    if (!take || mode !== "idle") return;
    if (!dir) return setMsg("Open a reel first (Reel, in the panel): the notes are saved in its director file.");
    const r = addNote(dir, tab, m * k, limitA);
    setDir(r.dir);
    setSelNote(r.id);
    setSelDraw(null);
    scrub(m);
    setMsg(`Note ${r.id} at ${m.toFixed(1)} s: type what happens and why, then pick its camera tags.`);
  };
  const laneDown = (e: RPointerEvent<HTMLDivElement>) => {
    if (mode !== "idle" || !take || !length) return;
    const r = e.currentTarget.getBoundingClientRect();
    noteAt(Math.max(0, Math.min(length, ((e.clientX - r.left) / (r.width || 1)) * length)));
  };
  /** drag a note's marker to move it (one undo step); a click selects it and puts the head there */
  const noteDown = (e: RPointerEvent<HTMLDivElement>, id: string, at: number) => {
    if (mode !== "idle" || !dir || !take) return;
    e.stopPropagation();
    const el = e.currentTarget, w = el.parentElement!.getBoundingClientRect().width || 1;
    const base = dir, x0 = e.clientX, perPx = length / w;
    let moved = false;
    drag.current = { kind: "note" };
    setSelNote(id);
    setSelDraw(null);
    el.setPointerCapture(e.pointerId);
    const mv = (ev: PointerEvent) => {
      if (Math.abs(ev.clientX - x0) < 3 && !moved) return;
      moved = true;
      const d = moveNote(base, id, at + (ev.clientX - x0) * perPx * k, limitA);
      setDir(d);
      setHead(Math.max(0, Math.min(length, d.notes.find((n) => n.id === id)!.at / k)));
    };
    const end = () => {
      el.removeEventListener("pointermove", mv);
      el.removeEventListener("pointerup", end);
      el.removeEventListener("pointercancel", end);
      drag.current = null;
      if (!moved) scrub(at / k);
      setTimeout(() => settle());
    };
    el.addEventListener("pointermove", mv);
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
  };
  const delNote = (id: string) => {
    editDir((d) => deleteNote(d, id));
    setSelNote(null);
  };
  if (!keyDel.current && mode === "idle" && selN) keyDel.current = () => delNote(selN.id);
  const [tagPlayer, setTagPlayer] = useState<Record<string, string>>({});
  const shapeSvg = (key: string, sh: DrawShape, col: string, sel: boolean, faded: boolean) => {
    const op = faded ? 0.35 : 1, sw = sel ? 0.5 : 0.3;
    switch (sh.type) {
      case "box":
        return <polygon key={key} points={pts(sh.points)} fill={col} fillOpacity={0.28} stroke={col} strokeWidth={sw} strokeDasharray={sel ? "1 0.6" : undefined} opacity={op} />;
      case "offside":
        return <line key={key} x1={0} x2={W} y1={Y(sh.my)} y2={Y(sh.my)} stroke={col} strokeWidth={sw + 0.1} opacity={op} />;
      case "run":
      case "pass":
        return (
          <g key={key} opacity={op}>
            <polyline points={pts(sh.points)} fill="none" stroke={col} strokeWidth={sw + 0.15} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={sh.type === "pass" ? "1.2 0.8" : undefined} />
            <polygon points={head3(sh.points)} fill={col} />
          </g>
        );
      case "spotlight":
        return (
          <g key={key} opacity={op} style={{ pointerEvents: "none" }}>
            <circle cx={sh.at[0]} cy={Y(sh.at[1])} r={2.6} fill="none" stroke={col} strokeWidth={sw + 0.1} />
            {sh.tag ? (
              <g>
                <rect x={sh.at[0] + 2} y={Y(sh.at[1]) - 4.4} width={1.2 + sh.tag.length * 1} height={2} rx={0.4} fill={col} />
                <text x={sh.at[0] + 2.6 + sh.tag.length * 0.5} y={Y(sh.at[1]) - 2.9} fontSize={1.5} textAnchor="middle" fontWeight={700} fill={C.bg}>{sh.tag}</text>
              </g>
            ) : null}
          </g>
        );
      case "question":
        return (
          <g key={key} opacity={op} style={{ pointerEvents: "none" }}>
            <circle cx={sh.at[0]} cy={Y(sh.at[1]) - 3.6} r={1.5} fill={col} stroke={sel ? "#fff" : "none"} strokeWidth={0.2} />
            <text x={sh.at[0]} y={Y(sh.at[1]) - 3} fontSize={1.8} textAnchor="middle" fontWeight={800} fill={C.bg}>?</text>
          </g>
        );
      case "label":
        return (
          <g key={key} opacity={op}>
            <rect x={sh.at[0] - sh.text.length * 0.6 - 0.6} y={Y(sh.at[1]) - 1.4} width={sh.text.length * 1.2 + 1.2} height={2.8} rx={0.6} fill={col} stroke={sel ? "#fff" : "none"} strokeWidth={0.2} />
            <text x={sh.at[0]} y={Y(sh.at[1]) + 0.6} fontSize={1.8} textAnchor="middle" fontWeight={700} fill={C.bg}>{sh.text}</text>
          </g>
        );
    }
  };

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(380px, 1fr) 420px", height: "100vh" }}>
      <div style={{ padding: 12, display: "flex", flexDirection: "column", minHeight: 0 }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
          {["start", ...takeNames].map((n) => (
            <button key={n} style={tabBtn(n === tab)} disabled={mode !== "idle"} onClick={() => (setTab(n), setSel(null), setSelRun(null), setSelBall(null), setSelDraw(null), setSelNote(null), pickTool(null), setHead(0))}>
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
          {drawn.filter((x) => !["spotlight", "question", "label"].includes(x.sh.type)).map((x) => shapeSvg(x.d.id, x.sh, drawColour(x.d.colour), x.d.id === selDraw, !x.on))}
          {sketch?.kind === "draw-rect" ? <rect x={Math.min(sketch.from[0], sketch.to[0])} y={Y(Math.max(sketch.from[1], sketch.to[1]))} width={Math.abs(sketch.to[0] - sketch.from[0])} height={Math.abs(sketch.to[1] - sketch.from[1])} fill={drawColour(colour)} fillOpacity={0.2} stroke={drawColour(colour)} strokeWidth={0.3} strokeDasharray="1 0.6" /> : null}
          {sketch?.kind === "draw-run" && sketch.points.length > 1 ? <polyline points={pts(sketch.points)} fill="none" stroke={drawColour(colour)} strokeWidth={0.4} strokeDasharray="1 0.6" /> : null}
          {tool === "shape" && poly.length ? (
            <g>
              <polyline points={pts(poly)} fill="none" stroke={drawColour(colour)} strokeWidth={0.3} strokeDasharray="1 0.6" />
              {poly.map((p, i) => <circle key={i} cx={p[0]} cy={Y(p[1])} r={i === 0 && poly.length >= 3 ? 0.9 : 0.5} fill={drawColour(colour)} />)}
            </g>
          ) : null}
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
          {drawn.filter((x) => ["spotlight", "question", "label"].includes(x.sh.type)).map((x) => shapeSvg(x.d.id, x.sh, drawColour(x.d.colour), x.d.id === selDraw, !x.on))}
          {passFrom && shown[passFrom] ? <circle cx={shown[passFrom]![0]} cy={Y(shown[passFrom]![1])} r={2.2} fill="none" stroke={drawColour(colour)} strokeWidth={0.3} strokeDasharray="0.8 0.5" /> : null}
        </svg>
        {take ? (
          <div style={{ paddingTop: 8 }}>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {mode === "play" ? <button style={{ ...btn, width: 84 }} onClick={pause}>❚❚ Pause</button> : <button style={{ ...btn, width: 84 }} disabled={mode !== "idle"} onClick={play}>▶ Play</button>}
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
              <span style={{ color: C.gold, fontVariantNumeric: "tabular-nums", width: 92, textAlign: "right" }}>{(mode === "rec" ? clock : head).toFixed(1)} s{mode !== "rec" && length ? ` / ${length.toFixed(1)}` : ""}</span>
            </div>
            {drawings.length && length ? (
              <div style={{ display: "flex", gap: 8, marginTop: 4 }}>
                <div style={{ width: 84 }} />
                {/* the drawings' bars: drag the middle to slide, an end to set in or out */}
                <div ref={lane} style={{ position: "relative", flex: 1, height: drawingBars(take).length * 14 }}>
                  {drawingBars(take).map((b, i) => (
                    <div
                      key={b.id}
                      title={`${b.id} (${b.type}) ${b.at.toFixed(1)}-${b.end.toFixed(1)} s: drag to slide, drag an end to set in or out`}
                      onPointerDown={(e) => barDown(e, drawings[i]!)}
                      style={{ position: "absolute", top: i * 14, height: 12, left: `${(b.at / length) * 100}%`, width: `${Math.max(0.5, ((b.end - b.at) / length) * 100)}%`, background: drawColour(b.colour), opacity: b.id === selDraw ? 1 : 0.7, outline: b.id === selDraw ? "2px solid #fff" : "none", borderRadius: 3, cursor: "grab", fontSize: 10, lineHeight: "12px", color: C.bg, paddingLeft: 6, overflow: "hidden", whiteSpace: "nowrap", boxSizing: "border-box", borderLeft: "4px solid rgba(0,0,0,.35)", borderRight: "4px solid rgba(0,0,0,.35)", touchAction: "none" }}
                    >
                      {b.id}
                    </div>
                  ))}
                </div>
                <div style={{ width: 92 }} />
              </div>
            ) : null}
            {length ? (
              <div style={{ display: "flex", gap: 8, marginTop: 4, alignItems: "center" }}>
                <div style={{ width: 84, fontSize: 12, color: C.muted, textAlign: "right" }}>Notes</div>
                {/* the notes lane: click a moment to add a note; drag a marker to move it */}
                <div
                  title={dir ? "click a moment to add a note" : "open a reel to add notes"}
                  onPointerDown={laneDown}
                  style={{ position: "relative", flex: 1, height: 18, background: C.panel, border: `1px dashed ${C.line}`, borderRadius: 4, cursor: dir && mode === "idle" ? "copy" : "default", touchAction: "none" }}
                >
                  {notes.map((n, i) => (
                    <div
                      key={n.id}
                      title={`${n.id} at ${(n.at / k).toFixed(1)} s: ${n.text || "(no words yet)"}${n.tags?.length ? ` [${n.tags.map((t) => tagLabel(t, numberOf)).join(", ")}]` : ""}`}
                      onPointerDown={(e) => noteDown(e, n.id, n.at)}
                      style={{ position: "absolute", top: 1, left: `calc(${(n.at / k / length) * 100}% - 8px)`, width: 16, height: 14, background: C.gold, color: C.bg, borderRadius: 3, fontSize: 10, fontWeight: 700, lineHeight: "14px", textAlign: "center", cursor: "grab", outline: n.id === selNote ? "2px solid #fff" : "none", touchAction: "none" }}
                    >
                      {i + 1}
                    </div>
                  ))}
                </div>
                <div style={{ width: 92 }} />
              </div>
            ) : null}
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
          <button style={btnHi} onClick={() => void save()} disabled={mode !== "idle"}>Save</button>
          <button style={btn} disabled={mode !== "idle" || !hist.current.past.length} onClick={doUndo} title="Ctrl+Z">↶ Undo</button>
          <button style={btn} disabled={mode !== "idle" || !hist.current.future.length} onClick={doRedo} title="Ctrl+Y">↷ Redo</button>
        </div>
        <div style={row}>
          <select style={{ ...field, flex: 1 }} value="" onChange={(e) => e.target.value && open(e.target.value)}>
            <option value="">Open a play…</option>
            {names.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          <button style={btn} onClick={() => (replace({ play: blank(), dir: null }, emptyHistory()), setOpened(null), setHead(0), setTab("start"), setCheck(null), setDirCheck(null), setSelNote(null), setMsg("New play."))}>New</button>
        </div>
        <div style={row}>
          <span style={{ color: C.muted }}>Zone</span>
          <select style={{ ...field, flex: 1 }} value={file.meta?.zone ?? ""} onChange={(e) => setFile((f) => ({ ...f, meta: { ...f.meta, zone: e.target.value || undefined } }))}>
            <option value="">(none)</option>
            {ZONES.map((z) => <option key={z.id} value={z.id}>{z.id}</option>)}
          </select>
        </div>
        <div style={row}>
          <span style={{ color: C.muted }}>Reel</span>
          <input style={{ ...field, flex: 1 }} list="reel-ids" value={reelId} placeholder="reel id, e.g. half-space-02-…" onChange={(e) => setReelId(e.target.value.toLowerCase())} onKeyDown={(e) => e.key === "Enter" && openReel(reelId)} />
          <datalist id="reel-ids">{reels.map((r) => <option key={r} value={r} />)}</datalist>
          <button style={btn} disabled={mode !== "idle" || !reelId} onClick={() => openReel(reelId)}>Open reel</button>
        </div>
        {dir ? (
          <div style={{ border: `1px solid ${C.line}`, borderRadius: 6, padding: "4px 8px", margin: "8px 0" }}>
            <h3 style={h3}>Vision · reels/{reelId}/director.json</h3>
            {([
              ["topic", "Topic (title)", "e.g. The sweet spot"],
              ["learn", "Kids learn", "one sentence"],
              ["hook", "Hook question", "e.g. Where would you run?"],
              ["famous", "Famous player", "optional"],
            ] as const).map(([key, label, ph]) => (
              <div key={key} style={{ ...row, margin: "4px 0" }}>
                <span style={{ width: 104, color: C.muted }}>{label}</span>
                <input style={{ ...field, flex: 1 }} value={dir.vision[key] ?? ""} placeholder={ph} onChange={(e) => editDir((d) => setVision(d, { [key]: e.target.value }))} />
              </div>
            ))}
            <div style={{ ...row, flexWrap: "wrap", margin: "4px 0" }}>
              <span style={{ width: 104, color: C.muted }}>Takes, in order</span>
              {dir.takes.map((t, i) => (
                <span key={t} style={{ display: "inline-flex", gap: 2, alignItems: "center", border: `1px solid ${C.line}`, borderRadius: 6, padding: "0 2px 0 6px" }}>
                  <span style={{ color: file.takes[t] ? KIND_COLOUR[takeKind(t, file.takes[t]!)] : C.red }}>{i + 1}. {t}</span>
                  <button style={{ ...btn, padding: "0 4px" }} disabled={i === 0} onClick={() => editDir((d) => moveOrderTake(d, t, -1))} title="earlier">◀</button>
                  <button style={{ ...btn, padding: "0 4px" }} disabled={i === dir.takes.length - 1} onClick={() => editDir((d) => moveOrderTake(d, t, 1))} title="later">▶</button>
                  <button style={{ ...btn, padding: "0 4px" }} onClick={() => editDir((d) => removeOrderTake(d, t))} title="leave it out">✕</button>
                </span>
              ))}
              {takeNames.some((t) => !dir.takes.includes(t)) ? (
                <select style={field} value="" onChange={(e) => e.target.value && editDir((d) => addOrderTake(d, e.target.value))}>
                  <option value="">+ take…</option>
                  {takeNames.filter((t) => !dir.takes.includes(t)).map((t) => <option key={t} value={t}>{t}</option>)}
                </select>
              ) : null}
            </div>
            <div style={{ ...row, margin: "4px 0" }}>
              <span style={{ width: 104, color: C.muted }}>Series</span>
              <select style={{ ...field, flex: 1 }} value={dir.vision.series ?? ""} onChange={(e) => editDir((d) => setVision(d, { series: (e.target.value || undefined) as DirectorFile["vision"]["series"] }))}>
                <option value="">pitch-map (default)</option>
                {Object.keys(SERIES).filter((k) => k !== "pitch-map").map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
              <span style={{ color: C.muted }}>Accent</span>
              <select style={field} value={dir.vision.accent ?? ""} onChange={(e) => editDir((d) => setVision(d, { accent: e.target.value || undefined }))}>
                <option value="">default</option>
                {Object.keys(PAGE.colour).filter((k) => k !== "red" && k !== "green").map((k) => <option key={k} value={k}>{k}</option>)}
              </select>
            </div>
            <p style={hint}>{dir.notes.length} note(s). Open a take and click a moment on the Notes lane under the timeline. Save writes the play and this file.</p>
            <div style={row}>
              <button style={btnHi} disabled={mode !== "idle" || !!draft?.busy} onClick={() => void makeDraft()}>{draft?.busy ? "Making the draft…" : "Make draft reel"}</button>
              <span style={hint}>Saves, then draft-reel, check-cinematic and a fast English render (no voices, no AI).</span>
            </div>
            {draft ? (
              <div>
                {draft.step ? <p style={{ color: draft.error ? C.red : C.cyan, margin: "4px 0" }}>{draft.step}</p> : null}
                {draft.error ? <p style={{ color: C.red, margin: "4px 0" }}>{draft.error}</p> : null}
                {draft.check === false ? <p style={{ color: C.gold, margin: "4px 0" }}>check-cinematic found problems in the draft (see the output): the render shows it anyway.</p> : null}
                {draft.video ? (
                  <>
                    <video key={draft.video} src={draft.video} controls autoPlay style={{ width: "100%", maxHeight: 640, background: "#000", borderRadius: 6 }} />
                    <p style={hint}>{draft.mp4} · from {draft.cinematic}. Change a note, a tag or the takes, then press Make draft reel again.</p>
                  </>
                ) : null}
                {draft.log ? (
                  <details open={!!draft.error}>
                    <summary style={hint}>Output</summary>
                    <pre style={{ whiteSpace: "pre-wrap", fontSize: 11, maxHeight: 220, overflow: "auto", background: C.bg, padding: 6, margin: 0 }}>{draft.log.split("\n").slice(-60).join("\n")}</pre>
                  </details>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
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
            <h3 style={h3}>Draw</h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {TOOLS.map((t) => (
                <button key={t.id} style={tabBtn(tool === t.id)} disabled={mode !== "idle"} title={t.how} onClick={() => pickTool(tool === t.id ? null : t.id)}>
                  {t.label}
                </button>
              ))}
              <button style={btn} disabled={mode !== "idle"} title="follows their last outfield player" onClick={() => (pickTool(null), addNew({ type: "offside" }))}>
                ⎯ Offside line
              </button>
              <select style={field} value="" disabled={mode !== "idle" || !runs.length} onChange={(e) => {
                const r = runs[Number(e.target.value)];
                if (!r) return;
                editTake((t) => {
                  const id = newDrawingId(t, "run");
                  setSelDraw(id);
                  return addDrawing(t, runArrowFromRecording(file, t, r.player, r.run + 1, id, colour !== "accent" ? colour : undefined));
                });
              }}>
                <option value="">➜ Use this player's run…</option>
                {runs.map((r, i) => <option key={i} value={i}>{r.player}{runs.filter((q) => q.player === r.player).length > 1 ? ` run ${r.run + 1}` : ""}</option>)}
              </select>
            </div>
            {tool === "label" ? <div style={row}><input autoFocus style={{ ...field, flex: 1 }} placeholder="1-3 words, then click a spot" maxLength={24} value={labelText} onChange={(e) => setLabelText(e.target.value)} /></div> : null}
            {tool === "pass" ? (
              <div style={row}>
                {[[0, "straight"], [4, "curve left"], [-4, "curve right"]].map(([v, l]) => <button key={l} style={tabBtn(curve === v)} onClick={() => setCurve(v as number)}>{l}</button>)}
              </div>
            ) : null}
            {tool === "spotlight" ? <label style={{ ...row, cursor: "pointer" }}><input type="checkbox" checked={tagOn} onChange={(e) => setTagOn(e.target.checked)} /> with his number tag</label> : null}
            {tool === "shape" ? <div style={row}><button style={btn} disabled={poly.length < 3} onClick={closePoly}>Done ({poly.length} points)</button><button style={btn} onClick={() => setPoly([])}>Clear</button></div> : null}
            <div style={{ ...row, flexWrap: "wrap", gap: 4 }}>
              <span style={{ color: C.muted }}>Colour</span>
              {DRAW_COLOURS.map((c) => (
                <button
                  key={c}
                  title={c === "red" ? "red: wrong" : c === "green" ? "green: right" : c === "accent" ? "the reel's accent" : `zone colour: ${c}`}
                  onClick={() => (setColour(c), selD ? editSel({ colour: c === "accent" ? undefined : c }) : undefined)}
                  style={{ width: 20, height: 20, borderRadius: 4, cursor: "pointer", background: drawColour(c), border: (selD ? (selD.colour ?? "accent") : colour) === c ? "2px solid #fff" : `1px solid ${C.line}`, padding: 0 }}
                />
              ))}
            </div>
            {drawings.length ? (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {drawings.map((d) => (
                  <button key={d.id} style={tabBtn(d.id === selDraw)} disabled={mode !== "idle"} onClick={() => (setSelDraw(d.id), setSelRun(null), setSelBall(null))}>
                    <span style={{ color: drawColour(d.colour) }}>■</span> {d.id} · {timeLabel(d)}
                  </button>
                ))}
              </div>
            ) : null}
            {selD ? (
              <div style={{ border: `1px solid ${C.line}`, borderRadius: 6, padding: "4px 8px", margin: "8px 0" }}>
                <div style={row}>
                  <b>{selD.id}</b>
                  <span style={{ color: C.muted }}>{selD.type} · shows {timeLabel(selD)} · drag it on the pitch, its bar under the timeline</span>
                </div>
                {selD.type === "box" ? (
                  <div style={row}>
                    {selD.pin ? (
                      <>
                        <span>Pinned between {selD.pin[0]} and {selD.pin[1]}</span>
                        <button style={btn} onClick={() => editTake((t) => ({ ...t, drawings: t.drawings!.map((d) => (d.id === selD.id ? pinBox(d, null, shown) : d)) }))}>Fix on the grass</button>
                      </>
                    ) : (
                      <>
                        <span>Pin between</span>
                        {[[pinA, setPinA], [pinB, setPinB]].map(([v, set], i) => (
                          <select key={i} style={field} value={v as string} onChange={(e) => (set as (s: string) => void)(e.target.value)}>
                            <option value="">player</option>
                            {file.start.players.map((p) => <option key={p.id} value={p.id}>{p.id}</option>)}
                          </select>
                        ))}
                        <button style={btn} disabled={!pinA || !pinB} onClick={() => editTake((t) => ({ ...t, drawings: t.drawings!.map((d) => (d.id === selD.id ? pinBox(d, [pinA, pinB], shown) : d)) }))}>Pin</button>
                      </>
                    )}
                  </div>
                ) : null}
                {selD.type === "offside" ? (
                  <div style={row}>
                    <span>{selD.my == null ? "Follows their last outfield player" : `Fixed at my ${selD.my}`}</span>
                    {selD.my == null ? (
                      <button style={btn} onClick={() => { const sh = drawingShape(selD, { file, take: take!, at: shown }); if (sh?.type === "offside") editSel({ my: r2(sh.my) }); }}>Fix it here</button>
                    ) : (
                      <button style={btn} onClick={() => editSel({ my: undefined })}>Make it automatic</button>
                    )}
                  </div>
                ) : null}
                {selD.type === "run" ? <div style={row}><span>{selD.player ? `On ${selD.player}'s run ${selD.run} (follows the recording)` : "A free curve"}</span></div> : null}
                {selD.type === "pass" ? (
                  <div style={row}>
                    <span>From {selD.from}</span>
                    {[[0, "straight"], [4, "curve left"], [-4, "curve right"]].map(([v, l]) => <button key={l} style={tabBtn((selD.curve ?? 0) === v)} onClick={() => editSel({ curve: v || undefined })}>{l}</button>)}
                  </div>
                ) : null}
                {selD.type === "spotlight" ? <label style={{ ...row, cursor: "pointer" }}><input type="checkbox" checked={!!selD.tag} onChange={(e) => editSel({ tag: e.target.checked || undefined })} /> number tag ({selD.player})</label> : null}
                {selD.type === "question" ? <div style={row}><span>Over {selD.player}</span></div> : null}
                {selD.type === "label" ? (
                  <div style={row}>
                    <input
                      style={{ ...field, flex: 1 }}
                      defaultValue={selD.text}
                      key={selD.id}
                      maxLength={24}
                      onChange={(e) => {
                        const words = e.target.value.trim().split(/\s+/).filter(Boolean);
                        if (words.length >= 1 && words.length <= 3) editSel({ text: words.join(" ") });
                      }}
                    />
                  </div>
                ) : null}
                <div style={row}>
                  <select style={field} value="" onChange={(e) => {
                    const to = e.target.value;
                    if (!to) return;
                    try {
                      setFile((f) => copyDrawing(f, tab, selD.id, to, drawLimit(f.takes[to]!)));
                      setMsg(`Copied ${selD.id} to "${to}".`);
                    } catch (err) {
                      setMsg((err as Error).message);
                    }
                  }}>
                    <option value="">Copy to take…</option>
                    {takeNames.filter((n) => n !== tab).map((n) => <option key={n} value={n}>{n}</option>)}
                  </select>
                  <button style={{ ...btn, color: C.red }} onClick={() => delDrawing(selD.id)}>Delete</button>
                </div>
              </div>
            ) : null}
            <h3 style={h3}>Notes{dir ? ` (${notes.length})` : ""}</h3>
            {!dir ? (
              <p style={hint}>Open a reel (above) to add notes: they are saved in its director file.</p>
            ) : (
              <>
                <div style={row}>
                  <button style={btn} disabled={mode !== "idle"} onClick={() => noteAt(head)}>+ Note at {head.toFixed(1)} s</button>
                  <span style={hint}>or click a moment on the Notes lane</span>
                </div>
                {notes.map((n, i) => (
                  <div key={n.id} onClick={() => (setSelNote(n.id), setSelDraw(null), scrub(n.at / k))} style={{ ...row, margin: "2px 0", cursor: "pointer", background: n.id === selNote ? C.line : "transparent", borderRadius: 4, padding: "0 4px" }}>
                    <span style={{ color: C.gold, fontWeight: 700 }}>{i + 1}</span>
                    <span style={{ color: C.muted, fontVariantNumeric: "tabular-nums" }}>{(n.at / k).toFixed(1)} s</span>
                    <span style={{ flex: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{n.text || <i style={{ color: C.muted }}>no words yet</i>}</span>
                    <span style={{ color: C.cyan, fontSize: 12 }}>{(n.tags ?? []).map((t) => tagLabel(t, numberOf)).join(" · ")}</span>
                  </div>
                ))}
                {selN ? (
                  <div style={{ border: `1px solid ${C.line}`, borderRadius: 6, padding: "4px 8px", margin: "8px 0" }}>
                    <div style={row}>
                      <b>{selN.id}</b>
                      <span style={{ color: C.muted }}>at {(selN.at / k).toFixed(1)} s · drag its marker to move it</span>
                    </div>
                    <textarea
                      style={{ ...field, width: "100%", boxSizing: "border-box", minHeight: 54, resize: "vertical", fontFamily: "inherit" }}
                      value={selN.text}
                      placeholder="What happens and why, e.g. 9 drops, 4 follows, space opens behind for 10"
                      onChange={(e) => editDir((d) => setNoteText(d, selN.id, e.target.value))}
                    />
                    <div style={{ ...row, flexWrap: "wrap" }}>
                      {DIRECTOR_TAG_TYPES.filter((t) => t !== "closeup" && t !== "follow").map((t) => {
                        const on = !!selN.tags?.some((x) => x.type === t);
                        return (
                          <button key={t} style={tabBtn(on)} disabled={mode !== "idle"} onClick={() => editDir((d) => toggleTag(d, selN.id, { type: t } as DirectorTag))}>
                            {tagLabel({ type: t } as DirectorTag)}
                          </button>
                        );
                      })}
                    </div>
                    {(["closeup", "follow"] as const).map((t) => {
                      const cur = selN.tags?.find((x) => x.type === t);
                      const who = cur && "player" in cur ? cur.player : tagPlayer[t] ?? "";
                      return (
                        <div key={t} style={{ ...row, margin: "4px 0" }}>
                          <button style={tabBtn(!!cur)} disabled={mode !== "idle" || !who} onClick={() => editDir((d) => toggleTag(d, selN.id, { type: t, player: who }))}>
                            {t === "closeup" ? "close-up on" : "follow"}
                          </button>
                          <select
                            style={field}
                            value={who}
                            onChange={(e) => {
                              const p = e.target.value;
                              setTagPlayer((m) => ({ ...m, [t]: p }));
                              if (p) editDir((d) => (cur && "player" in cur && cur.player === p ? d : toggleTag(d, selN.id, { type: t, player: p })));
                            }}
                          >
                            <option value="">pick a player…</option>
                            {file.start.players.map((p) => (
                              <option key={p.id} value={p.id}>
                                #{p.number ?? p.id} {p.team === "home" ? "ours" : "theirs"} ({p.id})
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                    <div style={row}>
                      <button style={{ ...btn, color: C.red }} disabled={mode !== "idle"} onClick={() => delNote(selN.id)}>Delete note</button>
                    </div>
                  </div>
                ) : null}
              </>
            )}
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
        {dirCheck ? (
          <div style={{ marginTop: 10 }}>
            <h3 style={h3}>check-director: {dirCheck.ok ? <span style={{ color: C.green }}>passes</span> : <span style={{ color: C.red }}>fails</span>}</h3>
            {dirCheck.findings.length ? (
              <ul style={{ paddingLeft: 18, margin: 0 }}>
                {dirCheck.findings.map((f, i) => (
                  <li key={i} style={{ color: f.warning ? C.gold : C.red, marginBottom: 4 }}>
                    <b>[{f.rule}]</b> {f.element}: <span style={{ color: C.ink }}>{f.message}</span>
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
