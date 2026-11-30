import React from "react";
import type { Overlay } from "@steadyball/content";
import { CENTRE_CIRCLE_R_M, PENALTY_AREA_DEPTH_M, PENALTY_SPOT_DIST_M } from "@steadyball/geometry";
import { pick, type Lang } from "@steadyball/i18n";
import {
  holdAt,
  keyframeAt,
  liveOverlayFrames,
  overlayPrims,
  type Prim,
  type Timeline,
} from "@steadyball/playback";
import { TICK_MS, snapshot, type SimState } from "@steadyball/sim";
import {
  BOARDS_Y,
  BOARD_H,
  CROWD_COLORS,
  FIGURE_M,
  FIGURE_U,
  GRASS,
  INK,
  RING,
  TAG_Y_U,
  arrowColor,
  arrowPoints,
  arrowWidthM,
  ballSvg,
  ballShadow,
  boards,
  crowd,
  drawOrder,
  drawnAt,
  figurePose,
  figureSvg,
  goal,
  kitOf,
  lookOf,
  rolls,
  sample,
  strides,
  stripes,
  tipAt,
  tvMatrix,
  type Matrix3,
} from "@steadyball/visuals";
import { PITCH, type ReelBeat } from "./plan.ts";

/**
 * The pitch of a reel frame (E280), painted as SVG from the app's own numbers: the timeline's
 * camera per frame, the TV tilt (E273), the stadium, players, ball and drawings of
 * `@steadyball/visuals` (E275–E277) and the director effects (E278–E279). SVG has no perspective
 * transform, so every ground point is projected here, the way the app's matrix does it.
 */
const M: Matrix3 = tvMatrix(PITCH.w, PITCH.h);

interface View {
  cx: number;
  cy: number;
  /** px per metre, flat */
  s: number;
}
const viewAt = (tl: Timeline, f: number): View => {
  const w = tl.cam[f * 3 + 2] ?? tl.base.w;
  return { cx: tl.cam[f * 3] ?? tl.base.x, cy: tl.cam[f * 3 + 1] ?? tl.base.y, s: PITCH.w / w };
};
function P(v: View, mx: number, my: number) {
  const fx = (mx - v.cx) * v.s;
  const fy = (my - v.cy) * v.s;
  const w = M[6] * fx + M[7] * fy + M[8];
  return { x: (M[0] * fx + M[1] * fy + M[2]) / w, y: (M[3] * fx + M[4] * fy + M[5]) / w, k: 1 / w };
}
const d = (v: View, pts: readonly { x: number; y: number }[], close = true) =>
  pts
    .map((p, i) => {
      const q = P(v, p.x, p.y);
      return `${i ? "L" : "M"}${q.x.toFixed(1)} ${q.y.toFixed(1)}`;
    })
    .join("") + (close ? "Z" : "");
const circle = (c: { x: number; y: number }, r: number, n = 44, a0 = 0, a1 = Math.PI * 2) =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = a0 + ((a1 - a0) * i) / n;
    return { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r };
  });
const rect = (x0: number, y0: number, x1: number, y1: number) => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
];
/** Metres → px at a point. */
const px = (v: View, m: number, at: { x: number; y: number }) => m * v.s * P(v, at.x, at.y).k;

/* ── the stadium ── */
const CROWD = crowd();
const ARC_HALF = Math.acos((PENALTY_AREA_DEPTH_M - PENALTY_SPOT_DIST_M) / CENTRE_CIRCLE_R_M);

