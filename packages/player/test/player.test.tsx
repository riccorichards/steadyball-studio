// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { validateLesson, type Lesson } from "@pss/schema";
import { LessonPlayer, viewBoxFor, type AttemptEvent, type CompleteEvent } from "@pss/player";
import type { P } from "@pss/geometry";

// Tests run from the repo root (jsdom gives import.meta.url an http: URL).
const root = `${process.cwd()}/`;
const load = (name: string): Lesson => {
  const r = validateLesson(JSON.parse(readFileSync(`${root}fixtures/${name}.lesson.json`, "utf8")));
  if (!r.ok) throw new Error(name);
  return r.value;
};

const W = 360;
const H = 640;

beforeAll(() => {
  // jsdom has no layout: give the player a phone-sized box.
  const rect = { left: 0, top: 0, width: W, height: H, right: W, bottom: H, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
  Element.prototype.getBoundingClientRect = function () {
    return rect;
  };
  Element.prototype.setPointerCapture = () => undefined;
  // jsdom lacks PointerEvent; a MouseEvent with pointer fields is enough.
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
afterEach(cleanup);

/** Screen pixel for a pitch point, using the same camera maths as the player. */
const screen = (lesson: Lesson, p: P) => {
  const vb = viewBoxFor(lesson.scene.camera.focus, { w: W, h: H });
  return { clientX: ((p.x * 0.68 - vb.x) / vb.w) * W, clientY: (((100 - p.y) * 1.05 - vb.y) / vb.h) * H };
};

const mount = (lesson: Lesson) => {
  const attempts: AttemptEvent[] = [];
  const completes: CompleteEvent[] = [];
  const onNext = vi.fn();
  const utils = render(
    <div style={{ width: W, height: H }}>
      <LessonPlayer lesson={lesson} skipIntro muted onAttempt={(e) => attempts.push(e)} onComplete={(e) => completes.push(e)} onNext={onNext} />
    </div>,
  );
  const svg = utils.container.querySelector("svg")!;
  const check = () => utils.container.querySelector<HTMLButtonElement>('[data-pss="check"]')!;
  const phase = () => utils.container.querySelector("[data-pss=player]")!.getAttribute("data-phase");
  return { ...utils, svg, check, phase, attempts, completes, onNext };
};

const drag = (svg: Element, lesson: Lesson, from: P, to: P) => {
  fireEvent.pointerDown(svg, { ...screen(lesson, from), pointerId: 1, pointerType: "mouse" });
  fireEvent.pointerMove(svg, { ...screen(lesson, to), pointerId: 1, pointerType: "mouse" });
  fireEvent.pointerUp(svg, { ...screen(lesson, to), pointerId: 1, pointerType: "mouse" });
};

describe("player: drag", () => {
  it("Check stays disabled until the child moves someone", () => {
    const l = load("cut-back");
    const m = mount(l);
    expect(m.check().disabled).toBe(true);
    drag(m.svg, l, { x: 50.5, y: 95.3 }, { x: 50, y: 88.5 });
    expect(m.check().disabled).toBe(false);
  });

  it("a correct drop is judged correct, plays the ending and offers Next", async () => {
    const l = load("cut-back");
    const m = mount(l);
    drag(m.svg, l, { x: 50.5, y: 95.3 }, { x: 50, y: 88.5 });
    act(() => m.check().click());
    expect(m.attempts).toHaveLength(1);
    expect(m.attempts[0]).toMatchObject({ lessonId: "cut-back", attempt: 1, result: "correct" });
    expect(m.completes[0]).toMatchObject({ result: "correct", attempts: 1, xp: 25 });
    expect(m.phase()).toBe("outcome");
    await waitFor(() => expect(m.phase()).toBe("result"), { timeout: 6000 });
    act(() => (m.container.querySelector('[data-pss="next"]') as HTMLButtonElement).click());
    expect(m.onNext).toHaveBeenCalled();
  });

  it("a wrong drop shows the fail reason and Try again resets", async () => {
    const l = load("cut-back");
    const m = mount(l);
    drag(m.svg, l, { x: 50.5, y: 95.3 }, { x: 54, y: 94.5 }); // 2.6 m short of the zone: beyond grace
    act(() => m.check().click());
    expect(m.attempts[0]).toMatchObject({ result: "wrong", failKey: "zone" });
    await waitFor(() => expect(m.phase()).toBe("result"), { timeout: 6000 });
    expect(m.container.querySelector("[data-pss-text=fail]")!.textContent).toContain(l.text.fail.zone!.ka);
    act(() => (m.container.querySelector('[data-pss="retry"]') as HTMLButtonElement).click());
    expect(m.phase()).toBe("task");
    expect(m.check().disabled).toBe(true);
  });

  it("dropping outside the allowed area snaps back (no attempt)", () => {
    const l = load("cut-back");
    const m = mount(l);
    drag(m.svg, l, { x: 50.5, y: 95.3 }, { x: 50, y: 80 }); // outside the box
    expect(m.check().disabled).toBe(true);
    expect(m.attempts).toHaveLength(0);
  });

  it("a tap near (not on) the token still grabs it", () => {
    const l = load("cut-back");
    const m = mount(l);
    drag(m.svg, l, { x: 51.8, y: 95.3 }, { x: 50, y: 88.5 }); // ~0.9 m to the side
    expect(m.check().disabled).toBe(false);
  });
});

describe("player: other interactions", () => {
  it("pass sequence: tap #9 then #8", () => {
    const l = load("third-man");
    const m = mount(l);
    const tap = (p: P) => fireEvent.pointerDown(m.svg, { ...screen(l, p), pointerId: 2 });
    tap({ x: 60, y: 50 });
    tap({ x: 49, y: 58 });
    act(() => m.check().click());
    expect(m.attempts[0]).toMatchObject({ result: "correct", answer: { type: "pass_sequence", sequence: ["h4", "h9", "h8"] } });
  });

  it("pass sequence: Undo removes the last pass", () => {
    const l = load("third-man");
    const m = mount(l);
    fireEvent.pointerDown(m.svg, { ...screen(l, { x: 49, y: 58 }), pointerId: 2 });
    expect(m.check().disabled).toBe(false);
    const undo = [...m.container.querySelectorAll("button")].find((b) => b.textContent === "უკან")!;
    act(() => undo.click());
    expect(m.check().disabled).toBe(true);
  });

  it("path: drawing the bent run is correct, a straight sprint is offside", () => {
    const l = load("curved-run");
    const run = (pts: P[]) => {
      const m = mount(l);
      fireEvent.pointerDown(m.svg, { ...screen(l, pts[0]!), pointerId: 3 });
      for (const p of pts.slice(1)) fireEvent.pointerMove(m.svg, { ...screen(l, p), pointerId: 3 });
      fireEvent.pointerUp(m.svg, { ...screen(l, pts[pts.length - 1]!), pointerId: 3 });
      act(() => m.check().click());
      const a = m.attempts[0]!;
      cleanup();
      return a;
    };
    const bent: P[] = [];
    for (let x = 22; x <= 28; x += 1) bent.push({ x, y: 62 + ((x - 22) * 5) / 6 });
    for (let x = 29; x <= 36; x += 1) bent.push({ x, y: 67 });
    for (let y = 68; y <= 79; y += 1) bent.push({ x: 36 - ((y - 67) * 2) / 12, y });
    expect(run(bent).result).toBe("correct");
    const straight: P[] = [];
    for (let k = 0; k <= 10; k++) straight.push({ x: 22 + k, y: 62 + k * 1.7 });
    expect(run(straight)).toMatchObject({ result: "wrong", failKey: "offside" });
  });

  it("choose and tap_target", () => {
    const base = load("third-man");
    const choose: Lesson = {
      ...base,
      interaction: { type: "choose", who: [], options: [{ id: "a", at: { x: 40, y: 62 } }, { id: "b", at: { x: 58, y: 62 } }] },
      rules: [{ type: "picks", failKey: "order", params: { correct: "b" } }],
      solution: { pick: "b", tolerance: { radiusM: 1.5 } },
    };
    let m = mount(choose);
    fireEvent.pointerDown(m.svg, { ...screen(choose, { x: 58, y: 62 }), pointerId: 4 });
    act(() => m.check().click());
    expect(m.attempts[0]).toMatchObject({ result: "correct", answer: { type: "choose", pick: "b" } });
    cleanup();

    const tap: Lesson = { ...base, interaction: { type: "tap_target", who: [] }, rules: [{ type: "picks", failKey: "order", params: { correct: "h8" } }], solution: { pick: "h8", tolerance: { radiusM: 1.5 } } };
    m = mount(tap);
    fireEvent.pointerDown(m.svg, { ...screen(tap, { x: 49.5, y: 58.3 }), pointerId: 5 });
    act(() => m.check().click());
    expect(m.attempts[0]).toMatchObject({ result: "correct", answer: { type: "tap_target", pick: "h8" } });
  });
});

describe("player: language", () => {
  it("shows Georgian by default and English on request", () => {
    const l = load("half-turn");
    const ka = render(<LessonPlayer lesson={l} skipIntro muted />);
    expect(ka.container.textContent).toContain(l.text.banner.ka);
    cleanup();
    const en = render(<LessonPlayer lesson={l} skipIntro muted lang="en" />);
    expect(en.container.textContent).toContain(l.text.banner.en);
    expect(en.container.textContent).toContain("Check");
  });
});
