/** A point in normalized pitch coordinates (0–100 on both axes). */
export interface P {
  x: number;
  y: number;
}

/** A point in metres. mx: 0–68 across, my: 0–105 along. */
export interface M {
  mx: number;
  my: number;
}

/** home = the child's team, attacks towards y = 100. */
export type Team = "home" | "away";

/** The minimum a geometry function needs to know about a player. */
export interface GeoPlayer {
  id: string;
  team: Team;
  at: P;
  /** Degrees in metre space, 0 = towards y = 100, clockwise positive. */
  facing?: number;
  isGK?: boolean;
}

/** A frozen moment: where everyone and the ball are. */
export interface SceneSnapshot {
  players: readonly GeoPlayer[];
  ball: P;
}

/** Axis-aligned rectangle in normalized coordinates. */
export interface Rect {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

export type Shape =
  | ({ kind: "rect" } & Rect)
  | { kind: "circle"; c: P; rM: number }
  | { kind: "polygon"; pts: P[] }
  | { kind: "segment"; a: P; b: P }
  | { kind: "point"; p: P };

export type Polygon = Extract<Shape, { kind: "polygon" }>;
