import { createStore, type StoreApi } from "zustand/vanilla";
import type { Lesson } from "@pss/schema";
import { blankLesson, cleanPoints, type ScriptKey } from "./lessonOps";
import { stageCount, stageView, writeStage } from "./stageOps";

export type Mode = "scene" | "intro" | "task" | "endings" | "text" | "play";

export type Selection = { kind: "player"; id: string } | { kind: "rule"; index: number } | { kind: "block"; id: string } | null;

/** What a click on the pitch does right now. */
export type Tool =
  | null
  | { kind: "add"; team: "home" | "away"; isGK?: boolean }
  | { kind: "camera" }
  | { kind: "zone"; ruleIndex: number }
  | { kind: "bounds" }
  | { kind: "option" }
  | { kind: "demo" }
  | { kind: "record" }
  /** Draw a rectangle for a director block (camera shot, spotlight, reveal) or a hint. */
  | { kind: "rect"; target: { block: string } | { hint: number; field: "spotlight" | "reveal" } };

export const HISTORY_LIMIT = 200;

export interface StudioState {
  /** The whole lesson, all stages. This is what is saved and exported. */
  doc: Lesson;
  /** Stage being edited (0 = first). */
  stage: number;
  /** The stage being edited, as a single-stage lesson. Editors read and edit this. */
  lesson: Lesson;
  past: Lesson[];
  future: Lesson[];
  /** JSON of the last saved version, to tell if there are unsaved changes. */
  savedJson: string | null;
  savedVersion: number | null;
  mode: Mode;
  selection: Selection;
  tool: Tool;
  snap: boolean;
  overlays: string[];
  scriptKey: ScriptKey;
  /** Timeline scrub position (ms). */
  time: number;
  notes: string[];
  /** Ids of the files opened together, in order (Import JSON with several files). */
  pack: string[];

  /** Apply an edit to the current stage. `live` updates during a drag reuse the history entry made by `beginGesture`. */
  apply(fn: (l: Lesson) => Lesson, opts?: { live?: boolean }): void;
  /** Apply an edit to the whole lesson (stages, finale). */
  applyDoc(fn: (doc: Lesson) => Lesson): void;
  setStage(k: number): void;
  beginGesture(): void;
  undo(): void;
  redo(): void;
  load(lesson: Lesson, opts?: { saved?: { version: number }; notes?: string[] }): void;
  markSaved(version: number): void;
  setMode(m: Mode): void;
  select(s: Selection): void;
  setTool(t: Tool): void;
  setSnap(on: boolean): void;
  toggleOverlay(id: string): void;
  setScriptKey(k: ScriptKey): void;
  setTime(ms: number): void;
  clearNotes(): void;
  setPack(ids: string[]): void;
}

export type StudioStore = StoreApi<StudioState>;

export function createStudioStore(initial: Lesson = blankLesson()): StudioStore {
  // Every change of doc or stage recomputes the view.
  const withView = (doc: Lesson, stage: number) => {
    const k = Math.max(0, Math.min(stageCount(doc) - 1, stage));
    return { doc, stage: k, lesson: stageView(doc, k) };
  };
  return createStore<StudioState>()((set, get) => ({
    ...withView(initial, 0),
    past: [],
    future: [],
    savedJson: null,
    savedVersion: null,
    mode: "scene",
    selection: null,
    tool: null,
    snap: true,
    overlays: [],
    scriptKey: "intro",
    time: 0,
    notes: [],
    pack: [],

    apply(fn, opts) {
      const { doc, lesson, stage, past } = get();
      const next = fn(lesson);
      if (next === lesson) return;
      const nextDoc = writeStage(doc, stage, next);
      if (opts?.live) set(withView(nextDoc, stage));
      else set({ ...withView(nextDoc, stage), past: [...past, doc].slice(-HISTORY_LIMIT), future: [] });
    },
    applyDoc(fn) {
      const { doc, stage, past } = get();
      const next = fn(doc);
      if (next === doc) return;
      set({ ...withView(next, stage), past: [...past, doc].slice(-HISTORY_LIMIT), future: [] });
    },
    setStage(k) {
      const s = get();
      const v = withView(s.doc, k);
      const last = v.stage === stageCount(s.doc) - 1;
      set({ ...v, selection: null, tool: null, time: 0, ...(s.scriptKey === "finale" && !last ? { scriptKey: "success" as ScriptKey } : {}) });
    },
    beginGesture() {
      const { doc, past } = get();
      set({ past: [...past, doc].slice(-HISTORY_LIMIT), future: [] });
    },
    undo() {
      const { past, doc, future, stage } = get();
      const prev = past[past.length - 1];
      if (!prev) return;
      set({ ...withView(prev, stage), past: past.slice(0, -1), future: [doc, ...future].slice(0, HISTORY_LIMIT) });
    },
    redo() {
      const { past, doc, future, stage } = get();
      const next = future[0];
      if (!next) return;
      set({ ...withView(next, stage), past: [...past, doc].slice(-HISTORY_LIMIT), future: future.slice(1) });
    },
    load(raw, opts) {
      // Lessons saved by older Studio versions may carry a stray "facing" on run points.
      const { doc: lesson, fixed } = cleanPoints(raw);
      const notes = [...(opts?.notes ?? []), ...(fixed ? [`Fixed ${fixed} run point(s) saved with a stray "facing" (an older Studio bug). Save to keep the fix.`] : [])];
      set({
        ...withView(lesson, 0),
        past: [],
        future: [],
        // Compare with what was really stored, so a repaired lesson shows as unsaved.
        savedJson: opts?.saved ? JSON.stringify(raw) : null,
        savedVersion: opts?.saved?.version ?? null,
        selection: null,
        tool: null,
        time: 0,
        scriptKey: "intro",
        notes,
      });
    },
    markSaved(version) {
      set({ savedJson: JSON.stringify(get().doc), savedVersion: version });
    },
    setMode(mode) {
      const t = get().tool;
      const keep = t && ((mode === "scene" && (t.kind === "add" || t.kind === "camera")) || (mode === "task" && (t.kind === "zone" || t.kind === "bounds" || t.kind === "option" || t.kind === "demo")));
      set({ mode, tool: keep ? t : null, time: 0, ...(mode === "intro" ? { scriptKey: "intro" as ScriptKey } : mode === "endings" && get().scriptKey === "intro" ? { scriptKey: "success" as ScriptKey } : {}) });
    },
    select: (selection) => set({ selection }),
    setTool: (tool) => set({ tool }),
    setSnap: (snap) => set({ snap }),
    toggleOverlay: (id) => set({ overlays: get().overlays.includes(id) ? get().overlays.filter((o) => o !== id) : [...get().overlays, id] }),
    setScriptKey: (scriptKey) => set({ scriptKey, time: 0 }),
    setTime: (time) => set({ time: Math.max(0, time) }),
    clearNotes: () => set({ notes: [] }),
    setPack: (pack) => set({ pack }),
  }));
}

export const isDirty = (s: StudioState) => s.savedJson !== JSON.stringify(s.doc);
