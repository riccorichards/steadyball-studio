import { loadFont } from "@remotion/fonts";
import React from "react";
import { AbsoluteFill, Audio, Sequence, staticFile, useCurrentFrame } from "remotion";
import { STRINGS, pick, type Lang } from "@steadyball/i18n";
import { chatterAt, soundCues, tagOf, wordsShown, type BeatTag } from "@steadyball/playback";
import { TICK_MS } from "@steadyball/sim";
import { INK } from "@steadyball/visuals";
import { FPS, H, INTRO_MS, PITCH, W, beatAt, planReel, type ReelPlan, type Voices } from "./plan.ts";
import { PLAYERS, PitchPicture } from "./paint.tsx";

for (const [family, file, weight] of [
  ["Exo 2", "exo-2-latin-600-normal.woff2", "600"],
  ["Exo 2", "exo-2-latin-800-normal.woff2", "800"],
  ["Noto Sans Georgian", "noto-sans-georgian-georgian-600-normal.woff2", "600"],
  ["Noto Sans Georgian", "noto-sans-georgian-georgian-800-normal.woff2", "800"],
  ["Georgian Condensed", "NotoSansGeorgianSemiCondensed-ExtraBold.ttf", "800"],
  ["Georgian Condensed", "NotoSansGeorgianSemiCondensed-Black.ttf", "900"],
] as const)
  void loadFont({ family, url: staticFile(`fonts/${file}`), weight });
void loadFont({ family: "Exo 2", url: staticFile("fonts/exo-2-latin-900-italic.woff2"), weight: "900", style: "italic" });

/** The props a reel is rendered from: the lesson file as it is, the language, its voices. */
export type ReelProps = { lesson: unknown; lang: Lang; voices?: Voices };

const FONT = "'Exo 2', 'Noto Sans Georgian', sans-serif";
const HEAD = "'Exo 2', 'Georgian Condensed', sans-serif";
const TAG_KEY: Record<BeatTag, string> = {
  situation: "story.situation",
  wrong: "story.wrongWay",
  call: "story.yourCall",
  right: "story.rightWay",
};
const TAG_BG: Record<BeatTag, string> = { situation: INK.card, wrong: INK.red, call: INK.gold, right: INK.cyan };
const TAG_INK: Record<BeatTag, string> = { situation: INK.white, wrong: INK.white, call: INK.bg, right: INK.bg };
const BANNER = {
  attack: { bg: INK.cyan, ink: INK.bg, key: "story.phase.attack" },
  defend: { bg: INK.red, ink: INK.white, key: "story.phase.defend" },
  transition: { bg: INK.gold, ink: INK.bg, key: "story.phase.transition" },
} as const;
const TAGLINE: Record<Lang, string> = {
  ka: "გაავარჯიშე შენი ფეხბურთის ტვინი.",
  en: "Train your football brain.",
  ru: "Тренируй свой футбольный мозг.",
};
const s = (lang: Lang, key: string) => (STRINGS[lang] as Record<string, string>)[key] ?? key;
const caps = (lang: Lang, t: string) => (lang === "ka" ? t : t.toUpperCase());

const plans = new Map<string, ReelPlan>();
export function planOf(p: ReelProps): ReelPlan {
  const key = `${p.lang}:${JSON.stringify(p.voices ?? {})}:${String((p.lesson as { id?: string }).id)}`;
  let plan = plans.get(key);
  if (!plan) {
    plan = planReel(p.lesson, p.lang, p.voices);
    PLAYERS.clear();
    for (const pl of plan.scene.players) PLAYERS.set(pl.id, pl);
    plans.set(key, plan);
  }
  return plan;
}

