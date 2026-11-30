import { LessonSchema, type Lesson, type Overlay, type Scene, type StoryBeat } from "@steadyball/content";
import { pick, type Lang } from "@steadyball/i18n";
import {
  WORD_DELAY_MS,
  WORD_MS,
  playStory,
  timelineOf,
  stillOf,
  type PlayedBeat,
  type Timeline,
} from "@steadyball/playback";
import { TICK_MS } from "@steadyball/sim";
import { drawLeadMs } from "@steadyball/visuals";

/**
 * A lesson story as a reel (E280): the same beats, timeline and drawings the app plays, laid out
 * on one clock. Where the app waits for a tap, the reel holds long enough to read the caption (or
 * hear the voice); a question shows its answers, then lights the right one.
 */
export const FPS = 30;
export const W = 1080;
export const H = 1920;
/** The pitch window inside the frame. */
export const PITCH = { x: 0, y: 250, w: 1080, h: 1250 } as const;

export const INTRO_MS = 1600;
export const OUTRO_MS = 2400;
const AFTER_PLAY_MS = 500;
const MIN_READ_MS = 1700;
const READ_TAIL_MS = 900;
const ASK_MS = 2000;
const REVEAL_MS = 1800;

export interface ReelBeat {
  index: number;
  played: PlayedBeat;
  tl: Timeline;
  /** Everything on the pitch for this beat: the step's overlays and the beat's own. */
  overlays: Overlay[];
  text: string;
  start: number;
  /** When the play starts (after the arrows draw) and ends, in reel ms. */
  playStart: number;
  playEnd: number;
  /** A question: when the answers show and when the right one lights. */
  askAt: number | null;
  revealAt: number | null;
  end: number;
  /** The voice file for this beat in public/, and how long it is. */
  voice: { src: string; ms: number } | null;
}

export interface ReelPlan {
  lang: Lang;
  title: string;
  scene: Scene;
  beats: ReelBeat[];
  total: number;
}

export interface Voices {
  /** Per beat index: the file (relative to public/) and its length. */
  [beat: number]: { src: string; ms: number } | undefined;
}

export function storyStep(lesson: Lesson) {
  const step = lesson.steps.find((s) => s.kind === "animation" && s.story && s.story.length > 0);
  if (step?.kind !== "animation" || !step.story) throw new Error(`${lesson.id}: no story to film`);
  return step as typeof step & { story: StoryBeat[] };
}

export function planReel(raw: unknown, lang: Lang, voices: Voices = {}): ReelPlan {
  const lesson = LessonSchema.parse(raw);
  const step = storyStep(lesson);
  const scene = step.scene;
  const order = scene.players.map((p) => p.id);
  const size = { w: PITCH.w, h: PITCH.h };
  const played = playStory(scene, step.story, "reel");
  const base = [...(scene.overlays ?? []), ...(step.overlays ?? [])];
  let t = INTRO_MS;
  const beats = played.map((pb, index): ReelBeat => {
    const clip = pb.clip;
    const tl =
      clip.kind === "play"
        ? timelineOf(clip.sim, scene.camera.focus, size, order, clip.rewindTo !== undefined)
        : stillOf(clip.state, scene.camera.focus, size, order);
    const overlays = [...base, ...(pb.beat.overlays ?? [])];
    const lead = drawLeadMs(overlays.filter((o) => o.kind === "arrow").length);
    const text = pick(pb.beat.say, lang);
    const words = text.split(" ").length;
    const voice = voices[index] ?? null;
    const start = t;
    const playStart = start + lead;
    const playEnd = playStart + (clip.kind === "play" ? tl.durationMs : 0);
    const read = Math.max(MIN_READ_MS, WORD_DELAY_MS + words * WORD_MS + READ_TAIL_MS, (voice?.ms ?? 0) + 300);
    let end = Math.max(playEnd + AFTER_PLAY_MS, start + read);
    let askAt: number | null = null;
    let revealAt: number | null = null;
    if (pb.beat.predict) {
      askAt = end;
      revealAt = askAt + ASK_MS;
      end = revealAt + REVEAL_MS;
    }
    t = end;
    return { index, played: pb, tl, overlays, text, start, playStart, playEnd, askAt, revealAt, end, voice };
  });
  return { lang, title: pick(lesson.title, lang), scene, beats, total: t + OUTRO_MS };
}

/** The beat on screen at reel ms `t` (the last one through the outro), or null in the intro. */
export function beatAt(plan: ReelPlan, t: number): ReelBeat | null {
  if (t < INTRO_MS) return null;
  for (const b of plan.beats) if (t < b.end) return b;
  return plan.beats[plan.beats.length - 1] ?? null;
}

/** The timeline frame to show for a beat at reel ms `t`, and the beat's own wall clock. */
export function frameOf(b: ReelBeat, t: number): { frame: number; wall: number } {
  const wall = Math.max(0, t - b.playStart);
  const k = Math.min(b.tl.wallToFrame.length - 1, Math.floor(wall / TICK_MS));
  return { frame: b.tl.wallToFrame[k] ?? 0, wall };
}

export const framesOf = (ms: number) => Math.ceil((ms / 1000) * FPS);
