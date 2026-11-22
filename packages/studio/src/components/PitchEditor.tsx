import { useEffect, useMemo, useRef, useState, type PointerEvent as RPE, type ReactElement } from "react";
import {
  angleTo,
  clampToPitch,
  dist,
  fromM,
  fromSvg,
  offsideLineY,
  onsideMarginM,
  otherTeam,
  PITCH_LENGTH_M,
  PITCH_WIDTH_M,
  rdp,
  resolveLandmark,
  segmentClearance,
  toM,
  toSvg,
  type P,
  type Rect,
  type Shape,
} from "@pss/geometry";
import { Ball, cameraAt, captionAt, COLORS, Ghost, OptionMark, PassLine, Pitch, pulsingAt, revealsAt, RotateHandle, RunPath, shapeToSvg, spotlightAt, Token, viewBoxFor, zoneShape, type Pos, type TokenMeta } from "@pss/player";
import { frameAt, snapshot, type SimState } from "@pss/sim";
import { PLAY_AREA_SMALL } from "@pss/geometry";
import type { Lesson } from "@pss/schema";
import { useDerived, useEnv, useStudio } from "../context";
import { addPlayer, movePlayer, setCamera, setHintRect, setScript, setSolution, setSolutionMove, updatePlayer, updateRule } from "../lessonOps";
import { toScript, type Primitive } from "../timeline";
import { useBlocks } from "./Timeline";
import { Recorder } from "../recorder";
import { snapPoint } from "../snap";
import { recordingRef } from "./recording";

type VB = { x: number; y: number; w: number; h: number };
type Gesture =
  | { kind: "drag"; id: string; target: "scene" | "demo" | "record"; pointerId: number }
  | { kind: "rotate"; id: string; target: "scene" | "demo"; pointerId: number }
  | { kind: "rect"; tool: "camera" | "zone" | "bounds" | "director"; a: P; b: P; pointerId: number }
  | { kind: "path"; id: string; pts: P[]; pointerId: number };

const sv = (p: P) => toSvg(p);
const svgRect = (r: Rect) => {
  const a = sv({ x: r.x0, y: r.y1 });
  const b = sv({ x: r.x1, y: r.y0 });
  return { x: a.sx, y: a.sy, width: b.sx - a.sx, height: b.sy - a.sy };
};
const rectOf = (a: P, b: P): Rect => ({ x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), y0: Math.min(a.y, b.y), y1: Math.max(a.y, b.y) });
const round1 = (p: P): P => ({ x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 });

function viewFor(lesson: Lesson, whole: boolean): VB {
  if (whole) return { x: -4, y: -6, w: PITCH_WIDTH_M + 8, h: PITCH_LENGTH_M + 12 };
  const f = lesson.scene.camera.focus;
  const a = sv({ x: f.x0, y: f.y1 });
  const b = sv({ x: f.x1, y: f.y0 });
  const m = 8;
  return { x: a.sx - m, y: a.sy - m, w: b.sx - a.sx + 2 * m, h: b.sy - a.sy + 2 * m };
}

/** Client pixel → pitch point for an SVG drawn with xMidYMid meet. */
function toPitch(e: { clientX: number; clientY: number }, el: Element, vb: VB): P {
  const r = el.getBoundingClientRect();
  const s = Math.min(r.width / vb.w, r.height / vb.h) || 1;
  const ox = (r.width - vb.w * s) / 2;
  const oy = (r.height - vb.h * s) / 2;
  return fromSvg({ sx: vb.x + (e.clientX - r.left - ox) / s, sy: vb.y + (e.clientY - r.top - oy) / s });
}

