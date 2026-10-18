import { X_TO_M, Y_TO_M } from "./constants";
import type { Rect } from "./types";

/** D3 reference phone sizes (CSS px). */
export const PHONE_SMALL = { w: 360, h: 640 } as const;
export const PHONE_LARGE = { w: 430, h: 932 } as const;

/** D3 thresholds. */
export const MIN_PX_PER_M_DRAG = 8;
export const MIN_PX_PER_M_TAP = 5;
export const TOUCH_TARGET_PX = 44;
export const GRACE_FLOOR_PX = 12;
export const VALID_REGION_FLOOR_PX = 24;
export const TAP_RADIUS_FLOOR_PX = 22;
export const DRAG_LIFT_PX = 48;

/**
 * Pixels per metre when `focus` is fitted into the viewport with "meet"
 * (the whole focus stays visible). The pitch is drawn in metres (D10).
 */
export function cameraPxPerM(focus: Rect, viewport: { w: number; h: number } = PHONE_SMALL): number {
  const wM = Math.abs(focus.x1 - focus.x0) * X_TO_M;
  const hM = Math.abs(focus.y1 - focus.y0) * Y_TO_M;
  if (wM <= 0 || hM <= 0) return Infinity;
  return Math.min(viewport.w / wM, viewport.h / hM);
}

/** Metres covered by `px` pixels at this camera. */
export const pxToM = (px: number, pxPerM: number): number => px / pxPerM;