function Stadium({ v, ripple }: { v: View; ripple: number }) {
  const chalk = { stroke: "rgba(255,255,255,0.92)", strokeWidth: Math.max(2.5, v.s * 0.2), fill: "none" };
  const L = 105;
  const lines: string[] = [d(v, rect(0, 0, 68, L)), d(v, [{ x: 0, y: L / 2 }, { x: 68, y: L / 2 }], false)];
  lines.push(d(v, circle({ x: 34, y: L / 2 }, CENTRE_CIRCLE_R_M, 60)));
  for (const top of [true, false]) {
    const y = (m: number) => (top ? m : L - m);
    lines.push(d(v, [{ x: 13.84, y: y(0) }, { x: 13.84, y: y(16.5) }, { x: 54.16, y: y(16.5) }, { x: 54.16, y: y(0) }], false));
    lines.push(d(v, [{ x: 24.84, y: y(0) }, { x: 24.84, y: y(5.5) }, { x: 43.16, y: y(5.5) }, { x: 43.16, y: y(0) }], false));
    const a0 = top ? Math.PI / 2 - ARC_HALF : -Math.PI / 2 - ARC_HALF;
    lines.push(d(v, circle({ x: 34, y: y(PENALTY_SPOT_DIST_M) }, CENTRE_CIRCLE_R_M, 24, a0, a0 + 2 * ARC_HALF), false));
  }
  const g = goal(ripple);
  const up3 = (p: readonly [number, number, number]) => {
    const q = P(v, p[0], p[1]);
    return `${q.x.toFixed(1)} ${(q.y - p[2] * v.s * q.k).toFixed(1)}`;
  };
  const poly3 = (pts: readonly (readonly [number, number, number])[]) => pts.map((p, i) => `${i ? "L" : "M"}${up3(p)}`).join("");
  return (
    <g>
      <rect x={0} y={0} width={PITCH.w} height={PITCH.h} fill={GRASS.night} />
      <path d={d(v, rect(-60, -60, 128, BOARDS_Y))} fill={GRASS.stand} />
      {CROWD.map((c, i) => {
        const q = P(v, c.x, c.y);
        return <circle key={i} cx={q.x} cy={q.y} r={Math.max(1.5, c.r * v.s * q.k)} fill={CROWD_COLORS[c.color]} opacity={0.55} />;
      })}
      <path d={d(v, rect(-60, BOARDS_Y, 128, 180))} fill={GRASS.beyond} />
      {stripes()
        .filter((s) => s.y1 > BOARDS_Y)
        .map((s, i) => (
          <path key={i} d={d(v, rect(-8, Math.max(s.y0, BOARDS_Y), 76, s.y1))} fill={s.light ? GRASS.b : GRASS.a} />
        ))}
      {lines.map((l, i) => (
        <path key={i} d={l} {...chalk} />
      ))}
      {boards().map((b, i) => {
        const a = P(v, b.x0, BOARDS_Y);
        const c = P(v, b.x1, BOARDS_Y);
        const h = BOARD_H * v.s * a.k;
        return (
          <g key={i}>
            <path d={`M${a.x} ${a.y}L${c.x} ${c.y}L${c.x} ${c.y - h}L${a.x} ${a.y - h}Z`} fill={b.alt ? INK.card : INK.bg} stroke={INK.cyan} strokeWidth={1.5} />
            <text x={(a.x + c.x) / 2} y={a.y - h * 0.28} fill={b.alt ? INK.cyan : INK.gold} fontSize={h * 0.62} fontFamily="'Exo 2', sans-serif" fontWeight={800} textAnchor="middle">
              STEADYBALL
            </text>
          </g>
        );
      })}
      {g.net.map((l, i) => (
        <path key={i} d={poly3(l)} stroke="#fff" strokeOpacity={0.42} strokeWidth={1.4} fill="none" />
      ))}
      <path d={poly3(g.frame)} stroke="#fff" strokeWidth={Math.max(3, v.s * 0.2)} fill="none" strokeLinejoin="round" />
    </g>
  );
}

