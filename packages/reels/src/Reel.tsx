import { loadFont } from "@remotion/fonts";
import React from "react";
import {
  AbsoluteFill,
  Audio,
  Sequence,
  staticFile,
  useCurrentFrame,
} from "remotion";
import { parseCaption } from "@steadyball/content";
import { STRINGS, pick, type Lang } from "@steadyball/i18n";
import {
  STAGE_COLORS,
  STAGE_H,
  STAGE_LAYOUT,
  STORY_PACE,
  soundCues,
} from "@steadyball/playback";
import {
  FPS,
  H,
  W,
  beatAt,
  planReel,
  type ReelBeat,
  type ReelPlan,
  type AskVoices,
  type Voices,
} from "./plan.ts";
import { StageView, stageOf } from "./stage.tsx";

/**
 * A reel in the reels' look (E312): the 3D stage fills the frame and fades into the violet sky,
 * chapter titles above it, one caption box under the action, the question as a chapter of its own,
 * and the logo end card. Same fonts, sizes and motion as the HyperFrames reels.
 */
for (const [family, file, weight, style] of [
  ["Exo 2", "Exo2_600SemiBold.ttf", "600", "normal"],
  ["Exo 2", "Exo2_700Bold.ttf", "700", "normal"],
  ["Exo 2", "Exo2_900Black.ttf", "900", "normal"],
  ["Exo 2", "Exo2_800ExtraBold_Italic.ttf", "800", "italic"],
  ["Exo 2", "Exo2_900Black_Italic.ttf", "900", "italic"],
  ["Noto Sans Georgian", "NotoSansGeorgian_600SemiBold.ttf", "600", "normal"],
  ["Noto Sans Georgian", "NotoSansGeorgian_700Bold.ttf", "700", "normal"],
  ["Noto Sans Georgian", "NotoSansGeorgian_800ExtraBold.ttf", "800", "normal"],
  [
    "Noto Sans Georgian SC",
    "NotoSansGeorgianSemiCondensed-Black.ttf",
    "900",
    "normal",
  ],
] as const)
  void loadFont({ family, url: staticFile(`fonts/${file}`), weight, style });

/** The props a reel is rendered from: the lesson file as it is, the language, its voices. */
export type ReelProps = {
  lesson: unknown;
  lang: Lang;
  voices?: Voices;
  asks?: AskVoices;
};

const C = {
  ...STAGE_COLORS,
  ink: "#FFFFFF",
  muted: "#B8AEE8",
  ghost: "#4B3F94",
} as const;
const s = (lang: Lang, key: string) =>
  (STRINGS[lang] as Record<string, string>)[key] ?? key;
const caps = (lang: Lang, t: string) => (lang === "ka" ? t : t.toUpperCase());
const body = (lang: Lang) =>
  lang === "ka" ? "'Noto Sans Georgian', sans-serif" : "'Exo 2', sans-serif";

const plans = new Map<string, ReelPlan>();
export function planOf(p: ReelProps): ReelPlan {
  const key = `${p.lang}:${JSON.stringify(p.voices ?? {})}:${JSON.stringify(p.asks ?? {})}:${String((p.lesson as { id?: string }).id)}`;
  let plan = plans.get(key);
  if (!plan) {
    plan = planReel(p.lesson, p.lang, p.voices, p.asks);
    plans.set(key, plan);
  }
  return plan;
}

/* ── motion: the eases the HyperFrames reels use ── */
const clamp01 = (u: number) => (u < 0 ? 0 : u > 1 ? 1 : u);
const prog = (t: number, at: number, ms: number) => clamp01((t - at) / ms);
const expoOut = (u: number) => (u >= 1 ? 1 : 1 - 2 ** (-10 * u));
const p2Out = (u: number) => 1 - (1 - u) ** 2;
const p3Out = (u: number) => 1 - (1 - u) ** 3;
const p2In = (u: number) => u * u;
const p3InOut = (u: number) =>
  u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
const p2InOut = (u: number) =>
  u < 0.5 ? 2 * u * u : 1 - (-2 * u + 2) ** 2 / 2;
const backOut = (k: number) => (u: number) =>
  1 + (k + 1) * (u - 1) ** 3 + k * (u - 1) ** 2;
const mix = (a: string, b: string, u: number) => {
  const h = (c: string, i: number) =>
    parseInt(c.slice(1 + i * 2, 3 + i * 2), 16);
  const ch = [0, 1, 2].map((i) =>
    Math.round(h(a, i) + (h(b, i) - h(a, i)) * clamp01(u)),
  );
  return `rgb(${ch.join(",")})`;
};