/** Mentor portrait from the app (E272), mouth 0–1. */
function Mentor({ size, mouth }: { size: number; mouth: number }) {
  const m = 1.6 + Math.max(0, Math.min(1, mouth)) * 6.4;
  return (
    <svg width={size} height={size} viewBox="0 0 100 100">
      <circle cx={50} cy={50} r={48} fill={INK.cyan} />
      <circle cx={50} cy={50} r={44} fill="#5B3FD9" />
      <path d="M22 100 Q 24 74 50 72 Q 76 74 78 100 Z" fill="#2F6BFF" />
      <path d="M42 72 L 50 84 L 58 72 Z" fill="#fff" />
      <circle cx={50} cy={48} r={19} fill="#E8B98F" />
      <path d="M30 44 Q 30 22 50 22 Q 70 22 70 44 L 70 40 Q 60 36 50 36 Q 40 36 30 40 Z" fill={INK.bg} />
      <path d="M28 40 Q 50 30 76 38 L 80 42 Q 52 36 28 44 Z" fill={INK.cyan} />
      <circle cx={43} cy={49} r={2.2} fill={INK.bg} />
      <circle cx={57} cy={49} r={2.2} fill={INK.bg} />
      <ellipse cx={50} cy={58} rx={5} ry={m / 2} fill="#7A2E3B" />
      <path d="M38 72 Q 44 82 47 86" stroke={INK.gold} strokeWidth={1.6} fill="none" />
      <circle cx={47.5} cy={87} r={2.6} fill={INK.gold} />
    </svg>
  );
}

