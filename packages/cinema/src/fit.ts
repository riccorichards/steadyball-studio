/**
 * A label plate's size (scene.ts makeTag draws it; check.ts measures it the same way). A plate is
 * the text on a skewed box: inner width max(1.25 em, text + 0.9 em), plus the 7 px skew either side,
 * 1.45 em high. A plate that must stay inside a strip (the rule frame's word on its lane, a lane's
 * name) fits the strip's width at that camera: first its padding gives way (to 0.4 em), then its font
 * shrinks, down to a readable minimum; a text with a space then stacks on
 * two lines; a single word that still doesn't fit does not fit (the check fails).
 */
export const PLATE = {
  /** the skew of the plate's sides, px each side */
  skew: 7,
  /** the room left between a fitted plate and its strip's edge, px each side */
  gap: 1,
  /** the smallest readable font px on the 1080 × 1920 frame: a bold word on a plate, reached only as the camera pulls back */
  min: 20,
  /** a stacked plate's second line, em below the first */
  lineH: 1.05,
  /** the text's room inside a plate shrunk to its strip, em (a full-size plate has 0.9) */
  tight: 0.4,
} as const;

/** a text's width in px at a font px (linear in px: the scene scales the plate as a whole) */
export type Measure = (text: string, px: number) => number;

export interface PlateFit {
  /** font px */
  size: number;
  lines: string[];
  /** outer width (with the skew) and height, px */
  w: number;
  h: number;
  /** false when even the minimum size on two lines is wider than the strip */
  fits: boolean;
  /** the text's room inside the plate, em */
  pad: number;
}

/** pad: the text's room inside the plate, em (0.9; a plate shrunk to its strip takes TIGHT) */
export function plateBox(lines: string[], size: number, measure: Measure, pad = 0.9): { w: number; h: number } {
  const inner = Math.max(size * (pad < 0.9 ? 1 : 1.25), Math.max(...lines.map((l) => measure(l, size))) + size * pad);
  return { w: inner + 2 * PLATE.skew, h: size * (1.45 + PLATE.lineH * (lines.length - 1)) };
}

/** Two lines split at the space nearest the middle, or null for one word. */
export function stack(text: string): string[] | null {
  const spaces = [...text.matchAll(/ /g)].map((m) => m.index!);
  if (!spaces.length) return null;
  const at = spaces.reduce((a, b) => (Math.abs(b - text.length / 2) < Math.abs(a - text.length / 2) ? b : a));
  return [text.slice(0, at), text.slice(at + 1)];
}

/** The plate of `text` at `size` px, shrunk (and stacked) so its mid-height width fits `avail` px; no avail: as it is. */
export function fitPlate(text: string, size: number, avail: number | undefined, measure: Measure, min: number = PLATE.min): PlateFit {
  const one = [text];
  // the strip holds the plate's mid-height width: plates side by side share their skew, so their corners pass
  const inner = (lines: string[], s: number, pad: number) => plateBox(lines, s, measure, pad).w - 2 * PLATE.skew;
  const full = { size, lines: one, ...plateBox(one, size, measure), pad: 0.9 };
  if (avail == null || inner(one, size, 0.9) <= avail) return { ...full, fits: true };
  // first the plate hugs its text (the padding gives way, smoothly), then the font shrinks
  const room = (avail - measure(text, size)) / size;
  if (room >= PLATE.tight && avail >= size) return { size, lines: one, ...plateBox(one, size, measure, room), pad: room, fits: true };
  const pad = PLATE.tight;
  const at = (lines: string[], s: number) => ({ size: s, lines, ...plateBox(lines, s, measure, pad), pad });
  const floor = Math.min(min, size);
  const largest = (lines: string[]) => {
    if (inner(lines, floor, pad) > avail) return null;
    let lo = floor, hi = size;
    for (let k = 0; k < 24; k++) {
      const mid = (lo + hi) / 2;
      if (inner(lines, mid, pad) <= avail) lo = mid;
      else hi = mid;
    }
    return at(lines, Math.max(floor, Math.floor(lo * 2) / 2));
  };
  const two = stack(text);
  const got = largest(one) ?? (two ? largest(two) : null);
  return got ? { ...got, fits: true } : { ...at(one, floor), fits: false };
}

/** A rough glyph-width estimate (the checker has no browser): Georgian and capitals are wide. */
export function estimateWidth(text: string, px: number): number {
  let em = 0;
  for (const ch of text) {
    if (ch === " ") em += 0.26;
    else if (/[Ⴀ-ჿ]/.test(ch)) em += 0.62;
    else if (/[0-9]/.test(ch)) em += 0.56;
    else if (/[.,:;'!|·-]/.test(ch)) em += 0.3;
    else if (ch !== ch.toLowerCase()) em += 0.64;
    else em += 0.52;
  }
  return em * px;
}
