import React from "react";
import { pick, type Lang } from "@steadyball/i18n";
import {
  FIGURE_PARTS,
  STAGE_COLORS,
  STAGE_FADE,
  STAGE_H,
  STAGE_KITS,
  STAGE_W,
  liveOverlayFrames,
  primsAt,
  stageArrows,
  stageBox,
  stageCam,
  stageCamera,
  stageCast,
  stageDirector,
  stageInput,
  stagePicture,
  stillPrims,
  storyFrame,
  type CamKey,
  type Prim,
  type StageItem,
  type StagePicture,
  type Timeline,
} from "@steadyball/playback";
import type { Scene } from "@steadyball/content";
import type { ReelBeat, ReelPlan } from "./plan.ts";

/**
 * The stage painter (E312): draws the app's shared stage picture (`stagePicture` in
 * @steadyball/playback) as SVG. What is where, the camera, the pace and the colours are decided
 * there (the app's lesson player calls the same helpers), so a lesson and its reel are one
 * picture. This file only paints the list.
 */
const FONT_NUM = "'Exo 2', sans-serif";
const fontFor = (lang: Lang) =>
  lang === "ka" ? "'Noto Sans Georgian', sans-serif" : "'Exo 2', sans-serif";

/** Worked out once per beat: the live drawings, the still ones, the arrows, the camera's box. */
interface Prepared {
  live: Prim[][] | null;
  still: Prim[];
  arrows: ReturnType<typeof stageArrows>;
  box: ReturnType<typeof stageBox>;
}
const prepared = new WeakMap<Timeline, Prepared>();
function prep(b: ReelBeat, players: Scene["players"]): Prepared {
  let p = prepared.get(b.tl);
  if (!p) {
    const clip = b.played.clip;
    p = {
      live:
        clip.kind === "play"
          ? liveOverlayFrames(clip.sim, b.overlays, b.played.final)
          : null,
      still: stillPrims(
        b.overlays,
        clip.kind === "play" ? (clip.rewindTo ?? clip.sim.final) : clip.state,
      ),
      arrows: stageArrows(b.tl, b.overlays),
      box: stageBox(b.tl, stageCast(players, b.played.beat.overlays ?? [])),
    };
    prepared.set(b.tl, p);
  }
  return p;
}

/** The timeline frame on screen for a beat at reel ms `t` (the kids' pace). */
export const frameAt = (b: ReelBeat, t: number): number =>
  storyFrame(b.tl, t - b.playStart);

/** The camera at reel ms `t`: framed on the beat's cast; a new beat glides in from the last. */
export function camAt(plan: ReelPlan, b: ReelBeat, t: number): CamKey {
  const i = plan.beats.indexOf(b);
  const prev = i > 0 ? plan.beats[i - 1] : undefined;
  return stageCam(
    prep(b, plan.scene.players).box,
    prev ? prep(prev, plan.scene.players).box : null,
    t - b.start,
    t,
  );
}

export function stageOf(plan: ReelPlan, b: ReelBeat, t: number): StagePicture {
  const p = prep(b, plan.scene.players);
  const f = frameAt(b, t);
  const playing = b.played.clip.kind === "play" && t < b.playEnd;
  return stagePicture(
    stageCamera(camAt(plan, b, t)),
    stageInput({
      tl: b.tl,
      f,
      players: plan.scene.players,
      prims: primsAt(f, playing, p.live, p.still),
      arrows: p.arrows,
      arrowMs: t - b.start,
      ms: t,
      dir: stageDirector(b.tl, f),
    }),
  );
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
