import React from "react";
import type { Overlay } from "@steadyball/content";
import { pick, type Lang } from "@steadyball/i18n";
import {
  FIGURE_PARTS,
  STAGE_COLORS,
  STAGE_FADE,
  STAGE_H,
  STAGE_KITS,
  STAGE_W,
  camBetween,
  cameraFor,
  keyframeAt,
  liveOverlayFrames,
  overlayPrims,
  stageCamera,
  stagePicture,
  stageYaw,
  type CamKey,
  type Prim,
  type StageActor,
  type StageItem,
  type StagePicture,
  type Timeline,
} from "@steadyball/playback";
import { TICK_MS, snapshot, type SimState } from "@steadyball/sim";
import type { ReelBeat, ReelPlan } from "./plan.ts";

/**
 * The stage painter (E311): draws the app's shared stage picture (`stagePicture` in
 * @steadyball/playback) as SVG. Everything about what is where and in which colour is decided
 * there, so the app (Skia) and the reel (this) show the same picture. This file only turns the
 * reel's beats into the stage's input and paints the list.
 */
const FONT_NUM = "'Exo 2', sans-serif";
const fontFor = (lang: Lang) =>
  lang === "ka" ? "'Noto Sans Georgian', sans-serif" : "'Exo 2', sans-serif";

/** The scene's players by id (set per reel by `planOf`). */
export const PLAYERS = new Map<
  string,
  {
    team: "home" | "away";
    number: number;
    isGK?: boolean | undefined;
    highlight?: boolean | undefined;
  }
>();

/* ── the reel's beats as the stage's input ── */

const live = new WeakMap<Timeline, Prim[][] | null>();
function liveOf(b: ReelBeat): Prim[][] | null {
  if (!live.has(b.tl)) {
    const clip = b.played.clip;
    live.set(
      b.tl,
      clip.kind === "play"
        ? liveOverlayFrames(clip.sim, b.overlays, b.played.final)
        : null,
    );
  }
  return live.get(b.tl) ?? null;
}

/** The timeline frame on screen for a beat at reel ms `t`. */
export function frameAt(b: ReelBeat, t: number): number {
  const wall = Math.max(0, t - b.playStart);
  const k = Math.min(b.tl.wallToFrame.length - 1, Math.floor(wall / TICK_MS));
  return b.tl.wallToFrame[k] ?? 0;
}

/**
 * The camera for a beat at reel ms `t`: framed on everyone and the ball over the whole beat (the
 * app's director box is the scene's whole focus, far too wide for a camera this low), so it holds
 * still through the beat and glides to the next one. The yaw sways slowly all the time.
 */
const GLIDE_MS = 700;
const PAD_M = 2;
const boxes = new WeakMap<
  Timeline,
  { x: number; y: number; w: number; h: number }
>();
/** Who the beat is about: YOU and every player its own drawings name (the ball is added by the box). */
function castOf(b: ReelBeat): Set<string> {
  const ids = new Set<string>();
  const walk = (v: unknown) => {
    if (typeof v === "string") {
      if (PLAYERS.has(v)) ids.add(v);
    } else if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") Object.values(v).forEach(walk);
  };
  // the beat's own drawings, not the scene's (those often name everyone)
  walk(b.played.beat.overlays ?? []);
  for (const [id, p] of PLAYERS)
    if (p.highlight && p.team === "home") ids.add(id);
  return ids;
}
function beatBox(b: ReelBeat) {
  let box = boxes.get(b.tl);
  if (!box) {
    const cast = castOf(b);
    const xs = [...b.tl.bx];
    const ys = [...b.tl.by];
    b.tl.ids.forEach((id, k) => {
      if (!cast.has(id)) return;
      xs.push(...(b.tl.px[k] ?? []));
      ys.push(...(b.tl.py[k] ?? []));
    });
    const x0 = Math.min(...xs) - PAD_M;
    const y0 = Math.min(...ys) - PAD_M;
    box = {
      x: x0,
      y: y0,
      w: Math.max(...xs) + PAD_M - x0,
      h: Math.max(...ys) + PAD_M - y0,
    };
    boxes.set(b.tl, box);
  }
  return box;
}
function rawCam(b: ReelBeat, t: number): CamKey {
  return cameraFor(beatBox(b), stageYaw(t));
}
export function camAt(plan: ReelPlan, b: ReelBeat, t: number): CamKey {
  const i = plan.beats.indexOf(b);
  const prev = i > 0 ? plan.beats[i - 1] : undefined;
  const now = rawCam(b, t);
  const since = t - b.start;
  if (!prev || since >= GLIDE_MS) return now;
  return camBetween(rawCam(prev, b.start - 1), now, since / GLIDE_MS);
}