/* ── chapter titles ── */

interface Chapter {
  from: number;
  to: number;
  first: boolean;
  last: boolean;
  label: string;
  l1: string;
  l2: string;
  sub: string;
  bad: boolean;
}
function chaptersOf(plan: ReelPlan, lang: Lang): Chapter[] {
  const titled = plan.beats.filter((b) => b.played.beat.title);
  const outro = plan.total - plan.outroMs;
  return titled.map((b, i) => {
    const tt = b.played.beat.title!;
    const next = titled[i + 1];
    return {
      from: i === 0 ? 0 : b.start,
      to: next ? next.start : outro,
      first: i === 0,
      last: !next,
      label: caps(lang, tt.label ? pick(tt.label, lang) : plan.title),
      l1: caps(lang, pick(tt.l1, lang)),
      l2: caps(lang, pick(tt.l2, lang)),
      sub: tt.sub ? caps(lang, pick(tt.sub, lang)) : "",
      bad: tt.tone === "bad",
    };
  });
}
/** One size per chapter, both lines inside 730 px (an estimate of the glyphs' widths). */
const fitSize = (lang: Lang, lines: string[]) => {
  const base = lang === "ka" ? 104 : 112;
  const em = lang === "ka" ? 0.6 : 0.56;
  const longest = Math.max(...lines.map((l) => l.length), 1);
  return Math.min(base, Math.floor(730 / (longest * em)));
};

function Title({ c, t, lang }: { c: Chapter; t: number; lang: Lang }) {
  if (t < c.from || t >= c.to) return null;
  const st = c.first ? c.from : c.from + 80;
  const out = c.last ? 0 : p2In(prog(t, c.to - 220, 200));
  const size = fitSize(lang, [c.l1, c.l2]);
  const ka = lang === "ka";
  const head = ka
    ? "'Noto Sans Georgian SC', sans-serif"
    : "'Exo 2', sans-serif";
  const lineStyle: React.CSSProperties = {
    fontFamily: head,
    fontWeight: 900,
    fontStyle: ka ? "normal" : "italic",
    fontSize: size,
    lineHeight: ka ? 1.18 : 1.02,
    letterSpacing: ka ? 0 : "-0.01em",
    whiteSpace: "nowrap",
    position: "relative",
  };
  const shown = (from: number) => (c.first ? 1 : from);
  const label = shown(expoOut(prog(t, st, 300)));
  const bar = c.first ? 1 : expoOut(prog(t, st + 300, 380));
  const subU = shown(p2Out(prog(t, st + 550, 200)));
  const w1 = c.l1.split(" ");
  const w2 = c.l2.split(" ");
  return (
    <div
      style={{
        position: "absolute",
        left: 120,
        top: 300,
        width: 768,
        opacity: 1 - out,
        filter: `blur(${out * 8}px)`,
      }}
    >
      <div
        style={{
          display: "inline-block",
          padding: ka ? "8px 16px 7px" : "6px 16px 7px",
          background: C.cyan,
          color: C.sky,
          fontFamily: body(lang),
          fontWeight: 800,
          fontStyle: ka ? "normal" : "italic",
          fontSize: 28,
          letterSpacing: ka ? "0.02em" : "0.08em",
          lineHeight: 1,
          opacity: label,
          transform: `translateX(${(1 - label) * -14}px)`,
        }}
      >
        {c.label}
      </div>
      <div style={{ ...lineStyle, marginTop: 18 }}>
        {w1.map((w, i) => {
          const u = shown(p2Out(prog(t, st + 50 + i * 80, 180)));
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                opacity: u,
                color: mix(C.ghost, C.ink, u),
                marginRight: "0.25em",
              }}
            >
              {w}
            </span>
          );
        })}
      </div>
      <div
        style={{
          ...lineStyle,
          display: "inline-block",
          padding: "0 22px 4px 12px",
          marginLeft: -12,
        }}
      >
        <div
          style={{
            position: "absolute",
            left: 0,
            top: "6%",
            width: "100%",
            height: "92%",
            background: c.bad ? C.bad : C.cyan,
            transformOrigin: "0 50%",
            transform: `skewX(-10deg) scaleX(${bar})`,
          }}
        />
        <span style={{ position: "relative" }}>
          {w2.map((w, i) => {
            const o = shown(p2Out(prog(t, st + 120 + i * 80, 120)));
            const dark = c.first ? 1 : prog(t, st + 360 + i * 60, 100);
            return (
              <span
                key={i}
                style={{
                  display: "inline-block",
                  opacity: o,
                  color: mix(C.ghost, C.sky, dark),
                  marginRight: i < w2.length - 1 ? "0.25em" : 0,
                }}
              >
                {w}
              </span>
            );
          })}
        </span>
      </div>
      {c.sub && (
        <div
          style={{
            marginTop: 16,
            fontFamily: body(lang),
            fontWeight: 600,
            fontSize: 28,
            letterSpacing: ka ? "0.02em" : "0.12em",
            color: C.muted,
            opacity: subU,
            filter: `blur(${(1 - subU) * 6}px)`,
          }}
        >
          {c.sub}
        </div>
      )}
    </div>
  );
}

