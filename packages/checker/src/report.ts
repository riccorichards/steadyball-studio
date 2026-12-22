import type { P } from "@pss/geometry";
import type { Verdict } from "@pss/rules";

export type CheckId =
  | "schema"
  | "geometry"
  | "start-must-fail"
  | "solution-must-pass"
  | "jitter"
  | "half-valid-zone"
  | "valid-region-size"
  | "player-overlap"
  | "off-pitch"
  | "camera-crop"
  | "camera-scale"
  | "text-present"
  | "text-length"
  | "touch-targets"
  | "determinism"
  | "level-fit"
  | "behaviour-overlap"
  /** Found by the app's own checker (D24). */
  | "app";

export interface Fix {
  message: string;
  /** Where in the JSON to apply it, and the value. */
  patch?: { path: (string | number)[]; value: unknown };
}

export interface CheckIssue {
  check: CheckId;
  severity: "error" | "warning";
  path: (string | number)[];
  message: string;
  fix?: Fix;
}

/** Valid-region map around a player's solution: c = correct, a = almost, w = wrong. */
export interface Heatmap {
  player: string;
  origin: P;
  stepM: number;
  cols: number;
  rows: number;
  /** Row-major from origin, rows go up the pitch (+y), columns across (+x). */
  cells: ("c" | "a" | "w" | " ")[];
  /** Radius (m) of the all-correct disc around the solution. */
  correctRadiusM: number;
}

export interface Report {
  ok: boolean;
  errors: CheckIssue[];
  warnings: CheckIssue[];
  heatmaps?: Record<string, Heatmap>;
  verdicts?: { solution?: Verdict; start?: Verdict };
  pxPerM?: number;
  graceM?: number;
  /** Per stage (index 0 = stage 1), for story lessons. */
  stages?: Array<{ heatmaps?: Record<string, Heatmap>; verdicts?: { solution?: Verdict; start?: Verdict }; pxPerM?: number; graceM?: number }>;
}
