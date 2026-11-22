// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { validateLesson, type Lesson } from "@pss/schema";
import { LessonPlayer, viewBoxFor, type AttemptEvent } from "@pss/player";
import { freezeState } from "@pss/sim";
import type { P, Rect } from "@pss/geometry";

const root = `${process.cwd()}/`;
const load = (n: string): Lesson => {
  const r = validateLesson(JSON.parse(readFileSync(`${root}fixtures/${n}.lesson.json`, "utf8")));
  if (!r.ok) throw new Error(n);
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


const mount = (l: Lesson) => {
  const attempts: AttemptEvent[] = [];
  const u = render(
    <div style={{ width: W, height: H }}>
      <LessonPlayer lesson={l} lang="en" skipIntro muted onAttempt={(e) => attempts.push(e)} />
    </div>,
  );
  const q = (sel: string) => u.container.querySelector(sel);
  const svg = () => q("svg")!;
  const at = (p: P) => screen(l.scene.camera.focus, p);
  const drag = (from: P, to: P) => {
    fireEvent.pointerDown(svg(), { ...at(from), pointerId: 1, pointerType: "mouse" });
    fireEvent.pointerMove(svg(), { ...at(to), pointerId: 1, pointerType: "mouse" });
    fireEvent.pointerUp(svg(), { ...at(to), pointerId: 1, pointerType: "mouse" });
  };
  const check = () => q('[data-pss="check"]') as HTMLButtonElement;
  const phase = () => q("[data-pss=player]")!.getAttribute("data-phase");
  return { u, q, drag, check, phase, attempts };
};

describe("player: pass into space", () => {
  it("aim the pass, check: #9 collects it in behind", () => {
    const l = load("through-ball");
    const m = mount(l);
    expect(m.check().disabled).toBe(true);
    const holder = freezeState(l).players.h8!.at;
    m.drag(holder, { x: 47, y: 86 });
    expect(m.q("[data-pss-aim]")).not.toBeNull();
    act(() => m.check().click());
    expect(m.attempts[0]).toMatchObject({ result: "correct", answer: { type: "pass_space" } });
    until(() => m.phase() === "result");
    expect(m.q("[data-pss-text=victory]")).not.toBeNull();
  });
  it("a pass to his feet fails with the reason", () => {
    const l = load("through-ball");
    const m = mount(l);
    const h9 = freezeState(l).players.h9!.at;
    m.drag(freezeState(l).players.h8!.at, h9);
    act(() => m.check().click());
    expect(m.attempts[0]!.result).toBe("wrong");
    until(() => m.phase() === "result");
    expect(m.q("[data-pss-text=fail]")).not.toBeNull();
  });
});

describe("player: puzzle (assist none, move limit, reaction)", () => {
  it("no guidance: the child's player is not yellow and nothing glows", () => {
    const m = mount(load("pull-the-cb"));
    expect(m.u.container.querySelector('[data-pss-token=h8] circle[fill="#facc15"]')).toBeNull();
    expect(m.u.container.querySelector(".pss-halo")).toBeNull();
    expect(m.q(".pss-hint")).toBeNull();
  });
  it("at most two players can be moved; moving one back frees a move", () => {
    const l = load("pull-the-cb");
    const m = mount(l);
    m.drag({ x: 50, y: 78 }, { x: 40, y: 68 });
    m.drag({ x: 66, y: 70 }, { x: 50, y: 80 });
    expect(m.q(".pss-moves")!.textContent).toContain("2/2");
    m.drag({ x: 78, y: 72 }, { x: 70, y: 80 }); // a third player: refused
    expect(m.q(".pss-moves")!.textContent).toContain("2/2");
    expect(m.q(".pss-moves")!.hasAttribute("data-flash")).toBe(true);
    act(() => m.check().click());
    expect(m.attempts[0]).toMatchObject({ result: "correct" });
    expect(Object.keys((m.attempts[0]!.answer as { moves: object }).moves).sort()).toEqual(["h10", "h9"]);
  });
  it("only #10 moves: marked; the ending starts with the defenders reacting", () => {
    const l = load("pull-the-cb");
    const m = mount(l);
    m.drag({ x: 66, y: 70 }, { x: 50, y: 80 });
    act(() => m.check().click());
    expect(m.attempts[0]).toMatchObject({ result: "wrong", failKey: "marked" });
  });
});

describe("player: dribble", () => {
  it("draw the carry, tap #9 for the pass, check: correct, then the goal", () => {
    const l = load("two-v-one");
    const m = mount(l);
    expect(m.check().disabled).toBe(true);
    const h10 = freezeState(l).players.h10!.at;
    m.drag(h10, { x: 56, y: 74 });
    expect(m.q("[data-pss-carry]")).not.toBeNull();
    expect(m.check().disabled).toBe(true); // the pass is still missing
    const h9 = freezeState(l).players.h9!.at;
    act(() => void fireEvent.pointerDown(m.q("svg")!, { ...screen(l.scene.camera.focus, h9), pointerId: 2, pointerType: "mouse" }));
    expect(m.q("[data-pss-aim]")).not.toBeNull();
    act(() => m.check().click());
    expect(m.attempts[0]).toMatchObject({ result: "correct", answer: { type: "dribble", release: "h9" } });
    until(() => m.phase() === "result");
    expect(m.q("[data-pss-text=victory]")).not.toBeNull();
  });
  it("pressing on the carrier again redraws the carry and clears the pass", () => {
    const l = load("two-v-one");
    const m = mount(l);
    const h10 = freezeState(l).players.h10!.at;
    m.drag(h10, { x: 56, y: 74 });
    act(() => void fireEvent.pointerDown(m.q("svg")!, { ...screen(l.scene.camera.focus, freezeState(l).players.h9!.at), pointerId: 2, pointerType: "mouse" }));
    m.drag(h10, { x: 51, y: 77 });
    expect(m.q("[data-pss-aim]")).toBeNull();
    act(() => void fireEvent.pointerDown(m.q("svg")!, { ...screen(l.scene.camera.focus, freezeState(l).players.h9!.at), pointerId: 3, pointerType: "mouse" }));
    act(() => m.check().click());
    expect(m.attempts[0]).toMatchObject({ result: "wrong", failKey: "tackled" });
  });
  it("keep-the-ball dribble: the carry alone is the answer", () => {
    const l = load("escape-the-press");
    const m = mount(l);
    m.drag(freezeState(l).players.h6!.at, { x: 30, y: 42 });
    act(() => m.check().click());
    expect(m.attempts[0]).toMatchObject({ result: "correct", answer: { type: "dribble" } });
  });
});

describe("player: vision cones and body shape (D22)", () => {
  it("every outfield player of ours has a cone; opponents and keepers don't; vision none hides them", () => {
    const l = load("two-v-one");
    const m = mount(l);
    const cones = [...m.u.container.querySelectorAll("[data-pss-cone]")].map((e) => e.getAttribute("data-pss-cone")).sort();
    expect(cones).toEqual(["h10", "h9"]);
    expect(m.u.container.querySelectorAll("[data-pss-body]").length).toBe(l.scene.players.length);
    cleanup();
    const off = mount({ ...l, scene: { ...l.scene, vision: "none" } });
    expect(off.u.container.querySelector("[data-pss-cone]")).toBeNull();
    cleanup();
    const child = mount({ ...l, scene: { ...l.scene, vision: "child" } });
    expect([...child.u.container.querySelectorAll("[data-pss-cone]")].map((e) => e.getAttribute("data-pss-cone"))).toEqual(["h10"]);
  });
});