/* ── the caption: one box under the action, the key word in cyan ── */

/** Text with every "მე-6-ს" / "9-й" kept on one line (a line never breaks at its hyphens). */
function Unbroken({ text }: { text: string }) {
  const parts = text.split(/(\S*\d\S*)/);
  return (
    <>
      {parts.map((p, i) =>
        i % 2 ? (
          <span key={i} style={{ whiteSpace: "nowrap" }}>
            {p}
          </span>
        ) : (
          p
        ),
      )}
    </>
  );
}

function Caption({ b, t, lang }: { b: ReelBeat; t: number; lang: Lang }) {
  const from = b.start + 150;
  const to = b.askAt ?? b.end;
  if (t < from || t >= to) return null;
  const u = p3Out(prog(t, from, 160));
  const out = prog(t, to - 140, 120);
  const cap = parseCaption(pick(b.played.beat.say, lang));
  const k = cap.key;
  const ka = lang === "ka";
  // E317: the key word lights as the voice says it: a cyan marker wipes across it (left to right,
  // 220 ms) and the word turns dark on it. Without a timed voice it is simply cyan, as in the app.
  const keyAt = b.voice?.keyMs !== undefined ? b.start + b.voice.keyMs : null;
  const lit = keyAt === null ? 1 : expoOut(prog(t, keyAt - 40, 220));
  const pop = keyAt === null ? 0 : Math.sin(Math.PI * prog(t, keyAt - 40, 260));
  return (
    <div
      style={{
        position: "absolute",
        left: 120,
        width: 660,
        bottom: STAGE_H - STAGE_LAYOUT.captionBottom,
        textAlign: "center",
      }}
    >
      <div
        style={{
          display: "inline-block",
          maxWidth: 660,
          padding: "14px 28px 16px",
          background: C.deep,
          color: C.ink,
          fontFamily: body(lang),
          fontWeight: 700,
          fontSize: ka ? 38 : 42,
          lineHeight: ka ? 1.32 : 1.18,
          opacity: u * (1 - out),
          filter: `blur(${(1 - u) * 6}px)`,
          transform: `skewX(${(1 - u) * -6}deg)`,
        }}
      >
        {k ? (
          <>
            <Unbroken text={cap.text.slice(0, k.start)} />
            {keyAt === null ? (
              <span style={{ color: C.cyan }}>
                {cap.text.slice(k.start, k.end)}
              </span>
            ) : (
              <span
                style={{
                  color: lit > 0.5 ? C.deep : C.ink,
                  backgroundImage: `linear-gradient(${C.cyan}, ${C.cyan})`,
                  backgroundRepeat: "no-repeat",
                  backgroundSize: `${(lit * 100).toFixed(1)}% 100%`,
                  padding: "0 6px",
                  margin: "0 1px",
                  boxDecorationBreak: "clone",
                  WebkitBoxDecorationBreak: "clone",
                  display: "inline-block",
                  transform: `scale(${(1 + pop * 0.06).toFixed(3)}) skewX(-6deg)`,
                }}
              >
                {cap.text.slice(k.start, k.end)}
              </span>
            )}
            <Unbroken text={cap.text.slice(k.end)} />
          </>
        ) : (
          <Unbroken text={cap.text} />
        )}
      </div>
    </div>
  );
}

/* ── the question: a chapter of its own, three answers, a 5…1 countdown, the right one lights ── */

