import { ONSIDE_LEVEL_M, Y_TO_M } from "./constants";
import type { GeoPlayer, P, Team } from "./types";

export const otherTeam = (t: Team): Team => (t === "home" ? "away" : "home");

/** +1 when the team attacks towards y = 100 (home), −1 otherwise. */
export const attackSign = (t: Team): 1 | -1 => (t === "home" ? 1 : -1);

/**
 * y of the second-last player of `defendingTeam` (counted from their own goal line).
 * D5: a missing player is treated as standing on their goal line.
 */
export function secondLastDefenderY(players: readonly GeoPlayer[], defendingTeam: Team): number {
  const goalY = defendingTeam === "away" ? 100 : 0;
  const ys = players.filter((p) => p.team === defendingTeam).map((p) => p.at.y);
  while (ys.length < 2) ys.push(goalY);
  // Sort so the deepest (nearest their goal) comes first.
  ys.sort((a, b) => (defendingTeam === "away" ? b - a : a - b));
  return ys[1]!;
}

/**
 * D5: the offside line for attackers running at `defendingTeam`.
 * Second-last defender or the ball, whichever is nearer the defenders' goal line,
 * never inside the attackers' own half.
 */
export function offsideLineY(players: readonly GeoPlayer[], ball: P, defendingTeam: Team): number {
  const second = secondLastDefenderY(players, defendingTeam);
  return defendingTeam === "away"
    ? Math.max(second, ball.y, 50)
    : Math.min(second, ball.y, 50);
}

/**
 * Metres a runner is beyond the line (positive = offside side), before the level allowance.
 */
export function beyondLineM(runner: P, lineY: number, defendingTeam: Team): number {
  return (runner.y - lineY) * Y_TO_M * (defendingTeam === "away" ? 1 : -1);
}

/** Onside margin in metres: ≥ 0 onside (level counts), < 0 offside. */
export function onsideMarginM(runner: P, lineY: number, defendingTeam: Team): number {
  return ONSIDE_LEVEL_M - beyondLineM(runner, lineY, defendingTeam);
}
