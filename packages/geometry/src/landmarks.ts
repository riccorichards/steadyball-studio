import {
  CENTRE_CIRCLE_R_M,
  GOAL_AREA_DEPTH_M,
  GOAL_AREA_WIDTH_M,
  GOAL_WIDTH_M,
  PENALTY_AREA_DEPTH_M,
  PENALTY_AREA_WIDTH_M,
  PENALTY_SPOT_DIST_M,
  PITCH_LENGTH_M,
  PITCH_WIDTH_M,
} from "./constants";
import { mirrorY, xFromM, yFromM } from "./convert";
import { circle, point, rect, segment } from "./shapes";
import type { Shape } from "./types";

export type LandmarkGroup =
  | "pitch"
  | "thirds"
  | "bands"
  | "lanes"
  | "channels"
  | "zones"
  | "box"
  | "goal"
  | "centre";

export interface LandmarkDef {
  id: string;
  group: LandmarkGroup;
  /** English label for the Studio and the AI prompt. */
  label: string;
  shape: Shape;
}

const T = 100 / 3;
const B6 = 100 / 6;

/** Width across the pitch, centred, as normalized x0/x1. */
const centredX = (widthM: number): [number, number] => [
  xFromM((PITCH_WIDTH_M - widthM) / 2),
  xFromM((PITCH_WIDTH_M + widthM) / 2),
];
const yDepthFromOppLine = (m: number) => 100 - yFromM(m);

const [boxX0, boxX1] = centredX(PENALTY_AREA_WIDTH_M);
const [sixX0, sixX1] = centredX(GOAL_AREA_WIDTH_M);
const [goalX0, goalX1] = centredX(GOAL_WIDTH_M);
const boxY = yDepthFromOppLine(PENALTY_AREA_DEPTH_M);
const sixY = yDepthFromOppLine(GOAL_AREA_DEPTH_M);
const spotY = yDepthFromOppLine(PENALTY_SPOT_DIST_M);
/** Brief value: front of the cut-back zone. */
const CUTBACK_Y0 = 86;

const defs: LandmarkDef[] = [];
const add = (id: string, group: LandmarkGroup, label: string, shape: Shape) =>
  defs.push({ id, group, label, shape });

add("pitch", "pitch", "Whole pitch", rect(0, 100, 0, 100));

add("thirds.defensive", "thirds", "Defensive third", rect(0, 100, 0, T));
add("thirds.middle", "thirds", "Middle third", rect(0, 100, T, 2 * T));
add("thirds.final", "thirds", "Final third", rect(0, 100, 2 * T, 100));

for (let i = 1; i <= 6; i++) add(`bands.${i}`, "bands", `Band ${i}`, rect(0, 100, (i - 1) * B6, i * B6));

add("lanes.left", "lanes", "Left lane", rect(0, T, 0, 100));
add("lanes.centre", "lanes", "Centre lane", rect(T, 2 * T, 0, 100));
add("lanes.right", "lanes", "Right lane", rect(2 * T, 100, 0, 100));

add("channels.leftWing", "channels", "Left wing", rect(0, 20, 0, 100));
add("channels.leftHalfSpace", "channels", "Left half-space", rect(20, 36, 0, 100));
add("channels.centre", "channels", "Central channel", rect(36, 64, 0, 100));
add("channels.rightHalfSpace", "channels", "Right half-space", rect(64, 80, 0, 100));
add("channels.rightWing", "channels", "Right wing", rect(80, 100, 0, 100));

for (let n = 1; n <= 18; n++) {
  const row = Math.floor((n - 1) / 3);
  const col = (n - 1) % 3;
  add(`zones.${n}`, "zones", `Zone ${n}`, rect(col * T, (col + 1) * T, row * B6, (row + 1) * B6));
}

add("centreCircle", "centre", "Centre circle", circle({ x: 50, y: 50 }, CENTRE_CIRCLE_R_M));
add("centreSpot", "centre", "Centre spot", point({ x: 50, y: 50 }));
add("halfway", "centre", "Halfway line", segment({ x: 0, y: 50 }, { x: 100, y: 50 }));

// Opponent end (attacking towards y = 100), then mirrored "own" twins.
const oppEnd: Array<[string, LandmarkGroup, string, Shape]> = [
  ["box", "box", "penalty box", rect(boxX0, boxX1, boxY, 100)],
  ["sixYard", "box", "six-yard box", rect(sixX0, sixX1, sixY, 100)],
  ["penaltySpot", "box", "penalty spot", point({ x: 50, y: spotY })],
  ["boxEdge", "box", "edge of the box", segment({ x: boxX0, y: boxY }, { x: boxX1, y: boxY })],
  ["cutBackZone", "box", "cut-back zone", rect(sixX0, sixX1, CUTBACK_Y0, sixY)],
  ["goal", "goal", "goal", segment({ x: goalX0, y: 100 }, { x: goalX1, y: 100 })],
  ["goalLine", "goal", "goal line", segment({ x: 0, y: 100 }, { x: 100, y: 100 })],
];

const mirrorShape = (s: Shape): Shape => {
  switch (s.kind) {
    case "rect":
      return rect(s.x0, s.x1, 100 - s.y1, 100 - s.y0);
    case "circle":
      return circle(mirrorY(s.c), s.rM);
    case "polygon":
      return { kind: "polygon", pts: s.pts.map(mirrorY) };
    case "segment":
      return segment(mirrorY(s.a), mirrorY(s.b));
    case "point":
      return point(mirrorY(s.p));
  }
};

for (const [name, group, label, shape] of oppEnd) {
  add(`${name}.opp`, group, `Opponent ${label}`, shape);
  add(`${name}.own`, group, `Own ${label}`, mirrorShape(shape));
}

export const STATIC_LANDMARKS: ReadonlyMap<string, LandmarkDef> = new Map(defs.map((d) => [d.id, d]));

export function listStaticLandmarks(): LandmarkDef[] {
  return [...defs];
}

/** Sanity: the drawn pitch is the real size. */
export const PITCH_DIMENSIONS_M = { width: PITCH_WIDTH_M, length: PITCH_LENGTH_M } as const;
