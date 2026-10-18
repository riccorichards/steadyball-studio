/**
 * Versioned pitch constants. Change only with a GEOMETRY_VERSION bump.
 * All lengths are in metres.
 */
export const GEOMETRY_VERSION = 1;

export const PITCH_WIDTH_M = 68;
export const PITCH_LENGTH_M = 105;

/** Metres per normalized unit on each axis. */
export const X_TO_M = PITCH_WIDTH_M / 100; // 0.68
export const Y_TO_M = PITCH_LENGTH_M / 100; // 1.05

export const PLAYER_RADIUS_M = 1.0;
export const MIN_PLAYER_GAP_M = 2.0;

/** Law-of-the-game dimensions. */
export const GOAL_WIDTH_M = 7.32;
export const PENALTY_AREA_WIDTH_M = 40.32;
export const PENALTY_AREA_DEPTH_M = 16.5;
export const GOAL_AREA_WIDTH_M = 18.32;
export const GOAL_AREA_DEPTH_M = 5.5;
export const PENALTY_SPOT_DIST_M = 11;
export const CENTRE_CIRCLE_R_M = 9.15;

/** D5: a runner up to this far beyond the line counts as level (onside). */
export const ONSIDE_LEVEL_M = 0.5;

/** D2: cover-shadow defaults, used only when a challenge uses a shadow rule or area. */
export const COVER_SHADOW_DEFAULTS = { lengthM: 15, halfAngle: 20, baseWidthM: 2 } as const;

/** Default vision half-angle in degrees. */
export const VISION_HALF_ANGLE = 95;

/** D6: default pass-lane clearance, opponent centre to pass segment. */
export const LANE_CLEARANCE_M = 2.5;

export const EPS = 1e-9;