export function stageOf(
  plan: ReelPlan,
  b: ReelBeat,
  t: number,
  dir: { pulse?: string[]; lit?: Set<string> | null },
): StagePicture {
  const f = frameAt(b, t);
  const clip = b.played.clip;
  const playing = clip.kind === "play" && t - b.playStart < b.tl.durationMs;
  let prims: Prim[];
  const lv = liveOf(b);
  if (playing && lv && lv.length)
    prims = lv[Math.min(lv.length - 1, keyframeAt(f, lv.length))] ?? [];
  else {
    const final: SimState =
      clip.kind === "play" ? (clip.rewindTo ?? clip.sim.final) : clip.state;
    const snap = snapshot(final);
    prims = b.overlays
      .filter((o) => o.kind !== "arrow")
      .flatMap((o) => {
        try {
          return overlayPrims(o, snap);
        } catch {
          return [];
        }
      });
  }
  const pulse = new Set(dir.pulse ?? []);
  const actors: StageActor[] = b.tl.ids.flatMap((id, k) => {
    const p = PLAYERS.get(id);
    if (!p) return [];
    const me = !!p.highlight && p.team === "home";
    return [
      {
        id,
        x: b.tl.px[k]?.[f] ?? 0,
        y: b.tl.py[k]?.[f] ?? 0,
        kit: me ? "you" : p.isGK ? "keeper" : p.team,
        // the reels show YOU by colour and number, as the captions call him ("the 9")
        chip: String(p.number),
        you: me,
        alpha: dir.lit && !dir.lit.has(id) ? 0.35 : 1,
        pulse: pulse.has(id),
      },
    ];
  });
  const at0 = (ref: string | { x: number; y: number }) => {
    if (typeof ref !== "string")
      return { x: ref.x * 0.68, y: (100 - ref.y) * 1.05 };
    const k = b.tl.ids.indexOf(ref);
    return k < 0 ? null : { x: b.tl.px[k]?.[0] ?? 0, y: b.tl.py[k]?.[0] ?? 0 };
  };
  const arrows = b.overlays
    .filter((o): o is Extract<Overlay, { kind: "arrow" }> => o.kind === "arrow")
    .flatMap((o) => {
      const from = at0(o.from);
      const to = at0(o.to);
      return from && to
        ? [
            {
              from,
              to,
              style: o.style,
              tone: o.tone,
              bend: o.bend,
              order: o.order,
            },
          ]
        : [];
    });
  const held = (b.tl.bh[f] ?? 0) * 0.9;
  const cam = stageCamera(camAt(plan, b, t));
  return stagePicture(cam, {
    actors,
    ball: { x: (b.tl.bx[f] ?? 0) + held, y: (b.tl.by[f] ?? 0) + held * 0.4 },
    prims,
    arrows,
    arrowMs: t - b.start,
    ms: t,
  });
}

/* ── the painter ── */

