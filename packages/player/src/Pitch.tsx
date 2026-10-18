import { memo } from "react";
import {
  CENTRE_CIRCLE_R_M,
  GOAL_AREA_DEPTH_M,
  GOAL_AREA_WIDTH_M,
  GOAL_WIDTH_M,
  PENALTY_AREA_DEPTH_M,
  PENALTY_AREA_WIDTH_M,
  PENALTY_SPOT_DIST_M,
  PITCH_LENGTH_M as L,
  PITCH_WIDTH_M as W,
} from "@pss/geometry";
import { COLORS, LINE_W_M } from "./theme";

const C = W / 2;
const arcDx = Math.sqrt(CENTRE_CIRCLE_R_M ** 2 - (PENALTY_AREA_DEPTH_M - PENALTY_SPOT_DIST_M) ** 2);

/** One end of the pitch. `top` = the opponent end (drawn at the top). */
function End({ top }: { top: boolean }) {
  const y = (m: number) => (top ? m : L - m);
  const boxY = top ? 0 : L - PENALTY_AREA_DEPTH_M;
  const sixY = top ? 0 : L - GOAL_AREA_DEPTH_M;
  const arcY = y(PENALTY_AREA_DEPTH_M);
  return (
    <g>
      <rect x={C - PENALTY_AREA_WIDTH_M / 2} y={boxY} width={PENALTY_AREA_WIDTH_M} height={PENALTY_AREA_DEPTH_M} />
      <rect x={C - GOAL_AREA_WIDTH_M / 2} y={sixY} width={GOAL_AREA_WIDTH_M} height={GOAL_AREA_DEPTH_M} />
      <path d={`M ${C - arcDx} ${arcY} A ${CENTRE_CIRCLE_R_M} ${CENTRE_CIRCLE_R_M} 0 0 ${top ? 0 : 1} ${C + arcDx} ${arcY}`} />
      <circle cx={C} cy={y(PENALTY_SPOT_DIST_M)} r={0.25} fill={COLORS.chalk} stroke="none" />
    </g>
  );
}

/** Goal frame and net behind the line. The opponent net ripples on a goal. */
function Goal({ top, ripple }: { top: boolean; ripple?: number }) {
  const depth = 2;
  const y0 = top ? -depth : L;
  const x0 = C - GOAL_WIDTH_M / 2;
  const lines = [];
  for (let i = 1; i < 8; i++) lines.push(<line key={`v${i}`} x1={x0 + (i * GOAL_WIDTH_M) / 8} y1={y0} x2={x0 + (i * GOAL_WIDTH_M) / 8} y2={y0 + depth} />);
  lines.push(<line key="h" x1={x0} y1={y0 + depth / 2} x2={x0 + GOAL_WIDTH_M} y2={y0 + depth / 2} />);
  return (
    <g>
      <g key={ripple ?? 0} className={ripple ? "pss-net pss-net-go" : "pss-net"} style={{ transformBox: "fill-box", transformOrigin: top ? "50% 100%" : "50% 0%" }} strokeWidth={0.06} opacity={0.75}>
        {lines}
      </g>
      <rect x={x0} y={y0} width={GOAL_WIDTH_M} height={depth} fill="none" strokeWidth={0.2} />
    </g>
  );
}

/** Static pitch markings, in metres. Mown stripes every 8.75 m. */
export const Pitch = memo(function Pitch({ netRipple }: { netRipple?: number }) {
  const stripes = [];
  for (let i = 0; i < 12; i++) {
    if (i % 2) stripes.push(<rect key={i} x={-8} y={i * (L / 12)} width={W + 16} height={L / 12} fill={COLORS.grassStripe} />);
  }
  return (
    <g>
      <rect x={-40} y={-40} width={W + 80} height={L + 80} fill={COLORS.grass} />
      {stripes}
      <g fill="none" stroke={COLORS.chalk} strokeWidth={LINE_W_M} strokeOpacity={0.88}>
        <rect x={0} y={0} width={W} height={L} />
        <line x1={0} y1={L / 2} x2={W} y2={L / 2} />
        <circle cx={C} cy={L / 2} r={CENTRE_CIRCLE_R_M} />
        <circle cx={C} cy={L / 2} r={0.3} fill={COLORS.chalk} stroke="none" />
        <End top />
        <End top={false} />
        {[
          [0, 0, 0, 1],
          [W, 0, 1, 1],
          [0, L, 0, 0],
          [W, L, 1, 0],
        ].map(([x, y, right, topSide], i) => (
          <path key={i} d={`M ${x! + (right ? -1 : 1)} ${y} A 1 1 0 0 ${right === topSide ? 1 : 0} ${x} ${y! + (topSide ? 1 : -1)}`} />
        ))}
        <Goal top ripple={netRipple} />
        <Goal top={false} />
      </g>
    </g>
  );
});
