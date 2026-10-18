import { createStore, type StoreApi } from "zustand/vanilla";
import type { Lesson } from "@pss/schema";
import { blankLesson, type ScriptKey } from "./lessonOps";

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
  | { kind: "record" };

export const HISTORY_LIMIT = 200;

export interface StudioState {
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

  /** Apply an edit. `live` updates during a drag reuse the history entry made by `beginGesture`. */
  apply(fn: (l: Lesson) => Lesson, opts?: { live?: boolean }): void;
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
}

export type StudioStore = StoreApi<StudioState>;

export function createStudioStore(initial: Lesson = blankLesson()): StudioStore {
  return createStore<StudioState>()((set, get) => ({
    lesson: initial,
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

    apply(fn, opts) {
      const { lesson, past } = get();
      const next = fn(lesson);
      if (next === lesson) return;
      if (opts?.live) set({ lesson: next });
      else set({ lesson: next, past: [...past, lesson].slice(-HISTORY_LIMIT), future: [] });
    },
    beginGesture() {
      const { lesson, past } = get();
      set({ past: [...past, lesson].slice(-HISTORY_LIMIT), future: [] });
    },
    undo() {
      const { past, lesson, future } = get();
      const prev = past[past.length - 1];
      if (!prev) return;
      set({ lesson: prev, past: past.slice(0, -1), future: [lesson, ...future].slice(0, HISTORY_LIMIT) });
    },
    redo() {
      const { past, lesson, future } = get();
      const next = future[0];
      if (!next) return;
      set({ lesson: next, past: [...past, lesson].slice(-HISTORY_LIMIT), future: future.slice(1) });
    },
    load(lesson, opts) {
      set({
        lesson,
        past: [],
        future: [],
        savedJson: opts?.saved ? JSON.stringify(lesson) : null,
        savedVersion: opts?.saved?.version ?? null,
        selection: null,
        tool: null,
        time: 0,
        scriptKey: "intro",
        notes: opts?.notes ?? [],
      });
    },
    markSaved(version) {
      set({ savedJson: JSON.stringify(get().lesson), savedVersion: version });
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
  }));
}

export const isDirty = (s: StudioState) => s.savedJson !== JSON.stringify(s.lesson);
