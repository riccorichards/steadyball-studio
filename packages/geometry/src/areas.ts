/**
 * Dynamic areas: computed from player positions at one moment.
 * Each is a tool a challenge may use; none is required.
 */
import { LANE_CLEARANCE_M, PLAYER_RADIUS_M, VISION_HALF_ANGLE, Y_TO_M } from "./constants";
import { fromM, toM } from "./convert";
import { shadowCone, sectorPolygon, type ShadowOpts } from "./cone";
import { dist, pointSegment, segmentClearance } from "./measure";
import { offsideLineY, otherTeam } from "./offside";
import { convexHull, inShape, polygon, polygonAreaM2, rect, segment } from "./shapes";
import type { GeoPlayer, P, Polygon, Rect, SceneSnapshot, Shape, Team } from "./types";

export class GeometryError extends Error {
  constructor(
    public readonly code: "unknown_player" | "unknown_landmark" | "needs_scene" | "not_computable" | "bad_args",
    message: string,
  ) {
    super(message);
    this.name = "GeometryError";
  }
}

export function getPlayer(scene: SceneSnapshot, id: string): GeoPlayer {
  const p = scene.players.find((q) => q.id === id);
  if (!p) throw new GeometryError("unknown_player", `No player with id "${id}" in the scene`);
  return p;
}

const outfield = (scene: SceneSnapshot, team: Team) => scene.players.filter((p) => p.team === team && !p.isGK);

/** Depth in metres from the team's own goal line. */
const depthM = (p: P, team: Team) => (team === "home" ? p.y : 100 - p.y) * Y_TO_M;
const yFromDepth = (d: number, team: Team) => (team === "home" ? d / Y_TO_M : 100 - d / Y_TO_M);

/** Gap (m) along the pitch that separates one line of players from the next. */
export const LINE_GAP_M = 5;

/** Split a team's outfield players into lines (back to front) by depth gaps. */
export function teamLines(scene: SceneSnapshot, team: Team, gapM = LINE_GAP_M): GeoPlayer[][] {
  const sorted = [...outfield(scene, team)].sort((a, b) => depthM(a.at, team) - depthM(b.at, team));
  const lines: GeoPlayer[][] = [];
  for (const p of sorted) {
    const cur = lines[lines.length - 1];
    const last = cur?.[cur.length - 1];
    if (cur && last && depthM(p.at, team) - depthM(last.at, team) <= gapM) cur.push(p);
    else lines.push([p]);
  }
  return lines;
}

/** The offside line for attackers running at `defendingTeam`, as a full-width segment. */
export function offsideLine(scene: SceneSnapshot, defendingTeam: Team): { y: number; shape: Shape } {
  const y = offsideLineY(scene.players, scene.ball, defendingTeam);
  return { y, shape: segment({ x: 0, y }, { x: 100, y }) };
}

/** Band between a team's back line and the next line, clipped to their width. Null if no gap. */
export function betweenTheLines(scene: SceneSnapshot, defendingTeam: Team): Shape | null {
  const lines = teamLines(scene, defendingTeam);
  const back = lines[0];
  const mid = lines[1];
  if (!back || !mid) return null;
  const d0 = Math.max(...back.map((p) => depthM(p.at, defendingTeam)));
  const d1 = Math.min(...mid.map((p) => depthM(p.at, defendingTeam)));
  if (d1 - d0 <= 0) return null;
  const xs = [...back, ...mid].map((p) => p.at.x);
  return rect(Math.min(...xs), Math.max(...xs), yFromDepth(d0, defendingTeam), yFromDepth(d1, defendingTeam));
}

/** The triangle between two defenders and the midfielder in front of them. */
export function pocket(scene: SceneSnapshot, defA: string, defB: string, midfielder: string): Polygon {
  return polygon([getPlayer(scene, defA).at, getPlayer(scene, midfielder).at, getPlayer(scene, defB).at]);
}

/** The gap between two adjacent defenders: a strip `depthM` deep each side of their line. */
export function channelBetween(
  scene: SceneSnapshot,
  defA: string,
  defB: string,
  depthM = 5,
): { shape: Polygon; widthM: number } {
  const A = toM(getPlayer(scene, defA).at);
  const B = toM(getPlayer(scene, defB).at);
  const len = Math.hypot(B.mx - A.mx, B.my - A.my);
  const widthM = Math.max(0, len - 2 * PLAYER_RADIUS_M);
  if (len < 1e-9) return { shape: polygon([]), widthM: 0 };
  const ux = (B.mx - A.mx) / len;
  const uy = (B.my - A.my) / len;
  const px = -uy;
  const py = ux;
  const r = Math.min(PLAYER_RADIUS_M, len / 2);
  const a = { mx: A.mx + ux * r, my: A.my + uy * r };
  const b = { mx: B.mx - ux * r, my: B.my - uy * r };
  const pts = [
    { mx: a.mx + px * depthM, my: a.my + py * depthM },
    { mx: b.mx + px * depthM, my: b.my + py * depthM },
    { mx: b.mx - px * depthM, my: b.my - py * depthM },
    { mx: a.mx - px * depthM, my: a.my - py * depthM },
  ].map(fromM);
  return { shape: polygon(pts), widthM };
}