/* ── drawings ── */
function PrimView({ p, v, lang, breath }: { p: Prim; v: View; lang: Lang; breath: number }) {
  const W = (w: number | undefined, at: { x: number; y: number }) => (w === undefined ? 2 : Math.max(2, px(v, w, at)));
  const dash = (ds: number[] | undefined, at: { x: number; y: number }) => (ds ? ds.map((x) => px(v, x, at)).join(" ") : undefined);
  switch (p.kind) {
    case "poly":
    case "circle": {
      const pts = p.kind === "poly" ? p.pts : circle(p.c, p.r);
      const at = p.kind === "poly" ? pts[0]! : p.c;
      const path = d(v, pts);
      const op = p.breathe ? 0.55 + 0.45 * breath : 1;
      return (
        <g opacity={op}>
          {p.kind === "circle" && p.glow && !p.stroke && <path d={d(v, circle(p.c, p.r * 1.8))} fill={p.fill} opacity={0.3} />}
          <path d={path} fill={p.fill} />
          {p.stroke && (
            <>
              {p.glow && <path d={path} fill="none" stroke={p.stroke} strokeOpacity={0.28} strokeWidth={W(p.width, at) * 4} strokeLinejoin="round" />}
              <path d={path} fill="none" stroke={p.stroke} strokeWidth={W(p.width, at)} strokeDasharray={dash(p.dash, at)} strokeLinejoin="round" />
            </>
          )}
        </g>
      );
    }
    case "line":
    case "polyline": {
      const pts = p.kind === "line" ? [p.a, p.b] : p.pts;
      const path = d(v, pts, false);
      const w = W(p.width, pts[0]!);
      return (
        <g>
          {p.glow && <path d={path} fill="none" stroke={p.color} strokeOpacity={0.28} strokeWidth={w * 4} strokeLinecap="round" />}
          <path d={path} fill="none" stroke={p.color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={p.kind === "line" ? dash(p.dash, p.a) : undefined} />
        </g>
      );
    }
    case "text": {
      const q = P(v, p.at.x, p.at.y);
      const label = pick(p.text, lang);
      const fs = 30;
      const w = label.length * fs * 0.6 + 26;
      return (
        <g transform={`translate(${q.x} ${q.y})`}>
          {p.bg && <rect x={-w / 2} y={-fs * 1.05} width={w} height={fs * 1.5} rx={fs * 0.4} fill={p.bg} />}
          <text y={0} textAnchor="middle" fontFamily="'Exo 2', 'Georgian Condensed', sans-serif" fontWeight={800} fontSize={fs} fill={p.color}>
            {label}
          </text>
        </g>
      );
    }
  }
}

function ArrowsView({ b, v, t }: { b: ReelBeat; v: View; t: number }) {
  const order = b.tl.ids;
  const at = (ref: string | { x: number; y: number }) => {
    if (typeof ref !== "string") return { x: ref.x * 0.68, y: (100 - ref.y) * 1.05 };
    const k = order.indexOf(ref);
    return k < 0 ? null : { x: b.tl.px[k]?.[0] ?? 0, y: b.tl.py[k]?.[0] ?? 0 };
  };
  const arrows = drawOrder(b.overlays.filter((o): o is Extract<Overlay, { kind: "arrow" }> => o.kind === "arrow"));
  const drawT = t - b.start;
  return (
    <g>
      {arrows.map((o, slot) => {
        const a = at(o.from);
        const c = at(o.to);
        if (!a || !c) return null;
        const pts = arrowPoints(a, c, o.style, o.bend ?? 0);
        const s = sample(pts);
        const u = drawnAt(slot, drawT);
        if (u <= 0) return null;
        const keep = pts.filter((_, i) => (s.cum[i] ?? 0) <= s.total * u);
        const tip = tipAt(s, u);
        keep.push({ x: tip.x, y: tip.y });
        const color = arrowColor(o.style, o.tone);
        const wpx = Math.max(5, px(v, arrowWidthM(v.s), a));
        const path = d(v, keep, false);
        const q = P(v, tip.x, tip.y);
        const back = P(v, tip.x - Math.cos(tip.angle) * 1.5, tip.y - Math.sin(tip.angle) * 1.5);
        const ang = Math.atan2(q.y - back.y, q.x - back.x);
        const h = wpx * 2.6;
        const head = `M${q.x + Math.cos(ang) * h * 0.6} ${q.y + Math.sin(ang) * h * 0.6}L${q.x + Math.cos(ang + 2.5) * h} ${q.y + Math.sin(ang + 2.5) * h}L${q.x + Math.cos(ang - 2.5) * h} ${q.y + Math.sin(ang - 2.5) * h}Z`;
        const dash = o.style === "pass" ? `${wpx * 2.2} ${wpx * 1.6}` : undefined;
        const mid = tipAt(s, 0.45);
        const mq = P(v, mid.x, mid.y);
        return (
          <g key={slot}>
            <path d={path} fill="none" stroke="#000" strokeOpacity={0.25} strokeWidth={wpx * 1.5} strokeLinecap="round" strokeDasharray={dash} />
            <path d={path} fill="none" stroke={color} strokeWidth={wpx} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={dash} />
            <path d={head} fill={color} />
            {o.order !== undefined && u > 0.45 && (
              <g transform={`translate(${mq.x} ${mq.y - 46})`}>
                <circle r={28} fill={INK.bg} stroke={color} strokeWidth={5} />
                <text y={11} textAnchor="middle" fontFamily="'Exo 2', sans-serif" fontWeight={800} fontSize={32} fill={color}>
                  {o.order}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}

/* ── players and ball ── */
type Runs = { phase: number[]; amp: number[] }[];
const runsCache = new WeakMap<Timeline, { runs: Runs; spin: number[]; live: Prim[][] | null }>();
function prepared(b: ReelBeat) {
  let r = runsCache.get(b.tl);
  if (!r) {
    const clip = b.played.clip;
    r = {
      runs: b.tl.px.map((xs, k) => strides(xs, b.tl.py[k] ?? [], TICK_MS)),
      spin: rolls(b.tl.bx, b.tl.by),
      live: clip.kind === "play" ? liveOverlayFrames(clip.sim, b.overlays, b.played.final) : null,
    };
    runsCache.set(b.tl, r);
  }
  return r;
}

function Players({ b, v, f, you, pulse, lit }: { b: ReelBeat; v: View; f: number; you: string; pulse: Set<string>; lit: Set<string> | null }) {
  const { runs } = prepared(b);
  const players = b.tl.ids
    .map((id, k) => ({ id, k, y: b.tl.py[k]?.[f] ?? 0 }))
    .sort((a, c) => a.y - c.y);
  return (
    <g>
      {players.map(({ id, k }) => {
        if (lit && !lit.has(id)) return null;
        const p = PLAYERS.get(id);
        if (!p) return null;
        const x = b.tl.px[k]?.[f] ?? 0;
        const y = b.tl.py[k]?.[f] ?? 0;
        const q = P(v, x, y);
        const u = Math.max((FIGURE_M * v.s) / FIGURE_U, minU(v)) * q.k;
        const view = p.team === "home" ? "back" : "front";
        const pose = figurePose(runs[k]?.phase[f] ?? 0, runs[k]?.amp[f] ?? 0, lookOf(b.tl.pf[k]?.[f] ?? 0, view));
        const me = !!p.highlight && p.team === "home";
        const svg = figureSvg({ view, kit: kitOf(p.team, !!p.isGK), num: p.number, pose, me, id: `${id}` });
        return (
          <g key={id}>
            <g transform={`translate(${q.x} ${q.y}) scale(${u})`}>
              {pulse.has(id) && <ellipse rx={RING.rx} ry={RING.ry} fill="none" stroke={INK.cyan} strokeWidth={RING.width} />}
              <g dangerouslySetInnerHTML={{ __html: svg }} />
            </g>
            {me && (
              <g transform={`translate(${q.x} ${q.y + (TAG_Y_U + pose.bob) * u - 12})`}>
                <rect x={-you.length * 13 - 22} y={-44} width={you.length * 26 + 44} height={44} rx={12} fill={INK.gold} />
                <path d="M-10 0 L0 12 L10 0Z" fill={INK.gold} />
                <text y={-12} textAnchor="middle" fontFamily="'Exo 2', 'Georgian Condensed', sans-serif" fontWeight={800} fontSize={30} fill={INK.bg}>
                  {you}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </g>
  );
}
/**
 * The app's smallest player (E275): never smaller than its old 14 px token on a 390 px wide phone,
 * scaled to the reel's 1080 px.
 */
const PHONE = PITCH.w / 390;
export const minU = (v: View) => 0.36 * Math.min(Math.max(14 * PHONE, 1.1 * v.s), 2.4 * v.s);

/** The scene's players by id (set per reel). */
export const PLAYERS = new Map<string, { team: "home" | "away"; number: number; isGK?: boolean | undefined; highlight?: boolean | undefined }>();

function Ball({ b, v, f }: { b: ReelBeat; v: View; f: number }) {
  const { spin } = prepared(b);
  const off = (b.tl.bh[f] ?? 0) * 0.9;
  const q = P(v, (b.tl.bx[f] ?? 0) + off, (b.tl.by[f] ?? 0) + off * 0.4);
  const r = Math.max(8, 0.55 * v.s * 1.2) * q.k;
  const sh = ballShadow(0);
  return (
    <g transform={`translate(${q.x} ${q.y})`}>
      <ellipse rx={r * sh.scale} ry={r * 0.38} fill="#000" opacity={sh.alpha} />
      <g transform={`translate(0 ${-r}) scale(${r})`} dangerouslySetInnerHTML={{ __html: ballSvg(spin[f] ?? 0) }} />
    </g>
  );
}

function Cones({ b, v, f }: { b: ReelBeat; v: View; f: number }) {
  return (
    <g>
      {b.tl.ids.map((id, k) => {
        const p = PLAYERS.get(id);
        if (!p || p.team !== "home" || p.isGK) return null;
        const x = b.tl.px[k]?.[f] ?? 0;
        const y = b.tl.py[k]?.[f] ?? 0;
        const face = (((b.tl.pf[k]?.[f] ?? 0) - 90) * Math.PI) / 180;
        const len = 14;
        const half = (32 * Math.PI) / 180;
        const pts = [{ x, y }, ...circle({ x, y }, len, 12, face - half, face + half)];
        const a = P(v, x, y);
        const tip = P(v, x + Math.cos(face) * len, y + Math.sin(face) * len);
        return (
          <g key={id}>
            <defs>
              <linearGradient id={`cone-${id}`} gradientUnits="userSpaceOnUse" x1={a.x} y1={a.y} x2={tip.x} y2={tip.y}>
                <stop offset="0" stopColor="#fff" stopOpacity={0.42} />
                <stop offset="0.25" stopColor="#fff" stopOpacity={0.42} />
                <stop offset="1" stopColor="#fff" stopOpacity={0} />
              </linearGradient>
            </defs>
            <path d={d(v, pts)} fill={`url(#cone-${id})`} />
          </g>
        );
      })}
    </g>
  );
}

/* ── the whole pitch at one moment ── */
export function PitchPicture({ b, t, lang, you }: { b: ReelBeat; t: number; lang: Lang; you: string }) {
  const clip = b.played.clip;
  const wall = Math.max(0, t - b.playStart);
  const k = Math.min(b.tl.wallToFrame.length - 1, Math.floor(wall / TICK_MS));
  const f = b.tl.wallToFrame[k] ?? 0;
  const playing = clip.kind === "play" && wall < b.tl.durationMs;
  const v = viewAt(b.tl, f);
  const dir = b.tl.directorStates[b.tl.director[f] ?? 0];
  const { live } = prepared(b);
  const final: SimState = clip.kind === "play" ? (clip.rewindTo ?? clip.sim.final) : clip.state;
  const others = b.overlays.filter((o) => o.kind !== "arrow");
  let prims: Prim[];
  if (playing && live && live.length) prims = live[Math.min(live.length - 1, keyframeAt(f, live.length))] ?? [];
  else {
    const snap = snapshot(final);
    prims = others.flatMap((o) => {
      try {
        return overlayPrims(o, snap);
      } catch {
        return [];
      }
    });
  }
  const breath = 0.5 + 0.5 * Math.sin((t / 1300) * Math.PI);
  // Freeze, rewind, goal (E278, E279)
  const hold = holdAt(b.tl.holds, wall);
  const frozen = hold >= 0;
  const rewinding = b.tl.rewindFrom !== null && wall >= b.tl.rewindFrom && wall < b.tl.durationMs;
  const goalAt = goalWall(b);
  const sinceGoal = goalAt === null ? -1 : wall - goalAt;
  const ripple = sinceGoal >= 0 && sinceGoal < 1500 ? 1 - sinceGoal / 1500 : 0;
  const spot = dir?.spot ?? null;
  const lit = spot && "players" in spot.on ? new Set(spot.on.players) : null;
  const pulse = new Set(dir?.pulse ?? []);
  const tint = b.played.beat.tag === "wrong" ? { c: INK.red, o: 0.1 } : b.played.beat.tag === "right" ? { c: INK.cyan, o: 0.08 } : null;
  return (
    <svg width={PITCH.w} height={PITCH.h} viewBox={`0 0 ${PITCH.w} ${PITCH.h}`}>
      <defs>
        <filter id="grey">
          <feColorMatrix type="saturate" values="0.35" />
        </filter>
        <radialGradient id="vig" cx="50%" cy="55%" r="75%">
          <stop offset="55%" stopColor="#000" stopOpacity={0} />
          <stop offset="100%" stopColor="#0B0726" stopOpacity={0.6} />
        </radialGradient>
      </defs>
      <g filter={frozen ? "url(#grey)" : undefined}>
        <Stadium v={v} ripple={ripple} />
        {prims.map((p, i) => (
          <PrimView key={i} p={p} v={v} lang={lang} breath={breath} />
        ))}
        <ArrowsView b={b} v={v} t={t} />
        <Cones b={b} v={v} f={f} />
        <Players b={b} v={v} f={f} you={you} pulse={pulse} lit={null} />
        <Ball b={b} v={v} f={f} />
        {spot && <rect x={0} y={0} width={PITCH.w} height={PITCH.h} fill="#020617" opacity={spot.alpha} />}
        {lit && <Players b={b} v={v} f={f} you={you} pulse={pulse} lit={lit} />}
        <rect x={0} y={0} width={PITCH.w} height={PITCH.h} fill="url(#vig)" />
        {tint && <rect x={0} y={0} width={PITCH.w} height={PITCH.h} fill={tint.c} opacity={tint.o} />}
      </g>
      {(dir?.pointer ?? []).map((id) => {
        const kk = b.tl.ids.indexOf(id);
        if (kk < 0) return null;
        const q = P(v, b.tl.px[kk]?.[f] ?? 0, b.tl.py[kk]?.[f] ?? 0);
        const above = Math.max((FIGURE_M * v.s) / FIGURE_U, minU(v)) * q.k * 13.5 + 14 + Math.abs(Math.sin(t / 160)) * 24;
        return (
          <path key={id} transform={`translate(${q.x} ${q.y - above}) scale(2)`} d="M0 0 L-17 -22 L-7 -22 L-7 -50 L7 -50 L7 -22 L17 -22 Z" fill={INK.gold} stroke={INK.bg} strokeWidth={3} strokeLinejoin="round" />
        );
      })}
      {frozen && (
        <g>
          <rect x={0} y={0} width={PITCH.w} height={PITCH.h} fill="#fff" opacity={Math.max(0, 1 - hold / 180) * 0.75} />
          <g transform="translate(80 70)">
            <rect x={-50} y={-40} width={100} height={80} rx={18} fill={INK.white} />
            <path d="M-18 -22 h12 v44 h-12 Z M6 -22 h12 v44 h-12 Z" fill={INK.bg} />
          </g>
        </g>
      )}
      {rewinding && (
        <g>
          {Array.from({ length: 6 }, (_, i) => (
            <rect key={i} x={0} y={((wall - (b.tl.rewindFrom ?? 0)) * 0.9 * 2.6 + i * 211 * 2.6) % PITCH.h} width={PITCH.w} height={6} fill="#fff" opacity={0.25} />
          ))}
          <g transform="translate(90 70)">
            <rect x={-60} y={-40} width={120} height={80} rx={18} fill={INK.pink} />
            <path d="M2 -20 L-22 0 L2 20 Z M26 -20 L2 0 L26 20 Z" fill={INK.bg} />
          </g>
        </g>
      )}
      {sinceGoal >= 0 && sinceGoal < 2200 && <GoalWord since={sinceGoal} />}
    </svg>
  );
}

function goalWall(b: ReelBeat): number | null {
  const shot = b.tl.events.find((e) => e.kind === "shot" && e.result === "goal");
  if (!shot) return null;
  const from = Math.round(shot.t / TICK_MS);
  let gf = Math.min(b.tl.frames - 1, from + 30);
  for (let i = from; i < b.tl.frames; i++)
    if ((b.tl.by[i] ?? 99) <= 0.3) {
      gf = i;
      break;
    }
  const k = b.tl.wallToFrame.findIndex((x) => x >= gf);
  return (k < 0 ? b.tl.wallToFrame.length - 1 : k) * TICK_MS;
}

function GoalWord({ since }: { since: number }) {
  const u = Math.min(1, since / 260);
  const s = 1 + 2.70158 * (u - 1) ** 3 + 1.70158 * (u - 1) ** 2;
  const fade = since > 1900 ? Math.max(0, 1 - (since - 1900) / 300) : 1;
  const pieces = Array.from({ length: 60 }, (_, i) => {
    const r = (n: number) => {
      const x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
      return x - Math.floor(x);
    };
    const ss = since - r(i + 3) * 260;
    const y = ss < 0 ? -40 : -20 + ss * (0.9 + r(i + 7) * 0.9);
    const x = r(i) * PITCH.w + Math.sin(ss / 300 + i) * 40;
    return (
      <rect key={i} x={x} y={y} width={18} height={28} rx={3} fill={[INK.cyan, INK.gold, INK.pink, INK.white][i % 4]} transform={`rotate(${ss * 0.4 + i * 40} ${x} ${y})`} />
    );
  });
  return (
    <g opacity={fade}>
      {pieces}
      <text x={PITCH.w / 2} y={PITCH.h * 0.32} textAnchor="middle" fontFamily="'Exo 2', sans-serif" fontStyle="italic" fontWeight={900} fontSize={150 * Math.max(0, s)} fill={INK.gold} stroke={INK.bg} strokeWidth={10} paintOrder="stroke">
        GOAL!
      </text>
    </g>
  );
}