function Question({ b, t, lang }: { b: ReelBeat; t: number; lang: Lang }) {
  const q = b.played.beat.predict;
  if (!q || b.askAt === null || t < b.askAt || t >= b.end) return null;
  const ka = lang === "ka";
  const st = b.askAt;
  const label = expoOut(prog(t, st, 300));
  const head = caps(lang, pick(q.question, lang));
  const words = head.split(" ");
  // two lines at most: split the question near its middle
  const cut = Math.max(1, Math.round(words.length / 2));
  const lines =
    words.length > 3
      ? [words.slice(0, cut).join(" "), words.slice(cut).join(" ")]
      : [head];
  const size = Math.min(84, fitSize(lang, lines));
  const revealed = b.revealAt !== null && t >= b.revealAt;
  const left = b.revealAt !== null ? Math.ceil((b.revealAt - t) / 1000) : 0;
  const counting =
    b.countdownAt !== null && t >= b.countdownAt && !revealed && left > 0;
  const tick = (b.revealAt ?? 0) - left * 1000;
  const out = p2In(prog(t, b.end - 220, 200));
  return (
    <div style={{ opacity: 1 - out }}>
      <div style={{ position: "absolute", left: 120, top: 300, width: 768 }}>
        <div
          style={{
            display: "inline-block",
            padding: ka ? "8px 16px 7px" : "6px 16px 7px",
            background: C.gold,
            color: C.sky,
            fontFamily: body(lang),
            fontWeight: 800,
            fontStyle: ka ? "normal" : "italic",
            fontSize: 28,
            letterSpacing: ka ? "0.02em" : "0.08em",
            lineHeight: 1,
            opacity: label,
            transform: `translateX(${(1 - label) * -14}px)`,
          }}
        >
          {caps(lang, s(lang, "story.yourCall"))}
        </div>
        {lines.map((ln, i) => {
          const u = p2Out(prog(t, st + 50 + i * 120, 220));
          return (
            <div
              key={i}
              style={{
                marginTop: i ? 0 : 18,
                fontFamily: ka
                  ? "'Noto Sans Georgian SC', sans-serif"
                  : "'Exo 2', sans-serif",
                fontWeight: 900,
                fontStyle: ka ? "normal" : "italic",
                fontSize: size,
                lineHeight: ka ? 1.18 : 1.04,
                whiteSpace: "nowrap",
                color: mix(C.ghost, C.ink, u),
                opacity: u,
              }}
            >
              {ln}
            </div>
          );
        })}
      </div>
      {/* the answers, stacked where the caption sits */}
      <div
        style={{
          position: "absolute",
          left: 120,
          width: 660,
          bottom: STAGE_H - STAGE_LAYOUT.captionBottom,
          display: "flex",
          flexDirection: "column",
          gap: 14,
        }}
      >
        {q.options.map((o, i) => {
          const u = backOut(2)(prog(t, st + 300 + i * 110, 320));
          const lit = revealed && o.right;
          const dim = revealed && !o.right;
          const pop = lit
            ? 1 + 0.04 * Math.sin(prog(t, b.revealAt ?? 0, 300) * Math.PI)
            : 1;
          return (
            <div
              key={i}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 18,
                background: lit ? C.cyan : C.deep,
                color: lit ? C.sky : C.ink,
                padding: "12px 22px 14px 12px",
                fontFamily: body(lang),
                fontWeight: 700,
                fontSize: ka ? 34 : 38,
                lineHeight: 1.15,
                opacity: clamp01(u) * (dim ? 0.4 : 1),
                transform: `translateX(${(1 - Math.min(1, u)) * -30}px) scale(${pop})`,
                transformOrigin: "0 50%",
              }}
            >
              <span
                style={{
                  display: "inline-block",
                  minWidth: 52,
                  textAlign: "center",
                  padding: "4px 0 6px",
                  background: lit ? C.sky : C.cyan,
                  color: lit ? C.cyan : C.sky,
                  fontFamily: "'Exo 2', sans-serif",
                  fontWeight: 800,
                  fontStyle: "italic",
                  transform: "skewX(-10deg)",
                }}
              >
                {"ABC"[i]}
              </span>
              <span>{pick(o.text, lang)}</span>
            </div>
          );
        })}
      </div>
      {counting && (
        <div
          style={{
            position: "absolute",
            left: 120,
            width: 660,
            top: 850,
            textAlign: "center",
            fontFamily: "'Exo 2', sans-serif",
            fontWeight: 900,
            fontStyle: "italic",
            fontSize: 150,
            lineHeight: 1,
            color: C.gold,
            WebkitTextStroke: `8px ${C.sky}`,
            paintOrder: "stroke",
            opacity: 1 - p2In(prog(t, tick + 700, 300)),
            transform: `scale(${backOut(2)(prog(t, tick, 260))})`,
          }}
        >
          {left}
        </div>
      )}
    </div>
  );
}