export function PitchEditor() {
  const { store } = useEnv();
  const lesson = useStudio((s) => s.lesson);
  const mode = useStudio((s) => s.mode);
  const tool = useStudio((s) => s.tool);
  const selection = useStudio((s) => s.selection);
  const snapOn = useStudio((s) => s.snap);
  const overlays = useStudio((s) => s.overlays);
  const time = useStudio((s) => s.time);
  const notes = useStudio((s) => s.notes);
  const d = useDerived();
  const svgRef = useRef<SVGSVGElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const [whole, setWhole] = useState(false);
  const [rect, setRect] = useState<Rect | null>(null);
  const [demoPath, setDemoPath] = useState<P[] | null>(null);
  const [snapLabel, setSnapLabel] = useState<string | null>(null);
  const [recPos, setRecPos] = useState<Record<string, P>>({});
  const [dragging, setDragging] = useState<string | null>(null);
  const vb = useMemo(() => viewFor(lesson, whole), [lesson, whole]);
  const blocks = useBlocks();
  // Recorded positions are only shown while recording.
  useEffect(() => {
    if (tool?.kind !== "record") setRecPos({});
  }, [tool]);
  const it = lesson.interaction;
  const st = store.getState;

  const meta = useMemo<Record<string, TokenMeta>>(
    () => Object.fromEntries(lesson.scene.players.map((p) => [p.id, { id: p.id, team: p.team, number: p.number, ...(p.isGK ? { isGK: true } : {}), ...(p.highlight ? { highlight: true } : {}) }])),
    [lesson],
  );

  // ── Positions for this mode ─────────────────────────────────
  const view = useMemo(() => {
    const base = mode === "scene" ? d.start : d.freeze;
    const positions: Record<string, Pos> = {};
    let ballHolder: string | null = null;
    let ballAt: P = { x: 50, y: 50 };
    if ((mode === "intro" || mode === "endings") && d.preview) {
      const f = frameAt(d.preview, time);
      if (f) {
        for (const [id, p] of Object.entries(f.players)) positions[id] = { ...p };
        ballHolder = f.ball.holder;
        ballAt = { x: f.ball.x, y: f.ball.y };
      }
    } else if (base) {
      for (const p of Object.values(base.players)) positions[p.id] = { x: p.at.x, y: p.at.y, facing: p.facing };
      ballHolder = base.ball.holder;
      ballAt = base.ball.at;
      if (mode === "task" || mode === "text") {
        for (const [id, m] of Object.entries(lesson.solution.moves ?? {})) {
          if (m.at && positions[id]) positions[id] = { x: m.at.x, y: m.at.y, facing: m.facing ?? positions[id]!.facing };
        }
      }
    }
    for (const [id, p] of Object.entries(recPos)) if (positions[id]) positions[id] = { ...positions[id]!, x: p.x, y: p.y };
    return { positions, ballHolder, ballAt };
  }, [mode, d.start, d.freeze, d.preview, time, lesson, recPos]);

  const { positions } = view;
  const pxPerM = (() => {
    const r = svgRef.current?.getBoundingClientRect();
    return r && r.width ? Math.min(r.width / vb.w, r.height / vb.h) : 8;
  })();
  const tokenScale = Math.max(1, 11 / (1.1 * pxPerM));

  const hit = (p: P, ids: Iterable<string>, px = 26) => {
    let best: string | null = null;
    let bd = Infinity;
    for (const id of ids) {
      const q = positions[id];
      if (!q) continue;
      const dd = dist(p, q) * pxPerM;
      if (dd < bd) {
        bd = dd;
        best = id;
      }
    }
    return bd <= px ? best : null;
  };
  const rotDist = Math.max(3, 34 / pxPerM);
  const handleAt = (id: string): P => {
    const q = positions[id]!;
    const r = (q.facing * Math.PI) / 180;
    return { x: q.x + (rotDist * Math.sin(r)) / 0.68, y: q.y + (rotDist * Math.cos(r)) / 1.05 };
  };

  // ── Live readouts while dragging ────────────────────────────
  const readouts = useMemo(() => {
    if (!dragging || !positions[dragging]) return [];
    const me = positions[dragging]!;
    const team = meta[dragging]?.team ?? "home";
    const opps = Object.entries(positions).filter(([id]) => meta[id]?.team !== team);
    const out: Array<{ text: string; good?: boolean }> = [];
    if (opps.length) {
      const nd = Math.min(...opps.map(([, q]) => dist(me, q)));
      out.push({ text: `Nearest opponent ${nd.toFixed(1)} m` });
      const line = offsideLineY(
        Object.entries(positions).map(([id, q]) => ({ id, team: meta[id]!.team, at: q })),
        view.ballAt,
        otherTeam(team),
      );
      const m = onsideMarginM(me, line, otherTeam(team));
      out.push({ text: m >= 0 ? "Onside" : `Offside by ${(-m).toFixed(1)} m`, good: m >= 0 });
    }
    const holder = view.ballHolder;
    if (holder && holder !== dragging && positions[holder]) {
      const c = segmentClearance(positions[holder]!, me, opps.map(([id, q]) => ({ ...q, id })));
      if (Number.isFinite(c.min)) out.push({ text: `Lane from ${meta[holder]?.number} clear by ${c.min.toFixed(1)} m`, good: c.min >= 2.5 });
    }
    if (snapLabel) out.push({ text: `Snapped: ${snapLabel}` });
    return out;
  }, [dragging, positions, meta, view, snapLabel]);

  // ── Pointer handling ────────────────────────────────────────
  const capture = (e: RPE<SVGSVGElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      /* jsdom */
    }
  };

  const onDown = (e: RPE<SVGSVGElement>) => {
    if (!svgRef.current) return;
    const p = toPitch(e, svgRef.current, vb);
    const s = st();
    // Drawing an area for a camera shot, spotlight, reveal or hint (any mode).
    if (tool?.kind === "rect") {
      gesture.current = { kind: "rect", tool: "director", a: p, b: p, pointerId: e.pointerId };
      capture(e);
      return;
    }
    if (mode === "scene") {
      if (tool?.kind === "add") {
        const at = snapOn && !e.altKey ? snapPoint(p).at : p;
        let id = "";
        s.apply((l) => {
          const r = addPlayer(l, { team: tool.team, at: round1(at), ...(tool.isGK ? { isGK: true } : {}) });
          id = r.id;
          return r.lesson;
        });
        s.select({ kind: "player", id });
        return;
      }
      if (tool?.kind === "camera") {
        gesture.current = { kind: "rect", tool: "camera", a: p, b: p, pointerId: e.pointerId };
        capture(e);
        return;
      }
      const sel = selection?.kind === "player" ? selection.id : null;
      if (sel && positions[sel] && dist(p, handleAt(sel)) * pxPerM <= 18) {
        s.beginGesture();
        gesture.current = { kind: "rotate", id: sel, target: "scene", pointerId: e.pointerId };
        capture(e);
        return;
      }
      const id = hit(p, Object.keys(positions));
      if (id) {
        s.select({ kind: "player", id });
        s.beginGesture();
        gesture.current = { kind: "drag", id, target: "scene", pointerId: e.pointerId };
        setDragging(id);
        capture(e);
      } else s.select(null);
      return;
    }
    if (mode === "task") {
      if (tool?.kind === "zone" || tool?.kind === "bounds") {
        gesture.current = { kind: "rect", tool: tool.kind, a: p, b: p, pointerId: e.pointerId };
        capture(e);
        return;
      }
      if (tool?.kind === "option") {
        const opts = it.options ?? [];
        if (opts.length >= 4) return;
        const id = "abcd".split("").find((c) => !opts.some((o) => o.id === c))!;
        s.apply((l) => ({ ...l, interaction: { ...l.interaction, options: [...(l.interaction.options ?? []), { id, at: round1(p) }] } }));
        return;
      }
      // Demonstrate the solution, the way the child would.
      if (it.type === "drag") {
        const sel = selection?.kind === "player" ? selection.id : null;
        if (it.allowRotate && sel && it.who.includes(sel) && positions[sel] && dist(p, handleAt(sel)) * pxPerM <= 18) {
          s.beginGesture();
          gesture.current = { kind: "rotate", id: sel, target: "demo", pointerId: e.pointerId };
          capture(e);
          return;
        }
        const id = hit(p, it.who);
        if (id) {
          s.select({ kind: "player", id });
          s.beginGesture();
          gesture.current = { kind: "drag", id, target: "demo", pointerId: e.pointerId };
          setDragging(id);
          capture(e);
        }
      } else if (it.type === "path") {
        const id = it.who[0];
        if (id && d.freeze?.players[id]) {
          gesture.current = { kind: "path", id, pts: [d.freeze.players[id]!.at, p], pointerId: e.pointerId };
          setDemoPath([d.freeze.players[id]!.at, p]);
          capture(e);
        }
      } else if (it.type === "pass_sequence") {
        const id = hit(p, it.who);
        if (!id) return;
        const holder = d.freeze?.ball.holder;
        const seq = lesson.solution.sequence && lesson.solution.sequence.length ? lesson.solution.sequence : holder ? [holder] : [];
        if (seq[seq.length - 1] === id) return;
        s.apply((l) => setSolution(l, { sequence: [...seq, id] }));
      } else if (it.type === "choose") {
        const o = (it.options ?? []).find((o2) => dist(p, o2.at) * pxPerM <= 26);
        if (o) s.apply((l) => setSolution(l, { pick: o.id }));
      } else if (it.type === "tap_target") {
        const id = hit(p, Object.keys(positions));
        s.apply((l) => setSolution(l, { pick: id ?? round1(p) }));
      } else if (it.type === "pass_space") {
        s.apply((l) => setSolution(l, { passTo: round1(clampToPitch(p)) }));
      } else if (it.type === "dribble") {
        // Press on the carrier to draw the carry; elsewhere sets the release (a teammate or a spot).
        const id = it.who[0];
        const rel = it.dribble?.release ?? "none";
        const start = id ? d.freeze?.players[id]?.at : undefined;
        if (!id || !start) return;
        if (rel === "none" || dist(p, start) * pxPerM <= 26) {
          gesture.current = { kind: "path", id, pts: [start, p], pointerId: e.pointerId };
          setDemoPath([start, p]);
          capture(e);
        } else if (rel === "player") {
          const to = hit(p, it.dribble?.to ?? []);
          if (to) s.apply((l) => setSolution(l, { release: to }));
        } else s.apply((l) => setSolution(l, { release: round1(clampToPitch(p)) }));
      }
      return;
    }
    if ((mode === "intro" || mode === "endings") && tool?.kind === "record") {
      const id = hit(p, Object.keys(positions));
      const rec = recordingRef.current;
      if (id && rec) {
        rec.down(id, positions[id]!);
        gesture.current = { kind: "drag", id, target: "record", pointerId: e.pointerId };
        setDragging(id);
        capture(e);
      }
      return;
    }
    if (mode === "intro" || mode === "endings") {
      const id = hit(p, Object.keys(positions));
      s.select(id ? { kind: "player", id } : null);
    }
  };

  const onMove = (e: RPE<SVGSVGElement>) => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId || !svgRef.current) return;
    const p = clampToPitch(toPitch(e, svgRef.current, vb));
    const s = st();
    switch (g.kind) {
      case "drag": {
        if (g.target === "record") {
          recordingRef.current?.move(p);
          setRecPos((r) => ({ ...r, [g.id]: p }));
          return;
        }
        const snapped = snapOn && !e.altKey ? snapPoint(p) : { at: p };
        setSnapLabel(snapped.label ?? null);
        const at = round1(snapped.at);
        if (g.target === "scene") s.apply((l) => movePlayer(l, g.id, at), { live: true });
        else s.apply((l) => setSolutionMove(l, g.id, { at }), { live: true });
        return;
      }
      case "rotate": {
        const q = positions[g.id];
        if (!q) return;
        const facing = Math.round(angleTo(q, p));
        if (g.target === "scene") s.apply((l) => updatePlayer(l, g.id, { facing }), { live: true });
        else s.apply((l) => setSolutionMove(l, g.id, { facing }), { live: true });
        return;
      }
      case "rect":
        g.b = p;
        setRect(rectOf(g.a, g.b));
        return;
      case "path": {
        const last = g.pts[g.pts.length - 1]!;
        if (dist(last, p) >= 0.5) {
          g.pts.push(p);
          setDemoPath([...g.pts]);
        }
        return;
      }
    }
  };

  const onUp = (e: RPE<SVGSVGElement>) => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return;
    gesture.current = null;
    setDragging(null);
    setSnapLabel(null);
    const s = st();
    if (g.kind === "drag" && g.target === "record" && svgRef.current) {
      recordingRef.current?.up(clampToPitch(toPitch(e, svgRef.current, vb)));
      return;
    }
    if (g.kind === "rect") {
      setRect(null);
      const r = rectOf(g.a, g.b);
      const big = (r.x1 - r.x0) * 0.68 > 1 && (r.y1 - r.y0) * 1.05 > 1;
      if (!big) return;
      const rr = { x0: Math.round(r.x0 * 10) / 10, x1: Math.round(r.x1 * 10) / 10, y0: Math.round(r.y0 * 10) / 10, y1: Math.round(r.y1 * 10) / 10 };
      if (g.tool === "director" && tool?.kind === "rect") {
        const t = tool.target;
        if ("block" in t) {
          const withRect = (step: Primitive): Primitive =>
            step.kind === "camera" ? { ...step, to: rr } : step.kind === "spotlight" ? { ...step, on: { zone: rr } } : step.kind === "reveal" ? { ...step, zone: rr } : step;
          s.apply((l) => setScript(l, blocks.key, toScript(blocks.blocks.map((b) => (b.id === t.block ? { ...b, step: withRect(b.step) } : b)))));
        } else s.apply((l) => setHintRect(l, t.hint, t.field, rr));
      } else if (g.tool === "camera") s.apply((l) => setCamera(l, rr));
      else if (g.tool === "bounds") s.apply((l) => ({ ...l, interaction: { ...l.interaction, bounds: rr } }));
      else if (tool?.kind === "zone") {
        const i = tool.ruleIndex;
        s.apply((l) => updateRule(l, i, { params: { zone: rr } }));
      }
      s.setTool(null);
      return;
    }
    if (g.kind === "path") {
      const pts = rdp(g.pts, 0.25).map(round1);
      pts[0] = g.pts[0]!;
      setDemoPath(null);
      if (pts.length >= 2) s.apply((l) => setSolutionMove(l, g.id, { path: pts }));
    }
  };

  // ── Shapes to draw ──────────────────────────────────────────
  const snap = useMemo(() => snapshot({ players: Object.fromEntries(Object.entries(positions).map(([id, q]) => [id, { id, team: meta[id]?.team ?? "home", isGK: !!meta[id]?.isGK, at: { x: q.x, y: q.y }, facing: q.facing }])), ball: { at: view.ballAt, holder: view.ballHolder } } as SimState), [positions, meta, view]);
  const overlayShapes = overlays.flatMap((id) => {
    try {
      return [{ id, shape: resolveLandmark(id, snap) }];
    } catch {
      return [];
    }
  });
  const zoneShapes: Array<{ i: number; shape: Shape }> =
    mode === "task" || mode === "text"
      ? lesson.rules.flatMap((r, i) => {
          if (r.type !== "in_zone") return [];
          try {
            return [{ i, shape: typeof r.params.zone === "string" ? resolveLandmark(r.params.zone, snap) : ({ kind: "rect", ...r.params.zone } as Shape) }];
          } catch {
            return [];
          }
        })
      : [];

  const heat = (() => {
    if (mode !== "task" || it.type !== "drag" || !d.report?.heatmaps) return null;
    const id = selection?.kind === "player" && d.report.heatmaps[selection.id] ? selection.id : Object.keys(d.report.heatmaps)[0];
    return id ? d.report.heatmaps[id] : null;
  })();

  const solPath = (mode === "task" || mode === "text") && (it.type === "path" || it.type === "dribble") ? lesson.solution.moves?.[it.who[0] ?? ""]?.path : undefined;
  const solRelease = (mode === "task" || mode === "text") && it.type === "dribble" && solPath && solPath.length ? lesson.solution.release : undefined;
  const solReleaseAt = solRelease === undefined ? undefined : typeof solRelease === "string" ? positions[solRelease] : solRelease;
  const seq = (mode === "task" || mode === "text") && it.type === "pass_sequence" ? (lesson.solution.sequence ?? []) : [];
  const selectedId = selection?.kind === "player" ? selection.id : null;
  const holderPos = view.ballHolder ? positions[view.ballHolder] : undefined;
  let ballAt = view.ballAt;
  if (holderPos) {
    const r = (holderPos.facing * Math.PI) / 180;
    ballAt = { x: holderPos.x + (1.55 * tokenScale * Math.sin(r)) / 0.68, y: holderPos.y + (1.55 * tokenScale * Math.cos(r)) / 1.05 };
  }
  const scriptBlocks = mode === "intro" || mode === "endings" ? d.preview : null;

  return (
    <div className="pst-main" data-pst="pitch">
      {notes.length > 0 && (
        <div className="pst-notes" role="status">
          <strong>Imported with changes</strong>
          <ul>
            {notes.map((n, i) => (
              <li key={i}>{n}</li>
            ))}
          </ul>
          <button type="button" className="pst-btn sm" onClick={() => st().clearNotes()}>
            Got it
          </button>
        </div>
      )}
      <div className="pst-viewbar">
        <button type="button" className={`pst-btn sm${!whole ? " on" : ""}`} onClick={() => setWhole(false)}>
          Camera view
        </button>
        <button type="button" className={`pst-btn sm${whole ? " on" : ""}`} onClick={() => setWhole(true)}>
          Whole pitch
        </button>
      </div>
      <svg
        ref={svgRef}
        className="pst-svg"
        viewBox={`${vb.x} ${vb.y} ${vb.w} ${vb.h}`}
        preserveAspectRatio="xMidYMid meet"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        style={{ cursor: tool?.kind === "add" || tool?.kind === "option" ? "copy" : tool && tool.kind !== "record" ? "crosshair" : "default" }}
      >
        <Pitch />
        {overlayShapes.map((o) => (
          <g key={o.id} pointerEvents="none">
            {shapeToSvg(o.shape, { fill: COLORS.flood, fillOpacity: 0.08, stroke: COLORS.flood, strokeOpacity: 0.6, strokeWidth: 0.18, strokeDasharray: "0.8 0.6" })}
          </g>
        ))}
        {heat &&
          (() => {
            const O = toM(heat.origin);
            return (
              <g pointerEvents="none" opacity={0.55}>
                {heat.cells.map((c, k) => {
                  if (c === " ") return null;
                  const col = k % heat.cols;
                  const row = Math.floor(k / heat.cols);
                  const q = sv(fromM({ mx: O.mx + col * heat.stepM, my: O.my + row * heat.stepM }));
                  return <rect key={k} x={q.sx - heat.stepM / 2} y={q.sy - heat.stepM / 2} width={heat.stepM} height={heat.stepM} fill={c === "c" ? "#3ddc97" : c === "a" ? "#ffb020" : "#ff6b6b"} fillOpacity={c === "w" ? 0.35 : 0.7} />;
                })}
              </g>
            );
          })()}
        {zoneShapes.map((z) => (
          <g key={`z${z.i}`} pointerEvents="none">
            {shapeToSvg(z.shape, {
              fill: COLORS.flood,
              fillOpacity: selection?.kind === "rule" && selection.index === z.i ? 0.18 : 0.08,
              stroke: COLORS.flood,
              strokeWidth: selection?.kind === "rule" && selection.index === z.i ? 0.35 : 0.2,
            })}
          </g>
        ))}
        {(mode === "task" || mode === "text") && it.bounds && !("landmark" in it.bounds) && <rect {...svgRect(it.bounds)} fill="none" stroke="#fff" strokeOpacity={0.45} strokeWidth={0.15} strokeDasharray="0.4 0.4" pointerEvents="none" />}
        <rect {...svgRect(lesson.scene.camera.focus)} fill="none" stroke="#fff" strokeOpacity={0.85} strokeWidth={0.25} strokeDasharray="1.4 0.8" pointerEvents="none" />
        {scriptBlocks && <ScriptTraces lesson={lesson} />}
        <DirectorLayer positions={positions} tokenScale={tokenScale} />
        {(mode === "task" || mode === "text") && d.freeze && it.type === "drag" && Object.keys(lesson.solution.moves ?? {}).map((id) => d.freeze!.players[id] && <Ghost key={`g${id}`} at={d.freeze!.players[id]!.at} />)}
        {solPath && <RunPath path={solPath} {...(it.type === "dribble" ? { ball: true } : {})} />}
        {solPath && solReleaseAt && (
          <g pointerEvents="none" data-pst-release="">
            <line x1={sv(solPath[solPath.length - 1]!).sx} y1={sv(solPath[solPath.length - 1]!).sy} x2={sv(solReleaseAt).sx} y2={sv(solReleaseAt).sy} stroke={COLORS.pass} strokeWidth={0.4} strokeDasharray="1.1 0.8" />
            <circle cx={sv(solReleaseAt).sx} cy={sv(solReleaseAt).sy} r={1.5} fill={COLORS.flood} fillOpacity={0.2} stroke={COLORS.flood} strokeWidth={0.3} />
          </g>
        )}
        {(mode === "task" || mode === "text") && it.type === "pass_space" && lesson.solution.passTo && view.ballHolder && positions[view.ballHolder] && (
          <g pointerEvents="none" data-pst-pass="">
            <line x1={sv(positions[view.ballHolder]!).sx} y1={sv(positions[view.ballHolder]!).sy} x2={sv(lesson.solution.passTo).sx} y2={sv(lesson.solution.passTo).sy} stroke={COLORS.pass} strokeWidth={0.4} strokeDasharray="1.1 0.8" />
            <circle cx={sv(lesson.solution.passTo).sx} cy={sv(lesson.solution.passTo).sy} r={1.5} fill={COLORS.flood} fillOpacity={0.2} stroke={COLORS.flood} strokeWidth={0.3} />
          </g>
        )}
        {demoPath && <RunPath path={demoPath} {...(it.type === "dribble" ? { ball: true } : {})} />}
        {seq.slice(1).map((id, i) => positions[seq[i]!] && positions[id] && <PassLine key={`s${i}`} from={positions[seq[i]!]!} to={positions[id]!} kind="arrow" />)}
        {(mode === "task" || mode === "text") && it.type === "choose" && it.options?.map((o, i) => <OptionMark key={o.id} at={o.at} label={"ABCD"[i] ?? o.id} picked={lesson.solution.pick === o.id} />)}
        {(mode === "task" || mode === "text") && it.type === "tap_target" && typeof lesson.solution.pick === "object" && <circle cx={sv(lesson.solution.pick).sx} cy={sv(lesson.solution.pick).sy} r={1.5} fill="none" stroke={COLORS.flood} strokeWidth={0.3} />}
        {Object.keys(positions)
          .sort((a, b) => (a === selectedId ? 1 : 0) - (b === selectedId ? 1 : 0))
          .map((id) => {
            const m = meta[id];
            const q = positions[id];
            if (!m || !q) return null;
            const touch = (mode === "task" || mode === "text") && it.who.includes(id);
            const picked = (mode === "task" || mode === "text") && it.type === "tap_target" && lesson.solution.pick === id;
            return <Token key={id} meta={m} pos={q} touchable={touch} selected={selectedId === id || picked} scale={tokenScale} />;
          })}
        <Ball at={ballAt} scale={tokenScale} />
        {selectedId && positions[selectedId] && ((mode === "scene") || (mode === "task" && it.type === "drag" && it.allowRotate && it.who.includes(selectedId))) && (
          <RotateHandle at={positions[selectedId]!} facing={positions[selectedId]!.facing} distM={rotDist} />
        )}
        {rect && <rect {...svgRect(rect)} fill={COLORS.flood} fillOpacity={0.12} stroke={COLORS.flood} strokeWidth={0.25} pointerEvents="none" />}
      </svg>
      {readouts.length > 0 && (
        <div className="pst-hud" aria-live="polite">
          {readouts.map((r, i) => (
            <span key={i} className={r.good === undefined ? "" : r.good ? "good" : "badc"}>
              {r.text}
            </span>
          ))}
        </div>
      )}
      {d.error && (
        <div className="pst-hud">
          <span className="badc">{d.error}</span>
        </div>
      )}
    </div>
  );
}

