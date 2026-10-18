import {
  fromM,
  GeometryError,
  resolveLandmark,
  shapeCentroid,
  toM,
  type GeoPlayer,
  type P,
  type SceneSnapshot,
  type Team,
} from "@pss/geometry";
import type { Lesson, PointOrRef } from "@pss/schema";

export interface SimPlayer {
  id: string;
  team: Team;
  isGK: boolean;
  at: P;
  /** Degrees, metre space. */
  facing: number;
}

export interface SimState {
  players: Record<string, SimPlayer>;
  ball: { at: P; holder: string | null };
}

export const cloneState = (s: SimState): SimState => ({
  players: Object.fromEntries(Object.entries(s.players).map(([k, p]) => [k, { ...p, at: { ...p.at } }])),
  ball: { at: { ...s.ball.at }, holder: s.ball.holder },
});

/** Geometry view of a state, for rules and areas. */
export function snapshot(s: SimState): SceneSnapshot {
  // Sorted ids keep every downstream computation order-independent.
  const players: GeoPlayer[] = Object.keys(s.players)
    .sort()
    .map((id) => {
      const p = s.players[id]!;
      return { id, team: p.team, at: p.at, facing: p.facing, isGK: p.isGK };
    });
  return { players, ball: s.ball.at };
}

/**
 * Resolve a point or landmark reference to numbers.
 * Landmarks resolve to their centre (or point), then the metre offset is applied.
 * A stored `resolvedAt` wins, so exported JSON replays identically.
 */
export function resolvePoint(v: PointOrRef, scene?: SceneSnapshot): P {
  if (!("landmark" in v)) return v;
  if (v.resolvedAt) return v.resolvedAt;
  const base = shapeCentroid(resolveLandmark(v.landmark, scene));
  if (!v.offset) return base;
  const m = toM(base);
  return fromM({ mx: m.mx + v.offset.dmx, my: m.my + v.offset.dmy });
}

/** The scene exactly as authored, before the intro plays. */
export function initialState(lesson: Pick<Lesson, "scene">): SimState {
  const players: Record<string, SimPlayer> = {};
  // Static landmarks first; players placed relative to dynamic areas see the fixed players.
  const fixed = lesson.scene.players.filter((p) => !("landmark" in p.at));
  const partial: SceneSnapshot = {
    players: fixed.map((p) => ({ id: p.id, team: p.team, at: p.at as P, facing: p.facing, isGK: !!p.isGK })),
    ball: { x: 50, y: 50 },
  };
  for (const p of lesson.scene.players) {
    let at: P;
    try {
      at = resolvePoint(p.at, partial);
    } catch (e) {
      if (e instanceof GeometryError) throw new GeometryError(e.code, `Player ${p.id}: ${e.message}`);
      throw e;
    }
    players[p.id] = { id: p.id, team: p.team, isGK: !!p.isGK, at, facing: p.facing };
  }
  const b = lesson.scene.ball;
  const ball =
    "holder" in b
      ? { at: { ...(players[b.holder]?.at ?? { x: 50, y: 50 }) }, holder: b.holder }
      : { at: resolvePoint(b.at, snapshot({ players, ball: { at: { x: 50, y: 50 }, holder: null } })), holder: null };
  return { players, ball };
}
