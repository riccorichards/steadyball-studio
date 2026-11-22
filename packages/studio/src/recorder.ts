/**
 * Intro and ending recording: the coach drags players while the clock runs.
 * Each drag (a "stroke") becomes one step: a straight move, or a smoothed run.
 */
import { dist, pathLengthM, rdp, resample, smoothPath, type P } from "@pss/geometry";
import type { Block } from "./timeline";

export interface Sample {
  id: string;
  /** One number per drag, so two drags of the same player stay separate. */
  stroke: number;
  /** ms since recording started. */
  t: number;
  at: P;
}

export const MIN_MOVE_M = 0.4;
export const MIN_STEP_MS = 200;
const MAX_RUN_POINTS = 24;

/**
 * Turn recorded samples into timeline blocks starting at `offsetMs` in `phase`.
 * RDP (0.8 m) decides straight vs curved; curved runs are smoothed with Catmull-Rom.
 */
export function strokesToBlocks(samples: readonly Sample[], opts: { offsetMs?: number; phase?: number; idPrefix?: string } = {}): Block[] {
  const offset = opts.offsetMs ?? 0;
  const phase = opts.phase ?? 0;
  const strokes = new Map<string, Sample[]>();
  for (const s of samples) {
    const k = `${s.id}#${s.stroke}`;
    strokes.set(k, [...(strokes.get(k) ?? []), s]);
  }
  const out: Block[] = [];
  let n = 0;
  for (const [, list] of [...strokes.entries()].sort(([a], [b]) => a.localeCompare(b))) {
    list.sort((a, b) => a.t - b.t);
    const pts = list.map((s) => s.at);
    if (pts.length < 2 || pathLengthM(pts) < MIN_MOVE_M) continue;
    const t0 = list[0]!.t;
    const ms = Math.max(MIN_STEP_MS, Math.round(list[list.length - 1]!.t - t0));
    const id = list[0]!.id;
    const simple = rdp(pts, 0.8);
    const start = Math.round(offset + t0);
    if (simple.length <= 2) {
      out.push({ id: `${opts.idPrefix ?? "r"}${n++}`, lane: id, phase, start, step: { kind: "move", who: id, to: pts[pts.length - 1]!, ms } });
    } else {
      const smooth = smoothPath(pts);
      const count = Math.min(MAX_RUN_POINTS, Math.max(3, Math.ceil(pathLengthM(smooth) / 1.5)));
      const path = resample(smooth, count).map((p) => ({ x: round2(p.x), y: round2(p.y) }));
      // The run must start exactly where the player was.
      path[0] = pts[0]!;
      if (dist(path[path.length - 1]!, pts[pts.length - 1]!) > 0.01) path[path.length - 1] = pts[pts.length - 1]!;
      out.push({ id: `${opts.idPrefix ?? "r"}${n++}`, lane: id, phase, start, step: { kind: "run_path", who: id, path, ms } });
    }
  }
  return out;
}

const round2 = (v: number) => Math.round(v * 100) / 100;

/** Collects samples at 60 Hz from pointer moves, plus the hold between them. */
export class Recorder {
  samples: Sample[] = [];
  private t0 = 0;
  private stroke = 0;
  private active: { id: string; stroke: number } | null = null;
  constructor(private readonly now: () => number = () => performance.now()) {}

  start() {
    this.samples = [];
    this.t0 = this.now();
    this.stroke = 0;
  }
  elapsed() {
    return this.now() - this.t0;
  }
  down(id: string, at: P) {
    this.active = { id, stroke: this.stroke++ };
    this.add(at);
  }
  move(at: P) {
    if (!this.active) return;
    const last = this.samples[this.samples.length - 1];
    // 60 Hz: at most one sample per frame.
    if (last && this.elapsed() - last.t < 1000 / 60 - 0.5) return;
    this.add(at);
  }
  up(at: P) {
    if (!this.active) return;
    this.add(at);
    this.active = null;
  }
  private add(at: P) {
    if (!this.active) return;
    // Only x and y: callers may pass a token position that also carries its facing.
    this.samples.push({ id: this.active.id, stroke: this.active.stroke, t: this.elapsed(), at: { x: at.x, y: at.y } });
  }
}
