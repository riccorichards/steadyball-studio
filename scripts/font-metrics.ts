// Real text widths from a TrueType file (cmap + hmtx), so check-cinematic measures a plate the way
// the browser draws it, without a browser. No kerning (the plates' words are short; a few px).
import { readFileSync } from "node:fs";

export interface FontMetrics {
  /** the characters the font maps */
  chars: Set<number>;
  /** a text's advance width in px at a font size, plus `spacing` px after each character (CSS letter-spacing) */
  width: (text: string, px: number, spacing?: number) => number;
}

export function readFont(file: string): FontMetrics {
  const buf = readFileSync(file);
  const tables = new Map<string, number>();
  for (let i = 0; i < buf.readUInt16BE(4); i++) tables.set(buf.toString("ascii", 12 + 16 * i, 16 + 16 * i), buf.readUInt32BE(12 + 16 * i + 8));
  const head = tables.get("head")!, hhea = tables.get("hhea")!, hmtx = tables.get("hmtx")!, cmap = tables.get("cmap")!;
  const unitsPerEm = buf.readUInt16BE(head + 18);
  const nH = buf.readUInt16BE(hhea + 34);
  const advance = (g: number) => buf.readUInt16BE(hmtx + 4 * Math.min(g, nH - 1));
  const glyph = new Map<number, number>();
  for (let i = 0; i < buf.readUInt16BE(cmap + 2); i++) {
    const so = cmap + buf.readUInt32BE(cmap + 8 + 8 * i);
    const fmt = buf.readUInt16BE(so);
    if (fmt === 4) {
      const segX2 = buf.readUInt16BE(so + 6), ends = so + 14, starts = ends + segX2 + 2, deltas = starts + segX2, ranges = deltas + segX2;
      for (let s = 0; s < segX2 / 2; s++) {
        const end = buf.readUInt16BE(ends + 2 * s), start = buf.readUInt16BE(starts + 2 * s), d = buf.readInt16BE(deltas + 2 * s), r = buf.readUInt16BE(ranges + 2 * s);
        for (let c = start; c <= end && c !== 0xffff; c++) {
          let g = r === 0 ? (c + d) & 0xffff : buf.readUInt16BE(ranges + 2 * s + r + 2 * (c - start));
          if (r !== 0 && g) g = (g + d) & 0xffff;
          if (g && !glyph.has(c)) glyph.set(c, g);
        }
      }
    } else if (fmt === 12)
      for (let k = 0; k < buf.readUInt32BE(so + 12); k++) {
        const b = so + 16 + 12 * k, a = buf.readUInt32BE(b), z = buf.readUInt32BE(b + 4), g0 = buf.readUInt32BE(b + 8);
        for (let c = a; c <= z; c++) if (!glyph.has(c)) glyph.set(c, g0 + c - a);
      }
  }
  return {
    chars: new Set(glyph.keys()),
    width: (text, px, spacing = 0) => {
      let units = 0, n = 0;
      for (const ch of text) {
        units += advance(glyph.get(ch.codePointAt(0)!) ?? 0);
        n++;
      }
      return (units / unitsPerEm) * px + n * spacing;
    },
  };
}