/* ── the end card: a sheet rises, the logo draws itself, the slogan and the call to action ── */

const SHEET_TOP = (() => {
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const top: [number, number][] = [];
  for (let i = 0; i <= 40; i++)
    top.push([(1160 * i) / 40, 60 + (rnd() - 0.5) * 40 + (i % 2 ? 14 : -14)]);
  return (grow: number) =>
    "M" +
    top.map(([x, y]) => `${x.toFixed(1)} ${(y - grow).toFixed(1)}`).join("L") +
    "L1160 2200L0 2200Z";
})();

function EndCard({ t, lang }: { t: number; lang: Lang }) {
  const ka = lang === "ka";
  const slogan = s(lang, "start.tagline");
  const full = s(lang, "reel.cta");
  const rest = full.startsWith(slogan)
    ? full.slice(slogan.length).trim()
    : full;
  const [cta = "", sub = ""] = rest.split(" · ");
  const y = 1980 + (-120 - 1980) * p3InOut(prog(t, 0, 500));
  const line = p2InOut(prog(t, 420, 400));
  const ring = p2InOut(prog(t, 580, 500));
  const spot = backOut(3)(prog(t, 980, 300));
  const kick = p3Out(prog(t, 1200, 450));
  const trail =
    t < 1220
      ? 0
      : t < 1340
        ? (t - 1220) / 120
        : t < 1750
          ? 1
          : 1 - p2In(prog(t, 1750, 400));
  const word = "SteadyBall".split("");
  const sloganU = p2Out(prog(t, 1950, 300));
  const ctaU = backOut(2)(prog(t, 2300, 350));
  const subU = p2Out(prog(t, 2600, 300));
  const font = body(lang);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <svg
        width={1160}
        height={2200}
        viewBox="0 0 1160 2200"
        style={{
          position: "absolute",
          left: -40,
          top: 0,
          transform: `translateY(${y}px)`,
        }}
      >
        <path d={SHEET_TOP(18)} fill={C.cyan} />
        <path d={SHEET_TOP(0)} fill={C.sky} />
      </svg>
      {t >= 420 && (
        <svg
          viewBox="0 0 100 100"
          width={320}
          height={320}
          style={{ position: "absolute", left: 290, top: 452 }}
        >
          <g transform="translate(50 50) translate(-50 -47.5)">
            <path
              d="M42 60 L80 22"
              fill="none"
              stroke={C.cyan}
              strokeWidth={2.4}
              strokeLinecap="round"
              strokeDasharray="3.5 3.5"
              opacity={trail * 0.9}
            />
            <path
              d="M8 60 H92"
              pathLength={100}
              stroke="#fff"
              strokeWidth={9}
              strokeLinecap="round"
              fill="none"
              strokeDasharray="100 200"
              strokeDashoffset={100 - 100 * line}
            />
            {t >= 580 && (
              <path
                d="M42 39 A21 21 0 1 1 42 81 A21 21 0 1 1 42 39 A21 21 0 0 1 49 40.2"
                pathLength={104}
                stroke="#fff"
                strokeWidth={9}
                fill="none"
                strokeDasharray="104 200"
                strokeDashoffset={104 - 104 * ring}
              />
            )}
            <circle cx={42} cy={60} r={6 * Math.max(0, spot)} fill="#fff" />
            {t >= 1180 && (
              <circle
                cx={42 + 38 * kick}
                cy={60 - 38 * kick}
                r={6 + 4 * kick}
                fill={C.cyan}
              />
            )}
          </g>
        </svg>
      )}
      <div
        style={{
          position: "absolute",
          left: 0,
          width: 900,
          top: 800,
          textAlign: "center",
          fontFamily: "'Exo 2', sans-serif",
          fontWeight: 900,
          fontSize: 112,
          lineHeight: 1,
          letterSpacing: "-0.01em",
          whiteSpace: "nowrap",
        }}
      >
        {word.map((ch, i) => {
          const u = expoOut(prog(t, 1450 + i * 45, 220));
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                color: i >= 6 ? C.cyan : C.ink,
                opacity: u,
                filter: `blur(${(1 - u) * 10}px)`,
                transform: `translateY(${(1 - u) * 24}px)`,
              }}
            >
              {ch}
            </span>
          );
        })}
      </div>
      <div
        style={{
          position: "absolute",
          left: 0,
          width: 900,
          top: 958,
          textAlign: "center",
          fontFamily: font,
          fontWeight: 700,
          fontSize: ka ? 42 : 46,
          lineHeight: ka ? 1.32 : 1.2,
          color: C.ink,
          opacity: sloganU,
          filter: `blur(${(1 - sloganU) * 6}px)`,
        }}
      >
        {slogan}
      </div>
      {cta && (
        <div
          style={{
            position: "absolute",
            left: 0,
            width: 900,
            top: 1052,
            textAlign: "center",
          }}
        >
          <span
            style={{
              display: "inline-block",
              padding: ka ? "15px 28px 17px" : "14px 30px 16px",
              borderRadius: 40,
              background: C.cyan,
              color: C.sky,
              fontFamily: font,
              fontWeight: 700,
              fontSize: ka ? 27 : 32,
              lineHeight: 1.15,
              whiteSpace: "nowrap",
              opacity: clamp01(ctaU),
              transform: `scale(${0.8 + 0.2 * ctaU})`,
            }}
          >
            {cta}
          </span>
        </div>
      )}
      {sub && (
        <div
          style={{
            position: "absolute",
            left: 0,
            width: 900,
            top: 1138,
            textAlign: "center",
            fontFamily: font,
            fontWeight: 700,
            fontSize: ka ? 26 : 28,
            color: C.muted,
            opacity: subU,
          }}
        >
          {sub}
        </div>
      )}
    </AbsoluteFill>
  );
}

