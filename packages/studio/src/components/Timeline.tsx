import { useEffect, useMemo, useRef, useState, type PointerEvent as RPE } from "react";
import { frameAt } from "@pss/sim";
import type { Lesson } from "@pss/schema";
import { useDerived, useEnv, useStudio } from "../context";
import { getScript, setScript } from "../lessonOps";
import { Recorder, strokesToBlocks } from "../recorder";
import { absoluteStart, ANSWER_LANE, CAMERA_LANE, CAPTION_LANE, FX_LANE, laneOf, phaseLengths, REF_LANE, SLOW_LANE, SPOT_LANE, stepMs, toBlocks, toScript, totalMs, type Block, type Primitive } from "../timeline";
import { recordingRef } from "./recording";

const LANE_W = 110;
const SNAP_MS = 50;

export function blockLabel(b: Block, lesson: Lesson): string {
  const num = (id: string) => `#${lesson.scene.players.find((p) => p.id === id)?.number ?? id}`;
  const s = b.step;
  switch (s.kind) {
    case "move":
      return "Move";
    case "run_path":
      return "Run";
    case "pass":
      return `Pass → ${typeof s.to === "string" ? num(s.to) : "space"}${s.interceptedBy ? " (cut out)" : ""}`;
    case "shoot":
      return `Shot: ${s.result}`;
    case "rush":
      return `Press ${num(s.at)}`;
    case "flag":
      return "Offside flag";
    case "play_answer":
      return "Child's answer";
    case "camera":
      return "preset" in s.to ? (s.to.preset === "pitch" ? "Camera: whole pitch" : "Camera: task view") : "follow" in s.to ? `Camera follows ${num(s.to.follow)}` : "Camera: zoom";
    case "spotlight":
      return s.on === null ? "Spotlight off" : "players" in s.on ? `Spotlight ${s.on.players.map(num).join(" ")}` : "Spotlight area";
    case "pulse":
      return `Pulse ${s.who.map(num).join(" ")}`;
    case "reveal":
      return "Reveal area";
    case "slowmo":
      return `Slow motion ×${s.factor}`;
    case "caption":
      return `Caption: ${s.text.ka ?? s.text.en ?? ""}`;
  }
}

const blockColor = (s: Primitive, team: string | undefined): string => {
  switch (s.kind) {
    case "pass":
      return "#8a6d12";
    case "shoot":
      return "#1d7a52";
    case "rush":
      return "#8f3523";
    case "flag":
      return "#55606e";
    case "play_answer":
      return "#5b3fb0";
    case "camera":
    case "spotlight":
    case "pulse":
    case "reveal":
    case "slowmo":
    case "caption":
      return "#3b4a63";
    default:
      return team === "away" ? "#7a3324" : "#1b4f96";
  }
};

/** The script being edited, as blocks, plus where each phase starts. */
export function useBlocks() {
  const lesson = useStudio((s) => s.lesson);
  const mode = useStudio((s) => s.mode);
  const key = useStudio((s) => (s.mode === "intro" ? "intro" : s.scriptKey));
  const { answerMs } = useDerived();
  return useMemo(() => {
    const script = getScript(lesson, key);
    const blocks = toBlocks(script);
    const lengths = phaseLengths(blocks);
    return { key, blocks, lengths, total: totalMs(blocks, answerMs), answerMs, mode };
  }, [lesson, key, answerMs, mode]);
}

/** Map an absolute time to (phase, offset within phase). */
function locate(t: number, lengths: number[], answerMs: number, hasAnswer: boolean[]): { phase: number; offset: number } {
  let start = 0;
  for (let p = 0; p < lengths.length; p++) {
    const end = start + (lengths[p] ?? 0);
    const last = p === lengths.length - 1;
    if (t <= end || last || !hasAnswer[p]) return { phase: p, offset: Math.max(0, t - start) };
    start = end + answerMs;
    if (t < start) return { phase: p + 1, offset: 0 };
  }
  return { phase: 0, offset: t };
}

