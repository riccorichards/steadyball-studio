// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { fromSvg, toSvg, type P } from "@pss/geometry";
import { validateLesson, type Lesson } from "@pss/schema";
import { localAdapter, memoryStore } from "@pss/adapter-local";
import { blankLesson, createStudioStore, Studio } from "@pss/studio";

const W = 800;
const H = 600;
const fixture = (name: string): Lesson => {
  const r = validateLesson(JSON.parse(readFileSync(`${process.cwd()}/fixtures/${name}.lesson.json`, "utf8")));
  if (!r.ok) throw new Error(name);
  return r.value;
};

beforeAll(() => {
  const rect = { left: 0, top: 0, width: W, height: H, right: W, bottom: H, x: 0, y: 0, toJSON: () => ({}) } as DOMRect;
  Element.prototype.getBoundingClientRect = () => rect;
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
afterEach(cleanup);

/** Screen point for a pitch point in the editor's camera view (same maths as the editor). */
function screenOf(lesson: Lesson, p: P) {
  const f = lesson.scene.camera.focus;
  const a = toSvg({ x: f.x0, y: f.y1 });
  const b = toSvg({ x: f.x1, y: f.y0 });
  const vb = { x: a.sx - 8, y: a.sy - 8, w: b.sx - a.sx + 16, h: b.sy - a.sy + 16 };
  const s = Math.min(W / vb.w, H / vb.h);
  const ox = (W - vb.w * s) / 2;
  const oy = (H - vb.h * s) / 2;
  const q = toSvg(p);
  return { clientX: ox + (q.sx - vb.x) * s, clientY: oy + (q.sy - vb.y) * s };
}

const mount = (lesson = blankLesson("ui-test")) => {
  const store = createStudioStore(lesson);
  const storage = localAdapter({ store: memoryStore() });
  const utils = render(
    <div style={{ width: 1400, height: 900 }}>
      <Studio adapters={{ storage }} store={store} examples={[fixture("half-turn")]} />
    </div>,
  );
  const svg = () => utils.container.querySelector("[data-pst=pitch] svg")!;
  return { ...utils, store, storage, svg };
};

describe("Studio screens", () => {
  it("a blank lesson opens; the checker lists the texts still to write; export is blocked", async () => {
    const m = mount();
    await waitFor(() => expect(screen.getByText(/problems? to fix before export/)).toBeTruthy());
    expect((screen.getByRole("button", { name: "Export" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getAllByText("Missing text").length).toBeGreaterThan(0);
    m.unmount();
  });

  it("dragging a player in the Scene moves them, and Undo puts them back", () => {
    const m = mount();
    const l = m.store.getState().lesson;
    const from = screenOf(l, { x: 60, y: 58 });
    const to = screenOf(l, { x: 66, y: 52 });
    fireEvent.pointerDown(m.svg(), { ...from, pointerId: 1 });
    fireEvent.pointerMove(m.svg(), { ...to, pointerId: 1, altKey: true });
    fireEvent.pointerUp(m.svg(), { ...to, pointerId: 1 });
    const h8 = m.store.getState().lesson.scene.players.find((p) => p.id === "h8")!.at as P;
    expect(h8.x).toBeCloseTo(66, 0);
    expect(h8.y).toBeCloseTo(52, 0);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(m.store.getState().lesson.scene.players.find((p) => p.id === "h8")!.at).toEqual({ x: 60, y: 58 });
  });

  it("adding a player: choose the tool, click the pitch", () => {
    const m = mount();
    fireEvent.click(screen.getByRole("button", { name: "+ Opponent" }));
    fireEvent.pointerDown(m.svg(), { ...screenOf(m.store.getState().lesson, { x: 40, y: 70 }), pointerId: 2, altKey: true });
    const added = m.store.getState().lesson.scene.players.at(-1)!;
    expect(added.team).toBe("away");
    expect((added.at as P).x).toBeCloseTo(40, 0);
  });

  it("recording an intro turns a drag into a move", () => {
    const m = mount();
    fireEvent.click(screen.getByRole("tab", { name: "Intro" }));
    fireEvent.click(screen.getByRole("button", { name: /Record/ }));
    const l = m.store.getState().lesson;
    const pts = [0, 1, 2, 3, 4, 5, 6].map((i) => screenOf(l, { x: 50, y: 40 + i }));
    fireEvent.pointerDown(m.svg(), { ...pts[0]!, pointerId: 3 });
    for (const p of pts.slice(1)) fireEvent.pointerMove(m.svg(), { ...p, pointerId: 3 });
    fireEvent.pointerUp(m.svg(), { ...pts.at(-1)!, pointerId: 3 });
    fireEvent.click(screen.getByRole("button", { name: /Stop recording/ }));
    const steps = m.store.getState().lesson.intro.steps;
    expect(steps.some((s) => s.kind === "move" && s.who === "h6")).toBe(true);
  });

  it("the Task tab adds rules from the toolbox", () => {
    const m = mount();
    fireEvent.click(screen.getByRole("tab", { name: "Task" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Add a rule" }), { target: { value: "lane_open" } });
    expect(m.store.getState().lesson.rules.map((r) => r.type)).toEqual(["in_zone", "lane_open"]);
    // The new rule's card (not just the toolbox entry) shows its name.
    expect(m.container.querySelector("[data-pst-rule='1']")!.textContent).toContain("Pass lane is open");
  });

  it("opening an example makes it ready to export, and play-test shows two phones", async () => {
    const m = mount();
    fireEvent.click(screen.getByRole("button", { name: "Open" }));
    fireEvent.click(await screen.findByText("ნახევრად შემობრუნება"));
    expect(m.store.getState().lesson.id).toBe("half-turn");
    await waitFor(() => expect(screen.getByText("Ready to export")).toBeTruthy(), { timeout: 3000 });
    expect((screen.getByRole("button", { name: "Export" }) as HTMLButtonElement).disabled).toBe(false);
    fireEvent.click(screen.getByRole("tab", { name: "Play-test" }));
    expect(m.container.querySelectorAll("[data-pss=player]")).toHaveLength(2);
  });

  it("Save stores the lesson and shows its version", async () => {
    const m = mount();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Save" }));
    });
    await waitFor(() => expect(screen.getByText("Saved (v1)")).toBeTruthy());
    expect((await m.storage.list()).map((s) => s.id)).toEqual(["ui-test"]);
  });

  it("clicking a checker issue jumps to where it is", async () => {
    const m = mount();
    await waitFor(() => expect(screen.getAllByText("Missing text").length).toBeGreaterThan(0));
    fireEvent.click(screen.getAllByText("Missing text")[0]!.closest("button")!);
    expect(m.store.getState().mode).toBe("text");
  });
});

// Silence the unused import warning for helpers kept for future tests.
void fromSvg;