/** Faint lines showing every run and move in the current script. */
function ScriptTraces({ lesson }: { lesson: Lesson }) {
  const d = useDerived();
  const sim = d.preview;
  if (!sim || sim.frames.length < 2) return null;
  const first = sim.frames[0]!;
  const ids = Object.keys(first.players);
  return (
    <g pointerEvents="none" opacity={0.5}>
      {ids.map((id) => {
        const pts: string[] = [];
        let last: P | null = null;
        for (let i = 0; i < sim.frames.length; i += 3) {
          const q = sim.frames[i]!.players[id]!;
          if (last && dist(last, q) < 0.2) continue;
          last = q;
          const s = sv(q);
          pts.push(`${s.sx.toFixed(2)},${s.sy.toFixed(2)}`);
        }
        if (pts.length < 2) return null;
        const team = lesson.scene.players.find((p) => p.id === id)?.team;
        return <polyline key={id} points={pts.join(" ")} fill="none" stroke={team === "away" ? COLORS.away : COLORS.home} strokeWidth={0.3} strokeDasharray="0.6 0.5" />;
      })}
    </g>
  );
}

export { Recorder };


/**
 * What the director does at the current time: the phone's camera frame, the spotlight,
 * revealed areas, pulsing players and captions. In the task view: what carries over from
 * the intro, and the areas the hints will show.
 */