export function Timeline() {
  const { store } = useEnv();
  const lesson = useStudio((s) => s.lesson);
  const time = useStudio((s) => s.time);
  const tool = useStudio((s) => s.tool);
  const selection = useStudio((s) => s.selection);
  const d = useDerived();
  const { key, blocks, lengths, total, answerMs } = useBlocks();
  const [playing, setPlaying] = useState(false);
  const body = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(800);
  const drag = useRef<{ id: string; kind: "move" | "resize"; x0: number; start0: number; ms0: number; base: Block[] } | null>(null);
  const recording = tool?.kind === "record";
  const st = store.getState;

  useEffect(() => {
    const el = body.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    setWidth(el.clientWidth || 800);
    return () => ro.disconnect();
  }, []);

  const span = Math.max(4000, Math.ceil((total + 1500) / 1000) * 1000);
  const pxPerMs = Math.max(0.02, (width - LANE_W - 20) / span);
  const xOf = (t: number) => LANE_W + t * pxPerMs;
  const hasAnswer = lengths.map((_, p) => blocks.some((b) => b.lane === ANSWER_LANE && b.phase === p));

  // Playback and the recording clock both move the playhead.
  useEffect(() => {
    if (!playing && !recording) return;
    let raf = 0;
    const t0 = performance.now();
    const from = recording ? st().time : st().time >= total ? 0 : st().time;
    const tick = () => {
      const t = recording ? from + (recordingRef.current?.elapsed() ?? 0) : from + (performance.now() - t0);
      st().setTime(t);
      if (!recording && t >= total) {
        setPlaying(false);
        return;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, recording, total, st]);

  const commit = (next: Block[], live = false) => st().apply((l) => setScript(l, key, toScript(next)), { live });

  const startRecording = () => {
    setPlaying(false);
    const rec = new Recorder();
    rec.start();
    recordingRef.current = rec;
    recStart.current = st().time;
    st().setTool({ kind: "record" });
  };
  const recStart = useRef(0);
  const stopRecording = () => {
    const rec = recordingRef.current;
    recordingRef.current = null;
    st().setTool(null);
    if (!rec) return;
    const loc = locate(recStart.current, lengths, answerMs, hasAnswer);
    const added = strokesToBlocks(rec.samples, { offsetMs: loc.offset, phase: loc.phase, idPrefix: "new" });
    if (added.length) commit([...blocks, ...added]);
  };

  const at = () => locate(st().time, lengths, answerMs, hasAnswer);
  const frame = d.preview ? frameAt(d.preview, time) : undefined;
  const holderNow = frame?.ball.holder ?? null;
  const home = lesson.scene.players.filter((p) => p.team === "home");
  const away = lesson.scene.players.filter((p) => p.team === "away");
  const selPlayer = selection?.kind === "player" ? selection.id : null;

  const add = (step: Primitive) => {
    const loc = at();
    commit([...blocks, { id: "add", lane: "", phase: loc.phase, start: Math.round(loc.offset / SNAP_MS) * SNAP_MS, step } as Block].map((b) => (b.id === "add" ? { ...b, lane: laneOfStep(step) } : b)));
  };
  const laneOfStep = laneOf;

  const passer = holderNow ?? home[0]?.id;
  const receiver = selPlayer && selPlayer !== passer && home.some((p) => p.id === selPlayer) ? selPlayer : home.find((p) => p.id !== passer)?.id;

  const onBlockDown = (e: RPE<HTMLElement>, b: Block, kind: "move" | "resize") => {
    e.stopPropagation();
    st().select({ kind: "block", id: b.id });
    st().beginGesture();
    drag.current = { id: b.id, kind, x0: e.clientX, start0: b.start, ms0: stepMs(b.step), base: blocks };
    try {
      (e.currentTarget as Element).setPointerCapture(e.pointerId);
    } catch {
      /* jsdom */
    }
  };
  const onBlockMove = (e: RPE<HTMLDivElement>) => {
    const g = drag.current;
    if (!g) return;
    const dt = Math.round((e.clientX - g.x0) / pxPerMs / SNAP_MS) * SNAP_MS;
    const next = g.base.map((b) => {
      if (b.id !== g.id) return b;
      if (g.kind === "move") return { ...b, start: Math.max(0, g.start0 + dt) };
      if (!("ms" in b.step)) return b;
      return { ...b, step: { ...b.step, ms: Math.max(100, g.ms0 + dt) } as Primitive };
    });
    commit(next, true);
  };
  const onBlockUp = () => {
    drag.current = null;
  };

  const lanes = [
    ...home.map((p) => ({ id: p.id, label: `#${p.number}`, cls: p.isGK ? "gk-home" : "home" })),
    ...away.map((p) => ({ id: p.id, label: `#${p.number}`, cls: p.isGK ? "gk-away" : "away" })),
    ...(key !== "intro" ? [{ id: ANSWER_LANE, label: "Answer", cls: "" }] : []),
    { id: REF_LANE, label: "Referee", cls: "" },
    // Director lanes: what the camera and the effects do. They never move players.
    { id: CAMERA_LANE, label: "Camera", cls: "" },
    { id: SPOT_LANE, label: "Spotlight", cls: "" },
    { id: FX_LANE, label: "Effects", cls: "" },
    { id: SLOW_LANE, label: "Slow-mo", cls: "" },
    { id: CAPTION_LANE, label: "Captions", cls: "" },
  ];
  const focus = lesson.scene.camera.focus;
  const cx = (focus.x0 + focus.x1) / 2;
  const cy = (focus.y0 + focus.y1) / 2;
  const keyPlayer = selPlayer ?? lesson.scene.players.find((p) => p.highlight)?.id ?? home[0]?.id;

  const ticks = [];
  for (let t = 0; t <= span; t += 500) ticks.push(t);

  return (
    <div className="pst-tl" data-pst="timeline">
      <div className="pst-tl-bar">
        <button type="button" className="pst-btn sm" onClick={() => setPlaying((p) => !p)} disabled={recording}>
          {playing ? "Pause" : "Play"}
        </button>
        <span className="small muted" style={{ width: 92 }}>
          {(time / 1000).toFixed(2)} / {(total / 1000).toFixed(2)} s
        </span>
        {recording ? (
          <button type="button" className="pst-btn sm on" onClick={stopRecording}>
            <span className="pst-rec">●</span> Stop recording
          </button>
        ) : (
          <button type="button" className="pst-btn sm" onClick={startRecording} title="Drag players on the pitch while the clock runs">
            <span className="pst-rec">●</span> Record
          </button>
        )}
        <span className="pst-sep" style={{ width: 1, height: 20, margin: "0 4px" }} />
        <button type="button" className="pst-btn sm" disabled={!passer || !receiver} onClick={() => add({ kind: "pass", from: passer!, to: receiver!, ms: 700 })}>
          + Pass
        </button>
        <button type="button" className="pst-btn sm" disabled={!passer} onClick={() => add({ kind: "shoot", from: passer!, target: "goal", ms: 700, result: "goal" })}>
          + Shot
        </button>
        <button type="button" className="pst-btn sm" disabled={!away.length} onClick={() => add({ kind: "rush", who: selPlayer && away.some((p) => p.id === selPlayer) ? selPlayer : away[0]!.id, at: passer ?? home[0]!.id, ms: 700 })}>
          + Press
        </button>
        <button type="button" className="pst-btn sm" onClick={() => add({ kind: "flag", reason: "offside" })}>
          + Flag
        </button>
        {key !== "intro" && !blocks.some((b) => b.lane === ANSWER_LANE) && (
          <button type="button" className="pst-btn sm" onClick={() => {
              const answer: Block = { id: "ans", lane: ANSWER_LANE, phase: 0, start: 0, step: { kind: "play_answer" } };
              commit([answer, ...blocks.map((b) => ({ ...b, phase: b.phase + 1 }))]);
            }}>
            + Child's answer
          </button>
        )}
        <span className="pst-spacer" />
        <span className="small muted">{recording ? "Drag players now" : "Pass from the ball carrier to the selected player"}</span>
        <button type="button" className="pst-btn sm danger" disabled={!blocks.length} onClick={() => commit([])}>
          Clear
        </button>
      </div>
      <div className="pst-tl-bar" data-pst="director">
        <span className="small muted" style={{ width: 92 }}>
          Director
        </span>
        <button type="button" className="pst-btn sm" title="Zoom or pan: whole pitch, the task view, an area you draw, or follow a player" onClick={() => add({ kind: "camera", to: { preset: "focus" }, ms: 800 })}>
          + Camera
        </button>
        <button type="button" className="pst-btn sm" disabled={!keyPlayer} title="Dim everything except an area or some players" onClick={() => add({ kind: "spotlight", on: { players: [keyPlayer!] }, dim: 0.5, ms: 400 })}>
          + Spotlight
        </button>
        <button type="button" className="pst-btn sm" disabled={!keyPlayer} title="Make players glow" onClick={() => add({ kind: "pulse", who: [keyPlayer!], ms: 1000 })}>
          + Pulse
        </button>
        <button type="button" className="pst-btn sm" title="Show an area on the pitch (it stays for the task)" onClick={() => add({ kind: "reveal", zone: { x0: Math.max(0, cx - 10), x1: Math.min(100, cx + 10), y0: Math.max(0, cy - 8), y1: Math.min(100, cy + 8) }, ms: 400 })}>
          + Reveal
        </button>
        <button type="button" className="pst-btn sm" onClick={() => add({ kind: "slowmo", factor: 0.5, ms: 1000 })}>
          + Slow-mo
        </button>
        <button type="button" className="pst-btn sm" title="A big word on screen" onClick={() => add({ kind: "caption", text: { ka: "ყურადღება!", en: "Look!" }, ms: 1200 })}>
          + Caption
        </button>
        <span className="pst-spacer" />
        <span className="small muted">Camera and captions take their time; the other effects run alongside the action.</span>
      </div>
      <div className="pst-tl-body" ref={body} onPointerMove={onBlockMove} onPointerUp={onBlockUp}>
        <div
          className="pst-ruler"
          style={{ width: xOf(span) + 20 }}
          onPointerDown={(e) => {
            const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
            st().setTime(Math.max(0, (e.clientX - r.left - LANE_W) / pxPerMs));
          }}
        >
          {ticks.map((t) => (
            <span key={t} style={{ left: xOf(t) }}>
              {t % 1000 === 0 ? `${t / 1000}s` : "·"}
            </span>
          ))}
        </div>
        <div className="pst-head" style={{ left: xOf(time) }} />
        {lanes.map((ln) => (
          <div key={ln.id} className="pst-lane" style={{ width: xOf(span) + 20 }}>
            <span className="pst-lane-name">
              {ln.cls ? <span className={`pst-chip ${ln.cls}`}>{ln.label.slice(1)}</span> : <strong>{ln.label}</strong>}
            </span>
            {blocks
              .filter((b) => b.lane === ln.id)
              .map((b) => {
                const t = absoluteStart(b, lengths, answerMs);
                const w = Math.max(10, (b.lane === ANSWER_LANE ? answerMs : stepMs(b.step) || 120) * pxPerMs);
                const team = lesson.scene.players.find((p) => p.id === b.lane)?.team;
                return (
                  <div
                    key={b.id}
                    className={`pst-block${selection?.kind === "block" && selection.id === b.id ? " sel" : ""}`}
                    style={{ left: xOf(t), width: w, background: blockColor(b.step, team) }}
                    onPointerDown={(e) => onBlockDown(e, b, "move")}
                    title={blockLabel(b, lesson)}
                    data-pst-block={b.id}
                  >
                    {blockLabel(b, lesson)}
                    {"ms" in b.step && b.lane !== ANSWER_LANE && <span className="grip" onPointerDown={(e) => onBlockDown(e, b, "resize")} />}
                  </div>
                );
              })}
          </div>
        ))}
      </div>
    </div>
  );
}
