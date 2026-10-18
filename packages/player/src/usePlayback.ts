import { useEffect, useRef, useState } from "react";
import type { SimEvent, SimResult } from "@pss/sim";

export interface PlaybackOpts {
  playing: boolean;
  /** Speed multiplier at time t (ms); < 1 is slow motion. */
  speedAt?: (t: number) => number;
  onEvent?: (e: SimEvent) => void;
  onEnd?: () => void;
}

/**
 * Plays precomputed simulation frames in real time. The simulation itself is
 * deterministic; this only decides which frame to show (D: renderer interpolates).
 */
export function usePlayback(sim: SimResult | null, opts: PlaybackOpts): number {
  const [t, setT] = useState(0);
  const cb = useRef(opts);
  cb.current = opts;

  useEffect(() => {
    setT(0);
    if (!sim || !opts.playing) return;
    let raf = 0;
    let last = -1;
    let cur = 0;
    let ev = 0;
    let done = false;
    const raf_ = typeof requestAnimationFrame === "function" ? requestAnimationFrame : (f: FrameRequestCallback) => setTimeout(() => f(Date.now()), 16) as unknown as number;
    const caf = typeof cancelAnimationFrame === "function" ? cancelAnimationFrame : (id: number) => clearTimeout(id);
    const step = (now: number) => {
      if (done) return;
      const dt = last < 0 ? 0 : Math.min(50, now - last);
      last = now;
      cur += dt * (cb.current.speedAt?.(cur) ?? 1);
      while (ev < sim.events.length && sim.events[ev]!.t <= cur) cb.current.onEvent?.(sim.events[ev++]!);
      if (cur >= sim.durationMs) {
        done = true;
        while (ev < sim.events.length) cb.current.onEvent?.(sim.events[ev++]!);
        setT(sim.durationMs);
        cb.current.onEnd?.();
        return;
      }
      setT(cur);
      raf = raf_(step);
    };
    raf = raf_(step);
    return () => {
      done = true;
      caf(raf);
    };
  }, [sim, opts.playing]);

  return t;
}
