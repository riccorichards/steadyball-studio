import { X_TO_M, Y_TO_M } from "./constants";
import type { Rect } from "./types";

/** D3 reference phone sizes (CSS px). */
export const PHONE_SMALL = { w: 360, h: 640 } as const;
export const PHONE_LARGE = { w: 430, h: 932 } as const;

/** D16: the task banner (top) and the Check bar (bottom) the pitch must not hide behind. */
export const HUD_INSETS = { top: 56, bottom: 72 } as const;

/** The area the camera focus is fitted into. */
export const playArea = (phone: { w: number; h: number }) => ({ w: phone.w, h: phone.h - HUD_INSETS.top - HUD_INSETS.bottom });
export const PLAY_AREA_SMALL = playArea(PHONE_SMALL);
export const PLAY_AREA_LARGE = playArea(PHONE_LARGE);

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
export function cameraPxPerM(focus: Rect, viewport: { w: number; h: number } = PLAY_AREA_SMALL): number {
  const wM = Math.abs(focus.x1 - focus.x0) * X_TO_M;
  const hM = Math.abs(focus.y1 - focus.y0) * Y_TO_M;
  if (wM <= 0 || hM <= 0) return Infinity;
  return Math.min(viewport.w / wM, viewport.h / hM);
}

/** Metres covered by `px` pixels at this camera. */
export const pxToM = (px: number, pxPerM: number): number => px / pxPerM;