/* ── the reel ── */

export const Reel: React.FC<ReelProps> = (props) => {
  const plan = planOf(props);
  const lang = props.lang;
  const t = (useCurrentFrame() / FPS) * 1000;
  const b = beatAt(plan, t) ?? plan.beats[0]!;
  const intro = t < plan.introMs;
  const outroStart = plan.total - plan.outroMs;
  const outro = t >= outroStart;
  const st = intro ? b.start : t;
  const pic = stageOf(plan, b, st);
  const chapters = chaptersOf(plan, lang);
  const asking = b.askAt !== null && t >= b.askAt;

  return (
    <AbsoluteFill style={{ background: C.sky }}>
      {t < outroStart + 600 && <StageView pic={pic} lang={lang} />}
      {!outro &&
        !asking &&
        chapters.map((c, i) => <Title key={i} c={c} t={t} lang={lang} />)}
      {!outro && !intro && <Caption b={b} t={t} lang={lang} />}
      {!outro && <Question b={b} t={t} lang={lang} />}
      {outro && <EndCard t={t - outroStart} lang={lang} />}
      {/* sound: the pitch's own cues, answers, voices */}
      {plan.beats.flatMap((rb) =>
        rb.played.clip.kind === "play"
          ? soundCues(rb.tl).map((c, i) => (
              <Sequence
                key={`${rb.index}-${i}`}
                from={Math.round(
                  ((rb.playStart + c.w * STORY_PACE) / 1000) * FPS,
                )}
                durationInFrames={FPS * 3}
              >
                <Audio
                  src={staticFile(`sfx/${c.name}.mp3`)}
                  volume={c.name === "whistle" ? 0.45 : 0.8}
                />
              </Sequence>
            ))
          : [],
      )}
      {plan.beats.map((rb) =>
        rb.revealAt !== null ? (
          <Sequence
            key={`ding-${rb.index}`}
            from={Math.round((rb.revealAt / 1000) * FPS)}
            durationInFrames={FPS * 2}
          >
            <Audio src={staticFile("sfx/ding.mp3")} volume={0.8} />
          </Sequence>
        ) : null,
      )}
      {plan.beats.map((rb) =>
        rb.voice ? (
          <Sequence
            key={`voice-${rb.index}`}
            from={Math.round((rb.start / 1000) * FPS)}
          >
            <Audio src={staticFile(rb.voice.src)} />
          </Sequence>
        ) : null,
      )}
      {plan.beats.map((rb) =>
        rb.askVoice && rb.askAt !== null ? (
          <Sequence
            key={`ask-${rb.index}`}
            from={Math.round((rb.askAt / 1000) * FPS)}
          >
            <Audio src={staticFile(rb.askVoice.src)} />
          </Sequence>
        ) : null,
      )}
    </AbsoluteFill>
  );
};

export { W, H };
