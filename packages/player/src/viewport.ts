import { fromSvg, HUD_INSETS, X_TO_M, Y_TO_M, type P, type Rect } from "@pss/geometry";

/** An SVG viewBox in metres (D10). */
export interface ViewBox {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Insets {
  top: number;
  bottom: number;
}

/**
 * Fit the camera focus into the area between the banner and the Check bar.
 * The viewBox spans the whole element (so the pitch shows behind the HUD) and the
 * element is drawn with preserveAspectRatio="none", which keeps the mapping linear.
 */
export function viewBoxFor(focus: Rect, size: { w: number; h: number }, insets: Insets = HUD_INSETS): ViewBox & { pxPerM: number } {
  const wM = Math.max(1, (focus.x1 - focus.x0) * X_TO_M);
  const hM = Math.max(1, (focus.y1 - focus.y0) * Y_TO_M);
  const availH = Math.max(1, size.h - insets.top - insets.bottom);
  const s = Math.min(size.w / wM, availH / hM);
  const vw = size.w / s;
  const vh = size.h / s;
  const fx = focus.x0 * X_TO_M;
  const fTop = (100 - focus.y1) * Y_TO_M;
  return {
    x: fx - (vw - wM) / 2,
    y: fTop - insets.top / s - (availH / s - hM) / 2,
    w: vw,
    h: vh,
    pxPerM: s,
  };
}

/** Smallest rect containing the focus and all points, with a margin in normalized units. */
export function rectAround(focus: Rect, pts: readonly P[], margin = 4): Rect {
  let { x0, x1, y0, y1 } = focus;
  for (const p of pts) {
    x0 = Math.min(x0, p.x - margin);
    x1 = Math.max(x1, p.x + margin);
    y0 = Math.min(y0, p.y - margin);
    y1 = Math.max(y1, p.y + margin);
  }
  return { x0: Math.max(0, x0), x1: Math.min(100, x1), y0: Math.max(0, y0), y1: Math.min(100, y1) };
}

export const lerpBox = (a: ViewBox, b: ViewBox, u: number): ViewBox => ({
  x: a.x + (b.x - a.x) * u,
  y: a.y + (b.y - a.y) * u,
  w: a.w + (b.w - a.w) * u,
  h: a.h + (b.h - a.h) * u,
});

/** Client pixel → normalized pitch point, given the element's rect and the current viewBox. */
export function clientToPitch(clientX: number, clientY: number, rect: { left: number; top: number; width: number; height: number }, vb: ViewBox): P {
  const sx = vb.x + ((clientX - rect.left) / Math.max(1, rect.width)) * vb.w;
  const sy = vb.y + ((clientY - rect.top) / Math.max(1, rect.height)) * vb.h;
  return fromSvg({ sx, sy });
}

/** Pixels per metre on screen for a viewBox drawn into an element `widthPx` wide. */
export const screenPxPerM = (vb: ViewBox, widthPx: number) => widthPx / vb.w;
