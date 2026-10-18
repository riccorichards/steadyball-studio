import { fromM, onPitch, toM, type P } from "@pss/geometry";
import type { Answer, Lesson } from "@pss/schema";
import { judge, solutionAnswer } from "@pss/rules";
import type { SimState } from "@pss/sim";
import type { Heatmap } from "./report";

export const HEATMAP_STEP_M = 0.5;
export const HEATMAP_RADIUS_M = 8;

/** Solution answer with one dragged player moved to `at`. */
export function withPlayerAt(lesson: Lesson, id: string, at: P): Answer {
  const base = solutionAnswer(lesson);
  if (base.type !== "drag") return base;
  const mv = base.moves[id];
  return { type: "drag", moves: { ...base.moves, [id]: mv?.facing === undefined ? { at } : { at, facing: mv.facing } } };
}

/** Sample the real rules on a metre grid around a dragged player's solution. */
export function dragHeatmap(lesson: Lesson, id: string, freeze: SimState, opts: { stepM?: number; radiusM?: number } = {}): Heatmap {
  const step = opts.stepM ?? HEATMAP_STEP_M;
  const R = opts.radiusM ?? HEATMAP_RADIUS_M;
  const centre = lesson.solution.moves?.[id]?.at;
  if (!centre) throw new Error(`No solution position for ${id}`);
  const C = toM(centre);
  const n = Math.round(R / step);
  const cols = 2 * n + 1;
  const rows = 2 * n + 1;
  const origin = fromM({ mx: C.mx - n * step, my: C.my - n * step });
  const cells: Heatmap["cells"] = [];
  let nearestBad = Infinity;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const dx = (c - n) * step;
      const dy = (r - n) * step;
      const at = fromM({ mx: C.mx + dx, my: C.my + dy });
      if (!onPitch(at)) {
        cells.push(" ");
        nearestBad = Math.min(nearestBad, Math.hypot(dx, dy));
        continue;
      }
      const v = judge(lesson, withPlayerAt(lesson, id, at), freeze);
      const cell = v.result === "correct" ? "c" : v.result === "almost" ? "a" : "w";
      cells.push(cell);
      if (cell !== "c") nearestBad = Math.min(nearestBad, Math.hypot(dx, dy));
    }
  }
  // The disc is correct up to just before the nearest bad cell.
  const correctRadiusM = Number.isFinite(nearestBad) ? Math.max(0, nearestBad - step / 2) : R;
  return { player: id, origin, stepM: step, cols, rows, cells, correctRadiusM };
}

/** The correct cell farthest from any non-correct cell: a safer place for the solution. */
export function safestCell(h: Heatmap): { at: P; radiusM: number } | null {
  const bad: Array<[number, number]> = [];
  const good: Array<[number, number]> = [];
  for (let r = 0; r < h.rows; r++) {
    for (let c = 0; c < h.cols; c++) {
      (h.cells[r * h.cols + c] === "c" ? good : bad).push([c, r]);
    }
  }
  if (good.length === 0) return null;
  let best: { c: number; r: number; d: number } | null = null;
  for (const [c, r] of good) {
    // Treat the map edge as unknown (bad), so we never pick a cell at the border.
    let d = Math.min(c, r, h.cols - 1 - c, h.rows - 1 - r) + 0.5;
    for (const [bc, br] of bad) d = Math.min(d, Math.hypot(bc - c, br - r));
    if (!best || d > best.d) best = { c, r, d };
  }
  const O = toM(h.origin);
  return { at: fromM({ mx: O.mx + best!.c * h.stepM, my: O.my + best!.r * h.stepM }), radiusM: (best!.d - 0.5) * h.stepM };
}