export const Reel: React.FC<ReelProps> = (props) => {
  const plan = planOf(props);
  const lang = props.lang;
  const t = (useCurrentFrame() / FPS) * 1000;
  const b = beatAt(plan, t) ?? plan.beats[0]!;
  const intro = t < INTRO_MS;
  const outroStart = plan.total - 2400;
  const outro = t >= outroStart;
  const beatT = t - b.start;
  const tag = tagOf(b.played.beat);
  const words = b.text.split(" ");
  const shown = intro ? 0 : wordsShown(beatT, words.length);
  const wordsDone = beatT > 150 + words.length * 170;
  const mouth = intro || outro ? 0 : b.voice ? (t - b.start < b.voice.ms ? chatterAt(beatT) : 0) : wordsDone ? 0 : chatterAt(beatT);
  const wall = Math.max(0, t - b.playStart);
  const k = Math.min(b.tl.wallToFrame.length - 1, Math.floor(wall / TICK_MS));
  const dir = b.tl.directorStates[b.tl.director[b.tl.wallToFrame[k] ?? 0] ?? 0];
  const banner = dir?.banner ?? null;
  const fadeOut = outro ? Math.min(1, (t - outroStart) / 400) : 0;

  return (
    <AbsoluteFill style={{ background: INK.bg, fontFamily: FONT }}>
      {/* header: lesson title */}
      <div style={{ position: "absolute", left: 60, right: 60, top: 60 }}>
        <div style={{ color: INK.muted, fontWeight: 800, fontSize: 28, letterSpacing: 4 }}>STEADYBALL</div>
        <div style={{ color: "#fff", fontFamily: HEAD, fontWeight: 900, fontSize: 56, lineHeight: 1.1, marginTop: 10 }}>{plan.title}</div>
      </div>
      {/* the pitch */}
      <div style={{ position: "absolute", left: PITCH.x, top: PITCH.y, width: PITCH.w, height: PITCH.h, overflow: "hidden" }}>
        <PitchPicture b={b} t={intro ? b.start : t} lang={lang} you={s(lang, "story.you")} />
        {!intro && !outro && (
          <div style={{ position: "absolute", top: 28, left: 0, right: 0, display: "flex", justifyContent: "center" }}>
            <div style={{ background: TAG_BG[tag], color: TAG_INK[tag], fontFamily: HEAD, fontWeight: 900, fontSize: 40, padding: "10px 34px", borderRadius: 8, transform: "skewX(-12deg)" }}>
              {caps(lang, s(lang, TAG_KEY[tag]))}
            </div>
          </div>
        )}
        {banner && !intro && !outro && (
          <div style={{ position: "absolute", top: 110, left: 40, right: 40, background: BANNER[banner].bg, color: BANNER[banner].ink, fontFamily: HEAD, fontWeight: 900, fontStyle: "italic", fontSize: 50, textAlign: "center", padding: "14px 0", borderRadius: 10, transform: "skewX(-12deg)" }}>
            {s(lang, BANNER[banner].key)}
          </div>
        )}
      </div>
      {/* mentor and caption */}
      {!outro && (
        <div style={{ position: "absolute", left: 40, right: 40, top: PITCH.y + PITCH.h + 30, background: INK.card, border: `3px solid ${INK.edge}`, borderRadius: 28, padding: "26px 30px", display: "flex", gap: 26, alignItems: "center", minHeight: 170 }}>
          <Mentor size={130} mouth={mouth} />
          <div style={{ flex: 1, color: "#fff", fontWeight: 800, fontSize: 40, lineHeight: 1.25 }}>
            {words.map((w, i) => (
              <span key={i} style={{ opacity: i < shown ? 1 : 0.15 }}>
                {w}{" "}
              </span>
            ))}
          </div>
        </div>
      )}
      {/* a question: the answers, then the right one lights */}
      {b.played.beat.predict && b.askAt !== null && t >= b.askAt && !outro && (
        <div style={{ position: "absolute", left: 40, right: 40, top: PITCH.y + 220, display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ color: INK.gold, fontFamily: HEAD, fontWeight: 900, fontSize: 48, textAlign: "center", textShadow: "0 3px 0 #1B1446" }}>
            {pick(b.played.beat.predict.question, lang)}
          </div>
          {b.played.beat.predict.options.map((o, i) => {
            const lit = b.revealAt !== null && t >= b.revealAt && o.right;
            return (
              <div key={i} style={{ background: lit ? INK.cyan : INK.card, color: lit ? INK.bg : "#fff", border: `4px solid ${lit ? INK.cyan : INK.edge}`, borderRadius: 18, padding: "22px 28px", fontWeight: 800, fontSize: 38 }}>
                {"ABC"[i]}. {pick(o.text, lang)}
              </div>
            );
          })}
        </div>
      )}
      {/* intro and outro */}
      {intro && (
        <div style={{ position: "absolute", left: 0, right: 0, top: PITCH.y + PITCH.h / 2 - 90, display: "flex", justifyContent: "center", opacity: Math.min(1, t / 300) }}>
          <div style={{ background: INK.gold, color: INK.bg, fontFamily: HEAD, fontWeight: 900, fontStyle: "italic", fontSize: 64, padding: "18px 44px", borderRadius: 14, transform: "skewX(-12deg)" }}>{plan.title}</div>
        </div>
      )}
      {outro && (
        <AbsoluteFill style={{ background: INK.bg, opacity: fadeOut, justifyContent: "center", alignItems: "center", gap: 30 }}>
          <div style={{ color: INK.cyan, fontWeight: 900, fontStyle: "italic", fontSize: 120 }}>STEADYBALL</div>
          <div style={{ color: "#fff", fontFamily: HEAD, fontWeight: 800, fontSize: 50, textAlign: "center", padding: "0 80px" }}>{TAGLINE[lang]}</div>
        </AbsoluteFill>
      )}
      {/* sound: the pitch's own cues, answers, voices */}
      {plan.beats.flatMap((rb) =>
        rb.played.clip.kind === "play"
          ? soundCues(rb.tl).map((c, i) => (
              <Sequence key={`${rb.index}-${i}`} from={Math.round(((rb.playStart + c.w) / 1000) * FPS)} durationInFrames={FPS * 3}>
                <Audio src={staticFile(`sfx/${c.name}.mp3`)} volume={c.name === "whistle" ? 0.45 : 0.8} />
              </Sequence>
            ))
          : [],
      )}
      {plan.beats.map((rb) =>
        rb.revealAt !== null ? (
          <Sequence key={`ding-${rb.index}`} from={Math.round((rb.revealAt / 1000) * FPS)} durationInFrames={FPS * 2}>
            <Audio src={staticFile("sfx/ding.mp3")} volume={0.8} />
          </Sequence>
        ) : null,
      )}
      {plan.beats.map((rb) =>
        rb.voice ? (
          <Sequence key={`voice-${rb.index}`} from={Math.round((rb.start / 1000) * FPS)}>
            <Audio src={staticFile(rb.voice.src)} />
          </Sequence>
        ) : null,
      )}
    </AbsoluteFill>
  );
};

export { W, H };
