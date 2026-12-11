import { StrictMode, useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react";
import { createRoot } from "react-dom/client";
import { parsePlayFile, type PlayFile, type PlayStartPlayer, type PlayTake } from "@pss/schema";
import { dropTarget, recordingToTake, type BallGesture, type MetreSample } from "@pss/studio";
import { PAGE, ZONES, compilePlay, takeKind, takeToPlayDef, zoneDef, type PlayFinding } from "../../../packages/cinema/src/index";

/**
 * The Playbook page (docs/pm/specs/playbook-recorder.md, stage 2): Ricco sets the start, records
 * takes by dragging players and the ball, and saves playbook/plays/<topic>/<name>.json; the save
 * runs pnpm check-play and shows its findings. Takes play back through the cinema library's own
 * engine (compilePlay), so what he sees is what a shot list renders.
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

/** rename a player everywhere: the start, every take's runs and ball events */
function renamePlayer(f: PlayFile, from: string, to: string): PlayFile {
  const id = (s: string) => (s === from ? to : s);
  const takes = Object.fromEntries(
    Object.entries(f.takes).map(([n, t]) => [
      n,
      {
        ...t,
        ...(t.runs ? { runs: Object.fromEntries(Object.entries(t.runs).map(([k, v]) => [id(k), v])) } : {}),
        ...(t.ball
          ? { ball: t.ball.map((e) => ({ ...e, ...("from" in e ? { from: id(e.from) } : {}), ...("by" in e ? { by: id(e.by) } : {}), ...(e.type === "pass" && typeof e.to === "string" ? { to: id(e.to) } : {}) })) }
          : {}),
      } as PlayTake,
    ]),
  );
  return { ...f, start: { ...f.start, players: f.start.players.map((p) => (p.id === from ? { ...p, id: to } : p)) }, takes };
}
function removePlayer(f: PlayFile, id: string): PlayFile {
  const takes = Object.fromEntries(
    Object.entries(f.takes).map(([n, t]) => {
      const runs = { ...(t.runs ?? {}) };
      delete runs[id];
      const ball = t.ball?.filter((e) => !(("from" in e && e.from === id) || ("by" in e && e.by === id) || (e.type === "pass" && e.to === id)));
      return [n, { ...t, runs, ...(ball ? { ball } : {}) }];
    }),
  );
  return { ...f, start: { ...f.start, players: f.start.players.filter((p) => p.id !== id) }, takes };
}

type Drag =
  | { kind: "start-player"; id: string }
  | { kind: "start-ball" }
  | { kind: "rec-player"; id: string; stroke: number; t0: number; dribble: boolean }
  | { kind: "rec-ball"; from: string; t0: number };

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

  const loadList = () => fetch("/api/playbook/list").then((r) => r.json()).then(setNames).catch(() => setNames([]));
  useEffect(() => {
    loadList();
  }, []);
  useEffect(() => () => cancelAnimationFrame(anim.current), []);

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
      const id = nearest(at, startAt(), HIT_PLAYER);
      if (id) toggleFocus({ player: id });
      return;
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
    else if (d.kind === "rec-player") {
      sample(d.id, d.stroke, at);
      setLive((l) => (l ? { at: { ...l.at, [d.id]: at }, ball: d.dribble ? footOf(at) : l.ball } : l));
    } else if (d.kind === "rec-ball") setLive((l) => (l ? { ...l, ball: at } : l));
  };
  const up = (e: RPointerEvent<SVGSVGElement>) => {
    const d = drag.current;
    drag.current = null;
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
    const old = take ?? {};
    setTake({ ...(old.kind ? { kind: old.kind } : {}), ...(old.speed ? { speed: old.speed } : {}), ...(old.camera ? { camera: old.camera } : {}), ...got });
    setMsg(`Recorded ${Object.keys(got.runs ?? {}).length} player(s) running and ${got.ball?.length ?? 0} ball event(s). Play it back, or record again.`);
  };
  const play = () => {
    if (tab === "start") return;
    let cp;
    try {
      cp = compilePlay(takeToPlayDef(file, tab));
    } catch (e) {
      return setMsg((e as Error).message);
    }
    setMode("play");
    const t0 = performance.now();
    const tick = () => {
      const m = (performance.now() - t0) / 1000;
      setClock(m);
      setLive({ at: Object.fromEntries(cp.ids.map((id) => [id, cp.pos[id]!(m)])), ball: cp.ball ? cp.ball.pos(m) : null });
      if (m < cp.length + 0.6) anim.current = requestAnimationFrame(tick);
      else {
        setMode("idle");
        setLive(null);
      }
    };
    anim.current = requestAnimationFrame(tick);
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
      const g = renamePlayer(f, selected.id, id);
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
        setFile(p.value);
        setName(n);
        setTab("start");
        setCheck(null);
        setMsg(`Opened ${n}.`);
      })
      .catch((e: Error) => setMsg(`Couldn't open ${n}: ${e.message}`));
  const save = () => {
    const out: PlayFile = { ...file, meta: { ...file.meta, by: file.meta?.by ?? "Ricco", date: today() } };
    // empty takes and empty run lists are left out
    out.takes = Object.fromEntries(Object.entries(out.takes).map(([n, t]) => [n, { ...t, ...(t.runs ? { runs: Object.fromEntries(Object.entries(t.runs).filter(([, v]) => v.length)) } : {}) }]));
    const p = parsePlayFile(out);
    if (!p.ok) return setMsg(`Not saved: ${p.issues.map((i) => `${i.path}: ${i.message}`).join("; ")}`);
    setMsg("Saving and checking…");
    fetch(`/api/playbook/save?name=${encodeURIComponent(name)}`, { method: "POST", body: JSON.stringify(out) })
      .then(async (r) => (r.ok ? r.json() : Promise.reject(new Error(await r.text()))))
      .then((j) => {
        setCheck(j);
        setMsg(`Saved ${j.path}. Use a take in a shot list as "play": "${name}#right".`);
        loadList();
      })
      .catch((e: Error) => setMsg(`Not saved: ${e.message}`));
  };

  // ------------------------------------------------------------ drawing
  const shown: Record<string, Spot> = live?.at ?? startAt();
  const ball = live ? live.ball : file.start.ball ?? null;
  const zone = file.meta?.zone ? zoneDef(file.meta.zone) : undefined;
  const runLines =
    take && !live
      ? Object.entries(take.runs ?? {}).map(([id, runs]) => {
          const s = startAt()[id];
          return s ? [s, ...runs.map((q) => q.to as Spot)] : [];
        })
      : [];
  const takeNames = Object.keys(file.takes);

  return (
    <div style={{ display: "grid", gridTemplateColumns: "minmax(380px, 1fr) 420px", height: "100vh" }}>
      <div style={{ padding: 12, display: "flex", flexDirection: "column", minHeight: 0 }}>
        <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 8 }}>
          {["start", ...takeNames].map((n) => (
            <button key={n} style={tabBtn(n === tab)} disabled={mode !== "idle"} onClick={() => (setTab(n), setSel(null))}>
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
          {runLines.map((pts, i) => (pts.length > 1 ? <polyline key={i} points={pts.map((p) => `${p[0]},${Y(p[1])}`).join(" ")} fill="none" stroke="#fff" strokeWidth={0.25} strokeDasharray="0.8 0.6" opacity={0.6} /> : null))}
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
      </div>

      <aside style={{ background: C.panel, borderLeft: `1px solid ${C.line}`, padding: 16, overflowY: "auto" }}>
        <a href="/" style={{ color: C.muted, textDecoration: "none", fontSize: 13 }}>← Studio</a>
        <h2 style={{ margin: "4px 0 10px", fontSize: 18 }}>Playbook</h2>
        <div style={row}>
          <input style={{ ...field, flex: 1 }} value={name} onChange={(e) => setName(e.target.value.toLowerCase())} placeholder="topic/name" />
          <button style={btnHi} onClick={save} disabled={mode !== "idle"}>Save</button>
        </div>
        <div style={row}>
          <select style={{ ...field, flex: 1 }} value="" onChange={(e) => e.target.value && open(e.target.value)}>
            <option value="">Open a play…</option>
            {names.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
          <button style={btn} onClick={() => (setFile(blank()), setTab("start"), setCheck(null), setMsg("New play."))}>New</button>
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
            {selected ? (
              <div style={row}>
                <span>{selected.team} {selected.kit === "keeper" ? "keeper" : "player"} · shirt</span>
                <input type="number" style={{ ...field, width: 60 }} value={selected.number ?? ""} onChange={(e) => setNumber(Number(e.target.value))} />
                <span style={{ color: C.muted }}>[{selected.at[0].toFixed(1)}, {selected.at[1].toFixed(1)}]</span>
                <button style={btn} onClick={() => (setFile((f) => removePlayer(f, selected.id)), setSel(null))}>Delete</button>
              </div>
            ) : null}
          </>
        ) : (
          <>
            <h3 style={h3}>Take "{tab}"</h3>
            <div style={row}>
              {mode === "rec" ? <button style={{ ...btnHi, background: C.red }} onClick={stop}>Stop</button> : <button style={btnHi} disabled={mode !== "idle" || !file.start.players.length} onClick={record}>● Record</button>}
              <button style={btn} disabled={mode !== "idle"} onClick={play}>▶ Play</button>
              <button style={btn} disabled={mode !== "idle"} onClick={() => setTake({ ...(take?.kind ? { kind: take.kind } : {}) })}>Clear</button>
              {mode !== "idle" ? <span style={{ color: C.gold }}>{clock.toFixed(1)} s</span> : null}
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
            <p style={hint}>
              Record restarts from the start. Drag a player to run. Drag the ball onto a player to pass, onto their goal to shoot, onto grass to pass into space. Drag the player who has the ball to dribble. {Object.keys(take?.runs ?? {}).length} player(s) running, {take?.ball?.length ?? 0} ball event(s).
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
