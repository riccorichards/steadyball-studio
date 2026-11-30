import { describe, expect, it } from "vitest";
import { INTRO_MS, OUTRO_MS, beatAt, frameOf, planReel } from "../src/plan.ts";
import lesson from "../../../vendor/steadyball/supabase/seed/content/cover-shadow-d1/cover-shadow-d1.json";

describe("a lesson story as a reel (E280)", () => {
  const plan = planReel(lesson, "ka");
  it("plays every beat in order, after the intro, then the outro", () => {
    expect(plan.beats.length).toBeGreaterThan(1);
    expect(plan.beats[0]!.start).toBe(INTRO_MS);
    plan.beats.slice(1).forEach((b, i) => expect(b.start).toBe(plan.beats[i]!.end));
    expect(plan.total).toBe(plan.beats.at(-1)!.end + OUTRO_MS);
  });
  it("arrows draw before the play, and each beat holds long enough to read", () => {
    for (const b of plan.beats) {
      expect(b.playStart).toBeGreaterThanOrEqual(b.start);
      expect(b.end).toBeGreaterThanOrEqual(b.playEnd);
      expect(b.end - b.start).toBeGreaterThanOrEqual(1700);
    }
    const withArrow = plan.beats.find((b) => b.overlays.some((o) => o.kind === "arrow"))!;
    expect(withArrow.playStart).toBeGreaterThan(withArrow.start);
  });
  it("a question shows its answers, then lights the right one", () => {
    const q = plan.beats.find((b) => b.played.beat.predict);
    if (!q) return;
    expect(q.askAt).not.toBeNull();
    expect(q.revealAt!).toBeGreaterThan(q.askAt!);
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