function DirectorLayer({ positions, tokenScale }: { positions: Record<string, Pos>; tokenScale: number }) {
  const d = useDerived();
  const lesson = useStudio((s) => s.lesson);
  const mode = useStudio((s) => s.mode);
  const time = useStudio((s) => s.time);
  const tool = useStudio((s) => s.tool);
  const sim = d.preview;
  const snap = useMemo(() => (d.freeze ? snapshot(d.freeze) : null), [d.freeze]);
  const timed = (mode === "intro" || mode === "endings") && sim;
  const cues = timed ? sim.cues : [];
  if (!snap) return null;
  const shape = (z: Parameters<typeof zoneShape>[0]) => zoneShape(z, snap);
  const out: ReactElement[] = [];
  if (timed) {
    const focus = lesson.scene.camera.focus;
    if (cues.some((c) => c.step.kind === "camera")) {
      const base = viewBoxFor(focus, PLAY_AREA_SMALL);
      const cam = cameraAt(cues, time, base, { size: PLAY_AREA_SMALL, focus, posAt: (t) => frameAt(sim, t)?.players ?? {} });
      out.push(<rect key="cam" x={cam.x} y={cam.y} width={cam.w} height={cam.h} fill="none" stroke={COLORS.flood} strokeWidth={0.35} strokeDasharray="2 1" data-pst-camera="" />);
      out.push(
        <text key="camt" x={cam.x + 0.8} y={cam.y + 2.4} fontSize={2} fill={COLORS.flood} fontWeight={700}>
          Phone
        </text>,
      );
    }
    const spot = spotlightAt(cues, time);
    if (spot) {
      const holes =
        "zone" in spot.on
          ? [shape(spot.on.zone)].filter((x): x is Shape => !!x)
          : spot.on.players.flatMap((id) => (positions[id] ? [{ kind: "circle" as const, c: { x: positions[id]!.x, y: positions[id]!.y }, rM: 4 }] : []));
      out.push(
        <g key="spot" opacity={spot.alpha} data-pst-spotlight="">
          <defs>
            <mask id="pst-spot-mask" maskUnits="userSpaceOnUse" x={-20} y={-20} width={120} height={150}>
              <rect x={-20} y={-20} width={120} height={150} fill="#fff" />
              {holes.map((h, i) => (
                <g key={i}>{shapeToSvg(h, { fill: "#000" })}</g>
              ))}
            </mask>
          </defs>
          <rect x={-20} y={-20} width={120} height={150} fill={COLORS.navy} mask="url(#pst-spot-mask)" />
        </g>,
      );
    }
    for (const [i, r] of revealsAt(cues, time).entries()) {
      const sh = shape(r.zone);
      if (sh) out.push(<g key={`rv${i}`} opacity={r.alpha}>{shapeToSvg(sh, { fill: COLORS.flood, fillOpacity: 0.16, stroke: COLORS.flood, strokeWidth: 0.25, strokeDasharray: "1.2 0.6" })}</g>);
    }
    for (const id of pulsingAt(cues, time)) {
      const p = positions[id];
      if (p) out.push(<circle key={`pl${id}`} cx={p.x * 0.68} cy={(100 - p.y) * 1.05} r={(1.1 + 1.1) * tokenScale} fill="none" stroke={COLORS.flood} strokeWidth={0.4} />);
    }
    const cap = captionAt(cues, time);
    if (cap) {
      const f = lesson.scene.camera.focus;
      out.push(
        <text key="cap" x={((f.x0 + f.x1) / 2) * 0.68} y={(100 - f.y1) * 1.05 + 4} fontSize={2.6} fontWeight={900} textAnchor="middle" fill={COLORS.flood} stroke={COLORS.navy} strokeWidth={0.4} paintOrder="stroke">
          {cap.ka || cap.en}
        </text>,
      );
    }
  }
  if (mode === "task") {
    // Areas the hints will show, labelled with their level.
    (lesson.hints ?? []).forEach((h, i) => {
      const zones = [...(h.spotlight && "zone" in h.spotlight ? [h.spotlight.zone] : []), ...(h.reveal ?? [])];
      for (const [j, z] of zones.entries()) {
        const sh = shape(z);
        if (!sh) continue;
        out.push(<g key={`h${i}-${j}`} pointerEvents="none">{shapeToSvg(sh, { fill: "none", stroke: "#fff", strokeOpacity: 0.7, strokeWidth: 0.2, strokeDasharray: "0.5 0.5" })}</g>);
        if (sh.kind === "rect")
          out.push(
            <text key={`ht${i}-${j}`} x={sh.x0 * 0.68 + 0.5} y={(100 - sh.y1) * 1.05 + 2} fontSize={1.1} fill="#fff" opacity={0.8}>
              Hint {i + 1}
            </text>,
          );
      }
    });
  }
  if (tool?.kind === "rect") out.push(<text key="draw" x={1} y={-1.5} fontSize={2} fill={COLORS.flood}>Drag on the pitch to draw the area</text>);
  return <g pointerEvents="none">{out}</g>;
}
