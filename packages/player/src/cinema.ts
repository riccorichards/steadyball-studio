/**
 * Director effects at a moment in time (D18). Pure functions over the cues a
 * simulation produced, so the player, the Studio and snapshots agree.
 */
import { resolveLandmark, type P, type Rect, type Shape } from "@pss/geometry";
import type { DirectorStep, Hint, Localized, Zone } from "@pss/schema";
import type { Cue } from "@pss/sim";
import { lerpBox, viewBoxFor, type ViewBox } from "./viewport";

export const ease = (u: number) => 1 - (1 - u) ** 3;
const easeInOut = (u: number) => (u < 0.5 ? 4 * u * u * u : 1 - (-2 * u + 2) ** 3 / 2);
const clamp01 = (u: number) => (u < 0 ? 0 : u > 1 ? 1 : u);
const progress = (c: Cue, t: number) => (c.end <= c.t ? 1 : clamp01((t - c.t) / (c.end - c.t)));

type Of<K extends DirectorStep["kind"]> = Extract<DirectorStep, { kind: K }>;
const ofKind = <K extends DirectorStep["kind"]>(cues: readonly Cue[], k: K) => cues.filter((c) => c.step.kind === k) as (Cue & { step: Of<K> })[];

export const PITCH_RECT: Rect = { x0: 0, x1: 100, y0: 0, y1: 100 };

export interface CameraCtx {
  size: { w: number; h: number };
  /** The stage's camera focus. */
  focus: Rect;
  /** Player positions at time t (for follow shots). */
  posAt: (t: number) => Record<string, P>;
}

function cameraTarget(step: Of<"camera">, t: number, ctx: CameraCtx): ViewBox {
  const to = step.to;
  if ("preset" in to) return viewBoxFor(to.preset === "pitch" ? PITCH_RECT : ctx.focus, ctx.size);
  if ("follow" in to) {
    const p = ctx.posAt(t)[to.follow] ?? { x: 50, y: 50 };
    const w = (to.widthM ?? 30) / 0.68;
    const h = (to.widthM ?? 30) / 1.05;
    return viewBoxFor({ x0: p.x - w / 2, x1: p.x + w / 2, y0: p.y - h / 2, y1: p.y + h / 2 }, ctx.size);
  }
  return viewBoxFor(to, ctx.size);
}

/** The camera at time t: each camera cue eases from wherever the camera was when it started. */
export function cameraAt(cues: readonly Cue[], t: number, base: ViewBox, ctx: CameraCtx): ViewBox {
  const cams = ofKind(cues, "camera");
  let from = base;
  let active: (Cue & { step: Of<"camera"> }) | null = null;
  const evalAt = (c: Cue & { step: Of<"camera"> }, f: ViewBox, time: number) => lerpBox(f, cameraTarget(c.step, time, ctx), easeInOut(progress(c, time)));
  for (const c of cams) {
    if (c.t > t) break;
    if (active) from = evalAt(active, from, c.t);
    active = c;
  }
  return active ? evalAt(active, from, t) : base;
}

export const hasCamera = (cues: readonly Cue[]) => cues.some((c) => c.step.kind === "camera");
export const hasSlowmo = (cues: readonly Cue[]) => cues.some((c) => c.step.kind === "slowmo");

/** Playback speed at t from slow-motion cues (1 when none is running). */
export function speedAt(cues: readonly Cue[], t: number): number {
  let f = 1;
  for (const c of ofKind(cues, "slowmo")) if (t >= c.t && t < c.end) f = Math.min(f, c.step.factor);
  return f;
}

export type SpotOn = { zone: Zone } | { players: string[] };
export interface Spot {
  on: SpotOn;
  /** Darkness outside the lit area, 0..0.9. */
  alpha: number;
}

/** Spotlight at t. It stays on until another spotlight step changes it (on: null switches it off). */
export function spotlightAt(cues: readonly Cue[], t: number): Spot | null {
  let prev: Spot | null = null;
  let cur: Spot | null = null;
  for (const c of ofKind(cues, "spotlight")) {
    if (c.t > t) break;
    prev = cur as Spot | null;
    const u = ease(progress(c, t));
    const dim = c.step.dim ?? 0.5;
    const pv: Spot | null = prev;
    if (c.step.on === null) cur = pv ? { on: pv.on, alpha: pv.alpha * (1 - u) } : null;
    else cur = { on: c.step.on, alpha: pv ? dim : dim * u };
  }
  return cur && cur.alpha > 0.001 ? cur : null;
}

/** Players pulsing at t. */
export function pulsingAt(cues: readonly Cue[], t: number): string[] {
  const out = new Set<string>();
  for (const c of ofKind(cues, "pulse")) if (t >= c.t && t < c.end) for (const id of c.step.who) out.add(id);
  return [...out];
}

/** Zones revealed so far (they stay), with their fade-in. */
export function revealsAt(cues: readonly Cue[], t: number): { zone: Zone; alpha: number }[] {
  return ofKind(cues, "reveal")
    .filter((c) => c.t <= t)
    .map((c) => ({ zone: c.step.zone, alpha: ease(progress(c, t)) }));
}

/** Caption showing at t. */
export function captionAt(cues: readonly Cue[], t: number): Localized | null {
  let out: Localized | null = null;
  for (const c of ofKind(cues, "caption")) if (t >= c.t && t < c.end) out = c.step.text;
  return out;
}

/** What carries from the intro into the task: the spotlight and revealed zones. */
export function persistentAt(cues: readonly Cue[], t: number) {
  return { spot: spotlightAt(cues, t), reveals: revealsAt(cues, t).map((r) => ({ ...r, alpha: 1 })) };
}

export function zoneShape(z: Zone, snap: Parameters<typeof resolveLandmark>[1]): Shape | null {
  try {
    return typeof z === "string" ? resolveLandmark(z, snap) : { kind: "rect", ...z };
  } catch {
    return null;
  }
}

/** Hints reached after `wrong` wrong tries; the highest level's text shows, the rest accumulates. */
export interface HintState {
  level: number;
  text: Localized | null;
  showZones: boolean;
  reveal: Zone[];
  pulse: string[];
  spotlight: SpotOn | null;
  ghost: boolean;
}

export function hintState(hints: readonly Hint[] | undefined, wrong: number): HintState {
  const out: HintState = { level: 0, text: null, showZones: false, reveal: [], pulse: [], spotlight: null, ghost: false };
  for (const h of hints ?? []) {
    if (h.afterWrong > wrong) continue;
    out.level++;
    if (h.text) out.text = h.text;
    if (h.showZones) out.showZones = true;
    if (h.reveal) out.reveal.push(...h.reveal);
    if (h.pulse) out.pulse = [...new Set([...out.pulse, ...h.pulse])];
    if (h.spotlight) out.spotlight = h.spotlight;
    if (h.ghost) out.ghost = true;
  }
  return out;
}

/** XP after hints: each level used costs 25 %, never below 25 %. */
export const xpAfterHints = (xp: number, levelsUsed: number) => Math.round(xp * Math.max(0.25, 1 - 0.25 * levelsUsed));
