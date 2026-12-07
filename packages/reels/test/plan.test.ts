import { describe, expect, it } from "vitest";
import { VOICE_PAD_MS, reelPlan } from "@steadyball/playback";
import { LessonSchema } from "@steadyball/content";
import { beatAt, frameOf, planReel, storyStep } from "../src/plan.ts";
import lesson from "../../../vendor/steadyball/supabase/seed/content/cover-shadow-d1/cover-shadow-d1.json";

describe("a lesson story as a reel (E280, E286: the app's own plan)", () => {
  const plan = planReel(lesson, "ka");
  it("plays every beat in order, after the title card, then the call-to-action card", () => {
    expect(plan.beats.length).toBeGreaterThan(1);
    expect(plan.introMs).toBeGreaterThan(0);
    expect(plan.beats[0]!.start).toBe(plan.introMs);
    plan.beats
      .slice(1)
      .forEach((b, i) => expect(b.start).toBe(plan.beats[i]!.end));
    expect(plan.total).toBe(plan.beats.at(-1)!.end + plan.outroMs);
  });
  it("has the same length as the app's reelPlan, so the Studio and the app agree", () => {
    const parsed = LessonSchema.parse(lesson);
    const step = storyStep(parsed);
    const app = reelPlan(step.scene, step.story, {
      lang: "ka",
      title: parsed.title,
      stepOverlays: [...(step.scene.overlays ?? []), ...(step.overlays ?? [])],
    });
    expect(plan.total).toBe(app.durationMs);
  });
  it("arrows draw before the play, and the picture rests after it", () => {
    for (const b of plan.beats) {
      expect(b.playStart).toBeGreaterThanOrEqual(b.start);
      expect(b.end).toBeGreaterThanOrEqual(b.playEnd);
    }
    const withArrow = plan.beats.find((b) =>
      b.overlays.some((o) => o.kind === "arrow"),
    )!;
    expect(withArrow.playStart).toBeGreaterThan(withArrow.start);
  });
  it("a beat holds for its voice, plus the app's pad", () => {
    const voiced = planReel(lesson, "ka", {
      1: { src: "voice/x.wav", ms: 9000 },
    });
    const b = voiced.beats.find((x) => x.index === 1)!;
    expect(b.voice?.ms).toBe(9000);
    expect(b.end - b.start).toBeGreaterThanOrEqual(9000 + VOICE_PAD_MS);
    expect(voiced.total).toBeGreaterThan(plan.total);
  });
  it("a question shows its answers, counts down, then lights the right one", () => {
    const q = plan.beats.find((b) => b.played.beat.predict);
    if (!q) return;
    expect(q.askAt).not.toBeNull();
    expect(q.countdownAt!).toBeGreaterThanOrEqual(q.askAt!);
    expect(q.revealAt!).toBeGreaterThan(q.countdownAt!);
  });
  it("finds the beat and the frame for any moment; Georgian text", () => {
    expect(beatAt(plan, 0)).toBeNull();
    const b = plan.beats[0]!;
    expect(beatAt(plan, b.start + 1)).toBe(b);
    expect(frameOf(b, b.playStart - 100).frame).toBe(0);
    expect(/[Ⴀ-ჿ]/.test(plan.title)).toBe(true);
  });
  it("English works too", () => {
    expect(planReel(lesson, "en").title).toMatch(/[A-Za-z]/);
  });
});
