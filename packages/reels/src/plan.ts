import {
  LessonSchema,
  plainCaption,
  type Lesson,
  type Overlay,
  type Scene,
  type StoryBeat,
} from "@steadyball/content";
import { pick, type Lang } from "@steadyball/i18n";
import {
  reelPlan,
  storyFrame,
  timelineOf,
  stillOf,
  type PlayedBeat,
  type Timeline,
} from "@steadyball/playback";

/**
 * A lesson story as a reel (E280, E286): the timing is the app's own `reelPlan` from
 * @steadyball/playback (title card, beats that hold for their voice + 0.4 s or their reading time,
 * the question with its 5…1 countdown, the call-to-action card), so the Studio and the app can't
 * disagree on when anything happens. This file only lays that plan out for painting: each beat's
 * timeline at the reel's pitch size, its overlays and its voice file.
 */
export const FPS = 30;
export const W = 1080;
export const H = 1920;
/** The pitch window inside the frame. */
export const PITCH = { x: 0, y: 250, w: 1080, h: 1250 } as const;

export interface ReelBeat {
  index: number;
  played: PlayedBeat;
  tl: Timeline;
  /** Everything on the pitch for this beat: the scene's and step's overlays and the beat's own. */
  overlays: Overlay[];
  text: string;
  start: number;
  /** When the play starts (after the arrows draw) and ends, in reel ms. */
  playStart: number;
  playEnd: number;
  /** A question: when the answers show, when the 5…1 countdown starts, when the right one lights. */
  askAt: number | null;
  countdownAt: number | null;
  revealAt: number | null;
  end: number;
  /** The voice file for this beat in public/, and how long it is. */
  voice: { src: string; ms: number; keyMs?: number } | null;
  /** The question's voice (E315), from `askAt`. */
  askVoice: { src: string } | null;
}

export interface ReelPlan {
  lang: Lang;
  title: string;
  scene: Scene;
  beats: ReelBeat[];
  /** The title card at the start and the call-to-action card at the end, ms. */
  introMs: number;
  outroMs: number;
  total: number;
}

export interface Voices {
  /** Per beat index: the file (relative to public/), its length, and when the key word is said. */
  [beat: number]: { src: string; ms: number; keyMs?: number } | undefined;
}

/** Per beat index: the question's own voice (E315), played when the question appears. */
export interface AskVoices {
  [beat: number]: { src: string } | undefined;
}

export function storyStep(lesson: Lesson) {
  const step = lesson.steps.find(
    (s) => s.kind === "animation" && s.story && s.story.length > 0,
  );
  if (step?.kind !== "animation" || !step.story)
    throw new Error(`${lesson.id}: no story to film`);
  return step as typeof step & { story: StoryBeat[] };
}

export function planReel(
  raw: unknown,
  lang: Lang,
  voices: Voices = {},
  asks: AskVoices = {},
): ReelPlan {
  const lesson = LessonSchema.parse(raw);
  const step = storyStep(lesson);
  const scene = step.scene;
  const order = scene.players.map((p) => p.id);
  const size = { w: PITCH.w, h: PITCH.h };
  const base = [...(scene.overlays ?? []), ...(step.overlays ?? [])];
  const app = reelPlan(scene, step.story, {
    // The app's own reel plan lists three languages, but it reads the texts by key, so Turkish works.
    lang: lang as Exclude<Lang, "tr">,
    title: lesson.title,
    stepOverlays: base,
    voiceMs: (i) => voices[i]?.ms,
  });
  const title = app.segments.find((s) => s.kind === "title");
  const cta = app.segments.find((s) => s.kind === "cta");
  const beats: ReelBeat[] = [];
  app.segments.forEach((seg, k) => {
    if (seg.kind !== "beat") return;
    const pb = app.beats[seg.beat]!;
    const clip = pb.clip;
    const tl =
      clip.kind === "play"
        ? timelineOf(
            clip.sim,
            scene.camera.focus,
            size,
            order,
            clip.rewindTo !== undefined,
          )
        : stillOf(clip.state, scene.camera.focus, size, order);
    const playStart = seg.from + seg.leadMs;
    const next = app.segments[k + 1];
    const q = next?.kind === "question" && next.beat === seg.beat ? next : null;
    beats.push({
      index: seg.beat,
      played: pb,
      tl,
      overlays: [...base, ...(pb.beat.overlays ?? [])],
      text: plainCaption(pick(pb.beat.say, lang)),
      start: seg.from,
      playStart,
      playEnd: playStart + seg.playMs,
      askAt: q ? q.from : null,
      countdownAt: q ? q.from + q.countdownAt : null,
      revealAt: q ? q.from + q.revealAt : null,
      end: q ? q.from + q.ms : seg.from + seg.ms,
      voice: voices[seg.beat] ?? null,
      askVoice: q ? (asks[seg.beat] ?? null) : null,
    });
  });
  return {
    lang,
    title: pick(lesson.title, lang),
    scene,
    beats,
    introMs: title?.ms ?? 0,
    outroMs: cta?.ms ?? 0,
    total: app.durationMs,
  };
}

/** The beat on screen at reel ms `t` (the last one through the outro), or null in the intro. */
export function beatAt(plan: ReelPlan, t: number): ReelBeat | null {
  if (t < plan.introMs) return null;
  for (const b of plan.beats) if (t < b.end) return b;
  return plan.beats[plan.beats.length - 1] ?? null;
}

/** The timeline frame to show for a beat at reel ms `t` (the kids' pace, E312), and the beat's own wall clock. */
export function frameOf(
  b: ReelBeat,
  t: number,
): { frame: number; wall: number } {
  const wall = Math.max(0, t - b.playStart);
  return { frame: storyFrame(b.tl, wall), wall };
}

export const framesOf = (ms: number) => Math.ceil((ms / 1000) * FPS);
