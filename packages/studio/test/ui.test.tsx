// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { fromSvg, toSvg, type P } from "@pss/geometry";
import { validateLesson, type AppAdapter, type Lesson } from "@pss/schema";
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

  it("story lessons: stage tabs, director bar, finale and the hint ladder", () => {
    const story = fixture("story-run-behind");
    const m = mount(story);
    const stages = m.container.querySelector("[data-pst=stages]")!;
    const tabs = () => [...stages.querySelectorAll("button")];
    expect(tabs().map((b) => b.textContent)).toEqual(["1", "2", "+", "Finale ★"]);
    // Stage 2: the scene explains where players come from.
    act(() => tabs()[1]!.click());
    expect(m.store.getState().stage).toBe(1);
    expect(m.container.querySelector("[data-pst=stage-note]")).not.toBeNull();
    // Intro has the director bar; adding a pulse lands in stage 2's intro only.
    act(() => screen.getByRole("tab", { name: "Intro" }).click());
    expect(m.container.querySelector("[data-pst=director]")).not.toBeNull();
    act(() => screen.getByRole("button", { name: "+ Pulse" }).click());
    expect(JSON.stringify(m.store.getState().doc.stages![0]!.intro)).not.toEqual(JSON.stringify(story.stages![0]!.intro));
    expect(m.store.getState().doc.intro).toEqual(story.intro);
    // Finale: endings of the last stage.
    act(() => tabs().find((b) => b.textContent?.startsWith("Finale"))!.click());
    expect(m.store.getState().scriptKey).toBe("finale");
    expect(screen.getByRole("heading", { name: "Finale" })).toBeTruthy();
    expect(m.container.querySelectorAll("[data-pst-block]").length).toBe(3);
    // Hint ladder on stage 1.
    act(() => tabs()[0]!.click());
    act(() => screen.getByRole("tab", { name: "Task" }).click());
    expect(m.container.querySelectorAll("[data-pst=hint]")).toHaveLength(3);
    act(() => (m.container.querySelector("[data-pst=add-hint]") as HTMLButtonElement).click());
    expect(m.store.getState().doc.hints).toHaveLength(4);
    // Adding a stage switches to it.
    act(() => tabs().find((b) => b.textContent === "+")!.click());
    expect(m.store.getState().doc.stages).toHaveLength(2);
    expect(m.store.getState().stage).toBe(2);
  });

  it("pass into space and puzzles: race readout, demonstrate, help level", () => {
    const l = fixture("through-ball");
    const m = mount(l);
    act(() => screen.getByRole("tab", { name: "Task" }).click());
    expect(m.container.querySelector("[data-pst=race]")!.textContent).toContain("#9 gets there first");
    // Clicking the pitch moves where the pass goes.
    fireEvent.pointerDown(m.svg(), { ...screenOf(l, { x: 36, y: 86 }), pointerId: 1 });
    fireEvent.pointerUp(m.svg(), { ...screenOf(l, { x: 36, y: 86 }), pointerId: 1 });
    const to = m.store.getState().doc.solution.passTo!;
    expect(to.x).toBeCloseTo(36, 0);
    expect(m.container.querySelector("[data-pst=race]")!.textContent).toContain("cuts the pass out");
    // Help level.
    const sel = m.container.querySelector("[data-pst=assist]") as HTMLSelectElement;
    act(() => fireEvent.change(sel, { target: { value: "none" } }));
    expect(m.store.getState().doc.assist).toBe("none");
  });

  it("dribble: carry readout, draw the carry from the carrier, choose the release", () => {
    const l = fixture("two-v-one");
    const m = mount(l);
    act(() => screen.getByRole("tab", { name: "Task" }).click());
    expect(m.container.querySelector("[data-pst=carry]")!.textContent).toContain("Keeps the ball");
    // Draw a carry straight at the defender: he tackles.
    const from = { x: 42, y: 70 };
    fireEvent.pointerDown(m.svg(), { ...screenOf(l, from), pointerId: 1 });
    fireEvent.pointerMove(m.svg(), { ...screenOf(l, { x: 46, y: 73 }), pointerId: 1 });
    fireEvent.pointerMove(m.svg(), { ...screenOf(l, { x: 51, y: 77 }), pointerId: 1 });
    fireEvent.pointerUp(m.svg(), { ...screenOf(l, { x: 51, y: 77 }), pointerId: 1 });
    const path = m.store.getState().doc.solution.moves!.h10!.path!;
    expect(path[path.length - 1]!.x).toBeCloseTo(51, 0);
    expect(m.container.querySelector("[data-pst=carry]")!.textContent).toContain("tackles");
    // Release into space instead of to #9: the stored release becomes a spot.
    const sel = m.container.querySelector("[data-pst=release]") as HTMLSelectElement;
    act(() => fireEvent.change(sel, { target: { value: "space" } }));
    expect(typeof m.store.getState().doc.solution.release).toBe("object");
    fireEvent.pointerDown(m.svg(), { ...screenOf(l, { x: 66, y: 84 }), pointerId: 2 });
    fireEvent.pointerUp(m.svg(), { ...screenOf(l, { x: 66, y: 84 }), pointerId: 2 });
    expect((m.store.getState().doc.solution.release as { x: number }).x).toBeCloseTo(66, 0);
  });

  /** A stand-in for the app: its files are lessons in an envelope. */
  const fakeApp = (pitch = true): AppAdapter => ({
    testUrl: "about:blank",
    matches: (raw) => (raw as { schemaVersion?: number }).schemaVersion === 2,
    open: (raw) => ({ ...fixture("half-turn"), id: (raw as { id: string }).id, app: raw as Record<string, unknown> }),
    toApp: (l) => ({ ...l.app, id: l.id }),
    check: () => [{ severity: "error", path: ["text", "banner"], message: "The app says no" }],
    hasPitchTask: () => pitch,
  });
  const mountApp = (app: AppAdapter) => {
    const store = createStudioStore(blankLesson("ui-test"));
    const storage = localAdapter({ store: memoryStore() });
    return { store, storage, ...render(<Studio adapters={{ storage, app }} store={store} />) };
  };
  const pick = (m: { container: HTMLElement }, ids: string[]) =>
    act(async () => {
      const files = ids.map((id) => {
        const text = JSON.stringify({ schemaVersion: 2, id });
        return Object.assign(new File([text], `${id}.json`), { text: () => Promise.resolve(text) });
      });
      fireEvent.change(m.container.querySelector("input[type=file]")!, { target: { files } });
    });

  it("an app puzzle: the app's phone plays it, the app's checks block export, no stages (D24)", async () => {
    const m = mountApp(fakeApp());
    await pick(m, ["one"]);
    expect(m.store.getState().doc.id).toBe("one");
    expect(m.container.querySelector("[data-pst=stages]")).toBeNull();
    await waitFor(() => expect(screen.getByText("The app says no")).toBeTruthy(), { timeout: 3000 });
    expect((screen.getByRole("button", { name: "Export" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole("tab", { name: "Play-test" }));
    expect(m.container.querySelector("[data-pst=app-phone] iframe")).toBeTruthy();
    expect(m.container.querySelectorAll("[data-pss=player]")).toHaveLength(0);
  });

  it("several files open as a pack: next and previous keep the changes", async () => {
    const m = mountApp(fakeApp());
    await pick(m, ["p-10", "p-2", "p-1"]);
    await waitFor(() => expect(m.store.getState().pack).toEqual(["p-1", "p-2", "p-10"]));
    act(() => m.store.getState().apply((l) => ({ ...l, meta: { ...l.meta, difficulty: 33 } })));
    fireEvent.click(screen.getByRole("button", { name: "Next file" }));
    await waitFor(() => expect(m.store.getState().doc.id).toBe("p-2"));
    fireEvent.click(screen.getByRole("button", { name: "Previous file" }));
    await waitFor(() => expect(m.store.getState().doc.id).toBe("p-1"));
    expect(m.store.getState().doc.meta.difficulty).toBe(33);
    expect(m.store.getState().doc.app).toEqual({ schemaVersion: 2, id: "p-1" });
  });

  it("the app's question formats can be tested, but their task can't be edited", async () => {
    const m = mountApp(fakeApp(false));
    await pick(m, ["question"]);
    expect((screen.getByRole("tab", { name: "Task" }) as HTMLButtonElement).disabled).toBe(true);
  });
});

// Silence the unused import warning for helpers kept for future tests.
void fromSvg;
