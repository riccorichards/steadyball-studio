import { X_TO_M, Y_TO_M } from "./constants";
import type { M, P } from "./types";

export const toM = (p: P): M => ({ mx: p.x * X_TO_M, my: p.y * Y_TO_M });
export const fromM = (m: M): P => ({ x: m.mx / X_TO_M, y: m.my / Y_TO_M });

/** D10: SVG drawing space is metres, opponent goal at the top. */
export const toSvg = (p: P): { sx: number; sy: number } => ({
  sx: p.x * X_TO_M,
  sy: (100 - p.y) * Y_TO_M,
});
export const fromSvg = (s: { sx: number; sy: number }): P => ({
  x: s.sx / X_TO_M,
  y: 100 - s.sy / Y_TO_M,
});

export const onPitch = (p: P): boolean => p.x >= 0 && p.x <= 100 && p.y >= 0 && p.y <= 100;

export const clampToPitch = (p: P): P => ({
  x: Math.min(100, Math.max(0, p.x)),
  y: Math.min(100, Math.max(0, p.y)),
});

/** Normalized x/y from a length in metres. */
export const xFromM = (mx: number): number => mx / X_TO_M;
export const yFromM = (my: number): number => my / Y_TO_M;

/** Mirror a point to the other half (own ↔ opp), keeping x. */
export const mirrorY = (p: P): P => ({ x: p.x, y: 100 - p.y });