const pts = (ps: readonly { x: number; y: number }[], close: boolean) =>
  ps
    .map((p, i) => `${i ? "L" : "M"}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join("") + (close ? "Z" : "");

function Item({ it, lang }: { it: StageItem; lang: Lang }) {
  switch (it.k) {
    case "poly":
      return (
        <path
          d={pts(it.pts, true)}
          fill={it.fill}
          stroke={it.stroke}
          strokeWidth={it.width}
          strokeDasharray={it.dash?.join(" ")}
          strokeLinejoin="round"
          opacity={it.opacity}
        />
      );
    case "line":
      return (
        <path
          d={pts(it.pts, false)}
          fill="none"
          stroke={it.color}
          strokeWidth={it.width}
          strokeDasharray={it.dash?.join(" ")}
          strokeLinecap={it.cap ?? "butt"}
          strokeLinejoin="round"
          opacity={it.opacity}
        />
      );
    case "figure": {
      const kit = STAGE_KITS[it.kit];
      const fill = (f: string) =>
        f === "shirt"
          ? kit.shirt
          : f === "dark"
            ? STAGE_COLORS.dark
            : STAGE_COLORS.head;
      return (
        <g
          transform={`translate(${it.x.toFixed(1)} ${it.y.toFixed(1)}) scale(${it.s.toFixed(3)})`}
          opacity={it.alpha}
        >
          {FIGURE_PARTS.map((p, i) =>
            p.k === "rect" ? (
              <rect
                key={i}
                x={p.x}
                y={p.y}
                width={p.w}
                height={p.h}
                rx={p.r}
                fill={fill(p.fill)}
                stroke={p.edge ? kit.edge : undefined}
                strokeWidth={p.edge ? 2 : undefined}
              />
            ) : p.k === "path" ? (
              <path
                key={i}
                d={p.d}
                fill={fill(p.fill)}
                stroke={kit.edge}
                strokeWidth={2.5}
              />
            ) : (
              <circle key={i} cx={p.cx} cy={p.cy} r={p.r} fill={fill(p.fill)} />
            ),
          )}
        </g>
      );
    }
    case "chip": {
      const num = /^[0-9]+$/.test(it.text);
      const w = Math.max(34, it.text.length * (num ? 15 : 17) + 20);
      return (
        <g
          transform={`translate(${it.x.toFixed(1)} ${it.y.toFixed(1)}) scale(${it.s.toFixed(3)})`}
          opacity={it.alpha}
        >
          <rect
            x={-w / 2}
            y={-34}
            width={w}
            height={33}
            rx={6}
            fill={it.bg}
            stroke={it.edge}
            strokeWidth={2}
          />
          <text
            y={-10}
            textAnchor="middle"
            fontSize={25}
            fontWeight={800}
            fontStyle={num || lang !== "ka" ? "italic" : "normal"}
            fontFamily={num ? FONT_NUM : fontFor(lang)}
            fill={it.ink}
          >
            {it.text}
          </text>
        </g>
      );
    }
    case "pop": {
      const text = typeof it.text === "string" ? it.text : pick(it.text, lang);
      const shown = lang === "ka" ? text : text.toUpperCase();
      const w = shown.length * (lang === "ka" ? 17 : 18) + 34;
      return (
        <g transform={`translate(${it.x.toFixed(1)} ${it.y.toFixed(1)})`}>
          <path
            d={`M${-w / 2 + 6} -40L${w / 2 + 6} -40L${w / 2 - 6} 0L${-w / 2 - 6} 0Z`}
            fill={it.bg}
            stroke={STAGE_COLORS.sky}
            strokeWidth={3}
            strokeLinejoin="round"
          />
          <text
            y={-11}
            textAnchor="middle"
            fontSize={27}
            fontWeight={800}
            fontStyle={lang === "ka" ? "normal" : "italic"}
            fontFamily={fontFor(lang)}
            fill={it.ink}
          >
            {shown}
          </text>
        </g>
      );
    }
    case "ground": {
      const text = typeof it.text === "string" ? it.text : pick(it.text, lang);
      const num = /^[0-9]+$/.test(text);
      return (
        <g
          transform={`matrix(${it.m.map((v) => v.toFixed(4)).join(" ")})`}
          opacity={it.opacity}
        >
          <text
            textAnchor="middle"
            dominantBaseline="central"
            fontSize={100}
            fontWeight={800}
            fontStyle={num || lang !== "ka" ? "italic" : "normal"}
            fontFamily={num ? FONT_NUM : fontFor(lang)}
            fill={it.color}
          >
            {num || lang === "ka" ? text : text.toUpperCase()}
          </text>
        </g>
      );
    }
    case "ball": {
      const r = it.r;
      return (
        <g>
          <circle
            cx={it.x}
            cy={it.y}
            r={r}
            fill="#FFFFFF"
            stroke={STAGE_COLORS.dark}
            strokeWidth={2}
          />
          <circle
            cx={it.x + r * 0.15}
            cy={it.y - r * 0.1}
            r={r * 0.38}
            fill={STAGE_COLORS.dark}
          />
        </g>
      );
    }
  }
}

/** The whole stage, 1080 × 1920: the sky, the pitch fading into it, then the words over it. */
export function StageView({ pic, lang }: { pic: StagePicture; lang: Lang }) {
  return (
    <svg
      width={STAGE_W}
      height={STAGE_H}
      viewBox={`0 0 ${STAGE_W} ${STAGE_H}`}
      style={{ position: "absolute", inset: 0 }}
    >
      <defs>
        <linearGradient
          id="stage-fade-g"
          gradientUnits="userSpaceOnUse"
          x1={0}
          y1={STAGE_FADE.from}
          x2={0}
          y2={STAGE_FADE.to}
        >
          <stop offset={0} stopColor="#000" />
          <stop offset={1} stopColor="#fff" />
        </linearGradient>
        <mask
          id="stage-fade"
          maskUnits="userSpaceOnUse"
          x={0}
          y={0}
          width={STAGE_W}
          height={STAGE_H}
        >
          <rect
            x={0}
            y={0}
            width={STAGE_W}
            height={STAGE_H}
            fill="url(#stage-fade-g)"
          />
        </mask>
      </defs>
      <rect
        x={0}
        y={0}
        width={STAGE_W}
        height={STAGE_H}
        fill={STAGE_COLORS.sky}
      />
      <g mask="url(#stage-fade)">
        {pic.world.map((it, i) => (
          <Item key={i} it={it} lang={lang} />
        ))}
      </g>
      {pic.over.map((it, i) => (
        <Item key={`o${i}`} it={it} lang={lang} />
      ))}
    </svg>
  );
}
