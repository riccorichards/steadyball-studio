// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { validateLesson, type Lesson } from "@pss/schema";
import { LessonPlayer, viewBoxFor, type AttemptEvent, type CompleteEvent } from "@pss/player";
import { cameraAt, hintState, spotlightAt, xpAfterHints } from "../src/cinema";
import { freezeState, simulate, initialState, stageLesson } from "@pss/sim";
import type { P, Rect } from "@pss/geometry";

const root = `${process.cwd()}/`;
const story = (): Lesson => {
  const r = validateLesson(JSON.parse(readFileSync(`${root}fixtures/story-run-behind.lesson.json`, "utf8")));
  if (!r.ok) throw new Error("story");
  return r.value;
};
const W = 360;
const H = 640;

beforeAll(() => {
  const rect = { left: 0, top: 0, width: W, height: H, right: W, bottom: H, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
  Element.prototype.getBoundingClientRect = function () {
    return rect;
  };
  Element.prototype.setPointerCapture = () => undefined;
  if (!("PointerEvent" in window)) {
    class PE extends MouseEvent {
      pointerId: number;
      pointerType: string;
      constructor(type: string, init: PointerEventInit = {}) {
        super(type, init);
        this.pointerId = init.pointerId ?? 1;
        this.pointerType = init.pointerType ?? "mouse";
      }
    }
    (window as unknown as { PointerEvent: typeof PE }).PointerEvent = PE;
  }
});
beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const screen = (focus: Rect, p: P) => {
  const vb = viewBoxFor(focus, { w: W, h: H });
  return { clientX: ((p.x * 0.68 - vb.x) / vb.w) * W, clientY: (((100 - p.y) * 1.05 - vb.y) / vb.h) * H };
};
/** Let the animation run for a while, letting React render between frames. */
const run = (ms: number) => {
  for (let t = 0; t < ms; t += 50) act(() => void vi.advanceTimersByTime(50));
};

/** Run until a condition holds (checked every 50 ms), at most `maxMs`. */
const until = (cond: () => boolean, maxMs = 15000) => {
  for (let t = 0; t < maxMs && !cond(); t += 50) act(() => void vi.advanceTimersByTime(50));
};

describe("director helpers", () => {
  it("spotlight fades in and stays until switched off", () => {
    const l = story();
    const s = simulate(l, l.intro, { start: initialState(l), behaviours: "intro", frames: false });
    const cue = s.cues.find((c) => c.step.kind === "spotlight")!;
    expect(spotlightAt(s.cues, cue.t - 1)).toBeNull();
    expect(spotlightAt(s.cues, cue.t + 100)!.alpha).toBeLessThan(0.5);
    expect(spotlightAt(s.cues, s.durationMs)!.alpha).toBeCloseTo(0.5);
  });
  it("camera eases between shots and ends on the stage focus", () => {
    const l = story();
    const size = { w: W, h: H };
    const s = simulate(l, l.intro, { start: initialState(l), behaviours: "intro" });
    const ctx = { size, focus: l.scene.camera.focus, posAt: () => ({}) };
    const base = viewBoxFor(l.scene.camera.focus, size);
    const wide = viewBoxFor({ x0: 10, x1: 90, y0: 20, y1: 100 }, size);
    expect(cameraAt(s.cues, 10, base, ctx).w).toBeCloseTo(wide.w);
    expect(cameraAt(s.cues, s.durationMs, base, ctx).w).toBeCloseTo(base.w);
  });
  it("hint ladder accumulates and XP drops 25 % per level (floor 25 %)", () => {
    const l = story();
    expect(hintState(l.hints, 0).level).toBe(0);
    expect(hintState(l.hints, 2)).toMatchObject({ level: 1, showZones: false });
    expect(hintState(l.hints, 4)).toMatchObject({ level: 2, showZones: true, pulse: ["h8", "a6"] });
    expect(hintState(l.hints, 9)).toMatchObject({ level: 3, ghost: true });
    expect([0, 1, 2, 3, 4, 9].map((n) => xpAfterHints(100, n))).toEqual([100, 75, 50, 25, 25, 25]);
  });
});

describe("player: story lesson", () => {
  it("plays the intro (a pass at 0 ms included), zooms in and keeps the spotlight for the task", () => {
    const l = story();
    const u = render(
      <div style={{ width: W, height: H }}>
        <LessonPlayer lesson={l} muted />
      </div>,
    );
    const phase = () => u.container.querySelector("[data-pss=player]")!.getAttribute("data-phase");
    const vb = () => u.container.querySelector(".pss-svg")!.getAttribute("viewBox")!.split(" ").map(Number);
    run(200);
    expect(phase()).toBe("intro");
    const wide = vb()[2]!;
    let pulsed = false;
    until(() => {
      if (u.container.querySelector("[data-pss-pulse=h8]")) pulsed = true;
      return phase() === "task";
    });
    expect(pulsed).toBe(true);
    run(600);
    expect(vb()[2]!).toBeLessThan(wide); // zoomed in from the wide opening shot
    expect(u.container.querySelector("[data-pss-spotlight]")).not.toBeNull();
  });

  it("hints after mistakes, then stage 2, the finale and the victory", () => {
    const l = story();
    const attempts: AttemptEvent[] = [];
    const completes: CompleteEvent[] = [];
    const u = render(
      <div style={{ width: W, height: H }}>
        <LessonPlayer lesson={l} lang="en" skipIntro muted onAttempt={(e) => attempts.push(e)} onComplete={(e) => completes.push(e)} onNext={() => undefined} />
      </div>,
    );
    const q = (sel: string) => u.container.querySelector(sel);
    const phase = () => q("[data-pss=player]")!.getAttribute("data-phase");
    const svg = () => q("svg")!;
    const check = () => q('[data-pss="check"]') as HTMLButtonElement;
    const focus1 = l.scene.camera.focus;
    const dragTo = (to: P) => {
      fireEvent.pointerDown(svg(), { ...screen(focus1, { x: 56, y: 60 }), pointerId: 1, pointerType: "mouse" });
      fireEvent.pointerMove(svg(), { ...screen(focus1, to), pointerId: 1, pointerType: "mouse" });
      fireEvent.pointerUp(svg(), { ...screen(focus1, to), pointerId: 1, pointerType: "mouse" });
    };
    const wrongTry = () => {
      dragTo({ x: 58, y: 62 });
      act(() => check().click());
      run(2500);
      expect(phase()).toBe("result");
      act(() => (q('[data-pss="retry"]') as HTMLButtonElement).click());
    };

    expect(q("[data-pss-text=hint-chip]")).toBeNull();
    wrongTry();
    expect(q("[data-pss-text=hint-chip]")!.textContent).toContain("Get out of #6's shadow");
    // The intro's spotlight carries into the task (even when the intro is skipped).
    expect(q("[data-pss-spotlight] rect[opacity]")!.getAttribute("opacity")).toBe("0.5");
    wrongTry();
    wrongTry();
    // Level 2: zones, pulses and a spotlight.
    expect(q("[data-pss-text=hint-chip]")!.getAttribute("data-level")).toBe("2");
    expect(q("[data-pss-spotlight] rect[opacity]")!.getAttribute("opacity")).toBe("0.5");
    expect(u.container.querySelectorAll("[data-pss-pulse]")).toHaveLength(2);
    expect(q("[data-pss-reveal]")).not.toBeNull();
    expect(q("[data-pss-ghost]")).toBeNull();

    dragTo({ x: 70, y: 50 });
    act(() => check().click());
    expect(attempts.at(-1)).toMatchObject({ lessonId: "story-run-behind", stage: 1, result: "correct", hintLevel: 2 });
    expect(completes).toHaveLength(0);
    run(1200);
    expect(q("[data-pss-text=stage-done]")).not.toBeNull();

    // Stage 2 plays its own intro: the caption shows, then the task.
    let sawCaption = false;
    until(() => {
      if (q("[data-pss-text=caption]")?.textContent?.includes("#9 is in behind!")) sawCaption = true;
      return phase() === "task";
    });
    expect(q(".pss-stages i:nth-child(2).pss-now")).not.toBeNull();
    expect(sawCaption).toBe(true);
    expect(q("[data-pss-text=hint-chip]")).toBeNull(); // hints count per stage
    run(600); // zoom-in at the freeze

    const s2 = stageLesson(l, 1);
    const h9 = freezeState(s2).players.h9!.at;
    fireEvent.pointerDown(svg(), { ...screen(s2.scene.camera.focus, h9), pointerId: 2 });
    act(() => check().click());
    expect(attempts.at(-1)).toMatchObject({ stage: 2, stageId: "find-the-runner", result: "correct" });
    expect(completes[0]).toMatchObject({ lessonId: "story-run-behind", attempts: 5, hintLevels: 2, xp: 25 });

    until(() => phase() === "finale");
    expect(phase()).toBe("finale");
    until(() => phase() === "result");
    expect(phase()).toBe("result");
    expect(q("[data-pss-text=victory]")!.textContent).toContain("+25");
  });
});