/** D2: cover shadow behind a presser, away from the scene's ball. */
export function coverShadow(scene: SceneSnapshot, presser: string, opts: ShadowOpts = {}): Polygon {
  return shadowCone(getPlayer(scene, presser).at, scene.ball, opts);
}

export interface PassingLane {
  shape: Polygon;
  clearanceM: number;
  /** Opponents inside the corridor, nearest first. */
  blockers: Array<{ id: string; distM: number }>;
}

/** D6: corridor between two teammates; clearance is from opponent centres. */
export function passingLane(
  scene: SceneSnapshot,
  from: string,
  to: string,
  halfWidthM: number = LANE_CLEARANCE_M,
): PassingLane {
  const a = getPlayer(scene, from);
  const b = getPlayer(scene, to);
  const opponents = scene.players.filter((p) => p.team !== a.team);
  const clearance = segmentClearance(
    a.at,
    b.at,
    opponents.map((o) => ({ ...o.at, id: o.id })),
  );
  const blockers = opponents
    .map((o) => ({ id: o.id, distM: pointSegment(o.at, a.at, b.at).d }))
    .filter((o) => o.distM < halfWidthM)
    .sort((x, y) => x.distM - y.distM);

  const A = toM(a.at);
  const B = toM(b.at);
  const len = Math.hypot(B.mx - A.mx, B.my - A.my) || 1;
  const px = (-(B.my - A.my) / len) * halfWidthM;
  const py = ((B.mx - A.mx) / len) * halfWidthM;
  const shape = polygon(
    [
      { mx: A.mx + px, my: A.my + py },
      { mx: B.mx + px, my: B.my + py },
      { mx: B.mx - px, my: B.my - py },
      { mx: A.mx - px, my: A.my - py },
    ].map(fromM),
  );
  return { shape, clearanceM: clearance.min, blockers };
}

/** Width, depth and area of a team's convex hull, in metres. */
export function compactness(
  scene: SceneSnapshot,
  team: Team,
  includeGK = false,
): { hull: Polygon; widthM: number; depthM: number; areaM2: number } {
  const pts = scene.players.filter((p) => p.team === team && (includeGK || !p.isGK)).map((p) => p.at);
  const hull = convexHull(pts);
  if (pts.length === 0) return { hull: polygon([]), widthM: 0, depthM: 0, areaM2: 0 };
  const ms = pts.map(toM);
  const widthM = Math.max(...ms.map((m) => m.mx)) - Math.min(...ms.map((m) => m.mx));
  const depth = Math.max(...ms.map((m) => m.my)) - Math.min(...ms.map((m) => m.my));
  return { hull: polygon(hull), widthM, depthM: depth, areaM2: hull.length >= 3 ? polygonAreaM2(hull) : 0 };
}

/** Space between the offside line and the goalkeeper (or goal line). Null if none. */
export function spaceBehind(scene: SceneSnapshot, defendingTeam: Team): Shape | null {
  const line = offsideLineY(scene.players, scene.ball, defendingTeam);
  const gk = scene.players.find((p) => p.team === defendingTeam && p.isGK);
  const end = gk ? gk.at.y : defendingTeam === "away" ? 100 : 0;
  if (defendingTeam === "away" ? end <= line : end >= line) return null;
  return rect(0, 100, line, end);
}

/** Attackers vs defenders inside an area. */
export function overload(
  scene: SceneSnapshot,
  area: Shape,
  attackingTeam: Team,
): { attackers: number; defenders: number; diff: number } {
  const inside = scene.players.filter((p) => inShape(p.at, area));
  const attackers = inside.filter((p) => p.team === attackingTeam).length;
  const defenders = inside.filter((p) => p.team === otherTeam(attackingTeam)).length;
  return { attackers, defenders, diff: attackers - defenders };
}

/** Which team reaches a point first, all players at the same speed. */
export function pitchControl(
  scene: SceneSnapshot,
  target: P,
  opts: { speedMps?: number; reactionS?: number } = {},
): { team: Team | null; homeS: number; awayS: number; marginS: number } {
  const speed = opts.speedMps ?? 7;
  const react = opts.reactionS ?? 0.25;
  const best = (team: Team) =>
    Math.min(Infinity, ...scene.players.filter((p) => p.team === team).map((p) => react + dist(p.at, target) / speed));
  const homeS = best("home");
  const awayS = best("away");
  const team = homeS === awayS ? null : homeS < awayS ? "home" : "away";
  return { team, homeS, awayS, marginS: Math.abs(homeS - awayS) };
}

/** What a player can see, as a sector polygon. */
export function visionCone(
  scene: SceneSnapshot,
  playerId: string,
  halfAngle: number = VISION_HALF_ANGLE,
  rangeM = 40,
): Polygon {
  const p = getPlayer(scene, playerId);
  return sectorPolygon(p.at, p.facing ?? 0, halfAngle, rangeM);
}

/** Rect helper used by callers that want plain bounds. */
export type { Rect };
