import { memo } from "react";
import { toSvg, type P, type Shape } from "@pss/geometry";
import { BALL_R_M, COLORS, TOKEN_R_M } from "./theme";

export interface TokenMeta {
  id: string;
  team: "home" | "away";
  number: number;
  isGK?: boolean;
  highlight?: boolean;
}

export interface Pos {
  x: number;
  y: number;
  facing: number;
}

const sv = (p: P) => toSvg(p);
const pts = (ps: readonly P[]) =>
  ps
    .map((p) => {
      const s = sv(p);
      return `${s.sx.toFixed(2)},${s.sy.toFixed(2)}`;
    })
    .join(" ");

export function shapeToSvg(shape: Shape, props: Record<string, unknown>) {
  switch (shape.kind) {
    case "rect": {
      const a = sv({ x: shape.x0, y: shape.y1 });
      const b = sv({ x: shape.x1, y: shape.y0 });
      return <rect x={a.sx} y={a.sy} width={b.sx - a.sx} height={b.sy - a.sy} {...props} />;
    }
    case "circle": {
      const c = sv(shape.c);
      return <circle cx={c.sx} cy={c.sy} r={shape.rM} {...props} />;
    }
    case "polygon":
      return shape.pts.length >= 3 ? <polygon points={pts(shape.pts)} {...props} /> : null;
    case "segment": {
      const a = sv(shape.a);
      const b = sv(shape.b);
      return <line x1={a.sx} y1={a.sy} x2={b.sx} y2={b.sy} {...props} />;
    }
    case "point": {
      const c = sv(shape.p);
      return <circle cx={c.sx} cy={c.sy} r={0.6} {...props} />;
    }
  }
}

/** A player token: shirt colour, number, facing wedge, highlight ring for the child's player. */
export const Token = memo(function Token({ meta, pos, touchable, selected, dim, scale = 1 }: { meta: TokenMeta; pos: Pos; touchable?: boolean; selected?: boolean; dim?: boolean; scale?: number }) {
  const s = sv(pos);
  const fill = meta.isGK ? (meta.team === "home" ? COLORS.keeperHome : COLORS.keeperAway) : meta.team === "home" ? COLORS.home : COLORS.away;
  const ink = meta.team === "home" ? COLORS.homeInk : COLORS.awayInk;
  return (
    <g transform={`translate(${s.sx.toFixed(3)} ${s.sy.toFixed(3)})${scale !== 1 ? ` scale(${scale.toFixed(3)})` : ""}`} opacity={dim ? 0.55 : 1} data-pss-token={meta.id}>
      {(meta.highlight || selected) && <circle r={TOKEN_R_M + 0.65} fill="none" stroke={COLORS.flood} strokeWidth={0.3} />}
      {touchable && !selected && <circle className="pss-pulse" r={TOKEN_R_M + 0.65} fill="none" stroke={COLORS.flood} strokeWidth={0.18} />}
      <g transform={`rotate(${pos.facing.toFixed(1)})`}>
        <path d={`M -0.55 ${-TOKEN_R_M + 0.15} L 0 ${-TOKEN_R_M - 0.75} L 0.55 ${-TOKEN_R_M + 0.15} Z`} fill={fill} />
      </g>
      <circle r={TOKEN_R_M} fill={fill} stroke={COLORS.navy} strokeWidth={0.14} />
      <text y={0.05} textAnchor="middle" dominantBaseline="central" fontSize={1.2} fontWeight={800} fill={ink}>
        {meta.number}
      </text>
    </g>
  );
});

export const Ball = memo(function Ball({ at, trail, scale = 1 }: { at: P; trail?: readonly P[]; scale?: number }) {
  const s = sv(at);
  const r = BALL_R_M * scale;
  return (
    <g pointerEvents="none">
      {trail?.map((p, i) => {
        const q = sv(p);
        const k = (i + 1) / (trail.length + 1);
        return <circle key={i} cx={q.sx} cy={q.sy} r={BALL_R_M * (0.4 + 0.6 * k)} fill="#fff" opacity={0.5 * k} />;
      })}
      <circle cx={s.sx} cy={s.sy} r={r} fill="#fff" stroke={COLORS.navy} strokeWidth={0.08 * scale} />
      <circle cx={s.sx} cy={s.sy} r={r * 0.38} fill={COLORS.navy} />
    </g>
  );
});

