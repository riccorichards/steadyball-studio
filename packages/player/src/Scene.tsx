import { memo } from "react";
import { toSvg, type P, type Shape } from "@pss/geometry";
import { BALL_R_M, COLORS, TOKEN_R_M, VISION_CONE } from "./theme";

export interface TokenMeta {
  id: string;
  team: "home" | "away";
  number: number;
  isGK?: boolean;
  highlight?: boolean;
  /** Short role shown under the token (CB, DM…). */
  role?: string;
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

/** Shirt colours for a player: fill, outline, number. The child's own player is yellow with a cyan outline. */
export function tokenColors(meta: Pick<TokenMeta, "team" | "isGK" | "highlight">) {
  if (meta.highlight && meta.team === "home") return { fill: COLORS.avatar, stroke: COLORS.flood, ink: COLORS.avatarInk };
  if (meta.isGK) return meta.team === "home" ? { fill: COLORS.keeperHome, stroke: COLORS.keeperHomeStroke, ink: "#fff" } : { fill: COLORS.keeperAway, stroke: COLORS.keeperAwayStroke, ink: "#fff" };
  return meta.team === "home" ? { fill: COLORS.home, stroke: COLORS.homeStroke, ink: COLORS.homeInk } : { fill: COLORS.away, stroke: COLORS.awayStroke, ink: COLORS.awayInk };
}

/**
 * A player token: a shadow, a facing arrow, the shirt with its number and the role underneath.
 * The child's player glows; players the child can move breathe with a cyan halo.
 */
export const Token = memo(function Token({ meta, pos, touchable, selected, dim, scale = 1, showRole }: { meta: TokenMeta; pos: Pos; touchable?: boolean; selected?: boolean; dim?: boolean; scale?: number; showRole?: boolean }) {
  const s = sv(pos);
  const r = TOKEN_R_M * scale;
  const c = tokenColors(meta);
  const avatar = !!meta.highlight && meta.team === "home";
  return (
    <g transform={`translate(${s.sx.toFixed(3)} ${s.sy.toFixed(3)})`} opacity={dim ? 0.55 : 1} data-pss-token={meta.id}>
      <ellipse cx={0} cy={r * 0.9} rx={r * 0.9} ry={r * 0.26} fill="rgba(0,0,0,0.35)" />
      {(avatar || touchable) && <circle className="pss-halo" r={r * 1.55} fill={COLORS.flood} opacity={0.2} />}
      {selected && <circle r={r * 1.38} fill="none" stroke={COLORS.flood} strokeWidth={r * 0.14} filter="url(#pss-glow)" />}
      <g transform={`rotate(${pos.facing.toFixed(1)})`} data-pss-body="">
        <polygon points={`0,${-r * 1.55} ${-r * 0.36},${-r * 1.04} ${r * 0.36},${-r * 1.04}`} fill={c.stroke} />
        {/* Shoulders and hands, across the facing: the body shape (open or closed) reads at a glance. */}
        <line x1={-r * 1.28} y1={r * 0.08} x2={r * 1.28} y2={r * 0.08} stroke={c.stroke} strokeWidth={r * 0.5} strokeLinecap="round" />
        <circle cx={-r * 1.36} cy={-r * 0.12} r={r * 0.27} fill={c.fill} stroke={c.stroke} strokeWidth={r * 0.1} />
        <circle cx={r * 1.36} cy={-r * 0.12} r={r * 0.27} fill={c.fill} stroke={c.stroke} strokeWidth={r * 0.1} />
      </g>
      <circle r={r} fill={c.fill} stroke={c.stroke} strokeWidth={r * (avatar ? 0.21 : 0.16)} {...(avatar ? { filter: "url(#pss-glow)" } : {})} />
      <text y={r * 0.3} textAnchor="middle" fontSize={r * (avatar ? 0.92 : 0.86)} fontWeight={avatar ? 900 : 800} fill={c.ink}>
        {meta.number}
      </text>
      {showRole && meta.role && (
        <text y={r * 1.95} textAnchor="middle" fontSize={r * 0.55} fontWeight={700} fill="rgba(255,255,255,0.75)" letterSpacing={r * 0.05}>
          {meta.role}
        </text>
      )}
    </g>
  );
});

export const Ball = memo(function Ball({ at, trail, scale = 1 }: { at: P; trail?: readonly P[]; scale?: number }) {
  const s = sv(at);
  const r = BALL_R_M * scale * 1.35;
  return (
    <g pointerEvents="none">
      {trail?.map((p, i) => {
        const q = sv(p);
        const k = (i + 1) / (trail.length + 1);
        return <circle key={i} cx={q.sx} cy={q.sy} r={r * (0.35 + 0.55 * k)} fill={COLORS.pass} opacity={0.45 * k} />;
      })}
      <ellipse cx={s.sx + r * 0.18} cy={s.sy + r * 0.82} rx={r * 0.94} ry={r * 0.35} fill="rgba(0,0,0,0.4)" />
      <circle cx={s.sx} cy={s.sy} r={r} fill="#fff" stroke={COLORS.panel} strokeWidth={r * 0.18} />
      <polygon
        points={[0, 1, 2, 3, 4].map((i) => {
          const a = (i * 72 - 90) * (Math.PI / 180);
          return `${(s.sx + Math.cos(a) * r * 0.41).toFixed(3)},${(s.sy + Math.sin(a) * r * 0.41).toFixed(3)}`;
        }).join(" ")}
        fill={COLORS.panel}
      />
    </g>
  );
});

/** A glowing open lane, a pass arrow (yellow, as the ball will go) or a blocked pass (rose, dashed). */
export function PassLine({ from, to, kind, scale = 1 }: { from: P; to: P; kind: "lane" | "arrow" | "blocked"; scale?: number }) {
  const a = sv(from);
  const b = sv(to);
  const r = TOKEN_R_M * scale;
  if (kind === "lane") {
    return (
      <g pointerEvents="none">
        <line x1={a.sx} y1={a.sy} x2={b.sx} y2={b.sy} stroke={COLORS.flood} strokeWidth={r * 0.9} strokeOpacity={0.14} strokeLinecap="round" />
        <line x1={a.sx} y1={a.sy} x2={b.sx} y2={b.sy} stroke={COLORS.flood} strokeWidth={0.32} strokeLinecap="round" filter="url(#pss-glow)" />
      </g>
    );
  }
  const dx = b.sx - a.sx;
  const dy = b.sy - a.sy;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const end = { x: b.sx - ux * (r * 1.25), y: b.sy - uy * (r * 1.25) };
  const start = { x: a.sx + ux * (r * 1.1), y: a.sy + uy * (r * 1.1) };
  const h = Math.max(1.1, r * 0.75);
  const head = `M ${end.x} ${end.y} L ${end.x - ux * h - uy * h * 0.58} ${end.y - uy * h + ux * h * 0.58} L ${end.x - ux * h + uy * h * 0.58} ${end.y - uy * h - ux * h * 0.58} Z`;
  const col = kind === "blocked" ? COLORS.wrong : COLORS.pass;
  return (
    <g pointerEvents="none" filter="url(#pss-glow)">
      <line x1={start.x} y1={start.y} x2={end.x} y2={end.y} stroke={col} strokeWidth={0.42} strokeDasharray="1.1 0.8" strokeLinecap="round" className="pss-march" />
      <path d={head} fill={col} />
    </g>
  );
}

/** The child's drawn run (cyan, dashed), with an arrowhead and a marker where the pass will be played. */
export function RunPath({ path, passAt, ball }: { path: readonly P[]; passAt?: P; ball?: boolean }) {
  if (path.length < 2) return null;
  const last = sv(path[path.length - 1]!);
  const prev = sv(path[Math.max(0, path.length - 4)]!);
  const dx = last.sx - prev.sx;
  const dy = last.sy - prev.sy;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const head = `M ${last.sx + ux * 0.8} ${last.sy + uy * 0.8} L ${last.sx - ux * 1.4 - uy * 1} ${last.sy - uy * 1.4 + ux * 1} L ${last.sx - ux * 1.4 + uy * 1} ${last.sy - uy * 1.4 - ux * 1} Z`;
  const pa = passAt ? sv(passAt) : null;
  if (ball) {
    // A dribble: the ball's dotted trail in pass yellow, with the ball at the end of the carry.
    return (
      <g pointerEvents="none" data-pss-carry="">
        <polyline points={pts(path)} fill="none" stroke={COLORS.pass} strokeOpacity={0.14} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
        <polyline points={pts(path)} fill="none" stroke={COLORS.pass} strokeWidth={0.5} strokeDasharray="0.05 1" strokeLinejoin="round" strokeLinecap="round" filter="url(#pss-glow)" />
        <circle cx={last.sx} cy={last.sy} r={0.7} fill="#fff" stroke={COLORS.pass} strokeWidth={0.25} />
      </g>
    );
  }
  return (
    <g pointerEvents="none">
      <polyline points={pts(path)} fill="none" stroke={COLORS.flood} strokeOpacity={0.16} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" />
      <polyline points={pts(path)} fill="none" stroke={COLORS.flood} strokeWidth={0.45} strokeDasharray="1.2 0.8" strokeLinejoin="round" strokeLinecap="round" filter="url(#pss-glow)" />
      <path d={head} fill={COLORS.flood} />
      {pa && <circle cx={pa.sx} cy={pa.sy} r={0.8} fill={COLORS.panel} stroke={COLORS.pass} strokeWidth={0.3} />}
    </g>
  );
}

/** A choose option: a cyan ring with its letter. */
export function OptionMark({ at, label, picked }: { at: P; label: string; picked?: boolean }) {
  const s = sv(at);
  return (
    <g transform={`translate(${s.sx} ${s.sy})`}>
      <circle r={2} fill={picked ? COLORS.flood : "rgba(15,23,42,.6)"} stroke={COLORS.flood} strokeWidth={0.3} strokeDasharray={picked ? undefined : "0.8 0.5"} filter="url(#pss-glow)" />
      <text textAnchor="middle" dominantBaseline="central" fontSize={1.6} fontWeight={900} fill={picked ? COLORS.navy : "#fff"}>
        {label}
      </text>
    </g>
  );
}

/** Where a dragged player started, so the child can see the move. */
export function Ghost({ at, scale = 1 }: { at: P; scale?: number }) {
  const s = sv(at);
  return <circle cx={s.sx} cy={s.sy} r={TOKEN_R_M * scale} fill="none" stroke="#fff" strokeOpacity={0.45} strokeWidth={0.16} strokeDasharray="0.6 0.45" pointerEvents="none" />;
}

/** Rotate handle: a dashed ring around the player and a knob on the facing line. */
export function RotateHandle({ at, facing, distM }: { at: P; facing: number; distM: number }) {
  const s = sv(at);
  return (
    <g transform={`translate(${s.sx} ${s.sy})`} pointerEvents="none">
      <circle r={distM} fill="none" stroke={COLORS.flood} strokeOpacity={0.5} strokeWidth={0.18} strokeDasharray="0.7 0.7" />
      <g transform={`rotate(${facing})`}>
        <line x1={0} y1={-TOKEN_R_M} x2={0} y2={-distM} stroke={COLORS.flood} strokeWidth={0.18} />
        <circle cy={-distM} r={0.95} fill={COLORS.flood} stroke="#fff" strokeWidth={0.22} />
      </g>
    </g>
  );
}

/**
 * What a player sees (D22): a soft cone in front of him (60° each side, 11 m), brightest at his feet,
 * with an eye in the middle. It turns with the player in real time, so a child sees what is behind
 * him is unseen, and why scanning matters.
 */
export const VisionCone = memo(function VisionCone({ pos, scale = 1, id }: { pos: Pos; scale?: number; id: string }) {
  const s = sv(pos);
  const R = VISION_CONE.radiusM * Math.max(1, scale * 0.75);
  const h = (VISION_CONE.halfAngle * Math.PI) / 180;
  const x = Math.sin(h) * R;
  const y = -Math.cos(h) * R;
  const gid = `pss-cone-${id}`;
  const e = (pos.facing * Math.PI) / 180;
  const eye = { x: Math.sin(e) * R * 0.55, y: -Math.cos(e) * R * 0.55 };
  const w = TOKEN_R_M * scale * 0.75;
  return (
    <g transform={`translate(${s.sx.toFixed(3)} ${s.sy.toFixed(3)})`} pointerEvents="none" data-pss-cone={id}>
      <defs>
        <radialGradient id={gid} cx={0} cy={0} r={R} gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" stopOpacity={1} />
          <stop offset="0.65" stopColor="#ffffff" stopOpacity={0.45} />
          <stop offset="1" stopColor="#ffffff" stopOpacity={0} />
        </radialGradient>
      </defs>
      <path d={`M 0 0 L ${x.toFixed(3)} ${y.toFixed(3)} A ${R} ${R} 0 0 0 ${(-x).toFixed(3)} ${y.toFixed(3)} Z`} transform={`rotate(${pos.facing.toFixed(1)})`} fill={`url(#${gid})`} opacity={VISION_CONE.opacity} />
      <g transform={`translate(${eye.x.toFixed(3)} ${eye.y.toFixed(3)})`} opacity={0.75}>
        <path d={`M ${-w} 0 Q 0 ${-w * 0.8} ${w} 0 Q 0 ${w * 0.8} ${-w} 0 Z`} fill="none" stroke="#ffffff" strokeWidth={w * 0.16} strokeLinejoin="round" />
        <circle r={w * 0.3} fill="#ffffff" />
      </g>
    </g>
  );
});