/** A glowing pass line (open lane) or an arrow (pass sequence). */
export function PassLine({ from, to, kind }: { from: P; to: P; kind: "lane" | "arrow" | "blocked" }) {
  const a = sv(from);
  const b = sv(to);
  if (kind === "lane") {
    return (
      <g pointerEvents="none">
        <line x1={a.sx} y1={a.sy} x2={b.sx} y2={b.sy} stroke={COLORS.flood} strokeWidth={1.1} strokeOpacity={0.22} strokeLinecap="round" />
        <line x1={a.sx} y1={a.sy} x2={b.sx} y2={b.sy} stroke={COLORS.flood} strokeWidth={0.3} strokeLinecap="round" />
      </g>
    );
  }
  const dx = b.sx - a.sx;
  const dy = b.sy - a.sy;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const end = { x: b.sx - ux * (TOKEN_R_M + 0.5), y: b.sy - uy * (TOKEN_R_M + 0.5) };
  const start = { x: a.sx + ux * (TOKEN_R_M + 0.3), y: a.sy + uy * (TOKEN_R_M + 0.3) };
  const head = `M ${end.x} ${end.y} L ${end.x - ux * 1.4 - uy * 0.8} ${end.y - uy * 1.4 + ux * 0.8} L ${end.x - ux * 1.4 + uy * 0.8} ${end.y - uy * 1.4 - ux * 0.8} Z`;
  const col = kind === "blocked" ? COLORS.wrong : COLORS.flood;
  return (
    <g pointerEvents="none">
      <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke={col} strokeWidth={0.35} strokeDasharray={kind === "blocked" ? "0.8 0.6" : undefined} />
      <path d={head} fill={col} />
    </g>
  );
}

/** The child's drawn run, with an arrowhead and a marker where the pass will be played. */
export function RunPath({ path, passAt }: { path: readonly P[]; passAt?: P }) {
  if (path.length < 2) return null;
  const last = sv(path[path.length - 1]!);
  const prev = sv(path[Math.max(0, path.length - 4)]!);
  const dx = last.sx - prev.sx;
  const dy = last.sy - prev.sy;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const head = `M ${last.sx + ux * 0.6} ${last.sy + uy * 0.6} L ${last.sx - ux * 1.2 - uy * 0.9} ${last.sy - uy * 1.2 + ux * 0.9} L ${last.sx - ux * 1.2 + uy * 0.9} ${last.sy - uy * 1.2 - ux * 0.9} Z`;
  const pa = passAt ? sv(passAt) : null;
  return (
    <g pointerEvents="none">
      <polyline points={pts(path)} fill="none" stroke={COLORS.navy} strokeOpacity={0.35} strokeWidth={0.9} strokeLinejoin="round" strokeLinecap="round" />
      <polyline points={pts(path)} fill="none" stroke={COLORS.flood} strokeWidth={0.4} strokeDasharray="1.1 0.7" strokeLinejoin="round" strokeLinecap="round" />
      <path d={head} fill={COLORS.flood} />
      {pa && <circle cx={pa.sx} cy={pa.sy} r={0.7} fill={COLORS.navy} stroke={COLORS.flood} strokeWidth={0.25} />}
    </g>
  );
}

/** A choose option: a ring with its letter. */
export function OptionMark({ at, label, picked }: { at: P; label: string; picked?: boolean }) {
  const s = sv(at);
  return (
    <g transform={`translate(${s.sx} ${s.sy})`}>
      <circle r={1.7} fill={picked ? COLORS.flood : "rgba(10,27,46,.55)"} stroke={COLORS.flood} strokeWidth={0.25} strokeDasharray={picked ? undefined : "0.7 0.45"} />
      <text textAnchor="middle" dominantBaseline="central" fontSize={1.4} fontWeight={800} fill={picked ? COLORS.navy : "#fff"}>
        {label}
      </text>
    </g>
  );
}

/** Where a dragged player started, so the child can see the move. */
export function Ghost({ at }: { at: P }) {
  const s = sv(at);
  return <circle cx={s.sx} cy={s.sy} r={TOKEN_R_M} fill="none" stroke="#fff" strokeOpacity={0.5} strokeWidth={0.12} strokeDasharray="0.5 0.4" pointerEvents="none" />;
}

/** Rotate handle: drag it to turn the player's body. */
export function RotateHandle({ at, facing, distM }: { at: P; facing: number; distM: number }) {
  const s = sv(at);
  return (
    <g transform={`translate(${s.sx} ${s.sy}) rotate(${facing})`} pointerEvents="none">
      <line x1={0} y1={-TOKEN_R_M} x2={0} y2={-distM + 0.9} stroke={COLORS.flood} strokeWidth={0.18} />
      <circle cy={-distM} r={0.9} fill={COLORS.navy} stroke={COLORS.flood} strokeWidth={0.25} />
      <path d={`M -0.45 ${-distM + 0.15} A 0.5 0.5 0 1 1 0.45 ${-distM + 0.15}`} fill="none" stroke={COLORS.flood} strokeWidth={0.15} />
    </g>
  );
}
