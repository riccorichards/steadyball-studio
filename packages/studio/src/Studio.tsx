import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { Lesson, StudioAdapters, Template } from "@pss/schema";
import { useStore } from "zustand";
import { StudioProvider, useEnv, useStudio } from "./context";
import { injectStudioCss } from "./css";
import { removePlayer, removeRule, setScript } from "./lessonOps";
import { createStudioStore, isDirty, type StudioStore } from "./store";
import { CheckerPanel, Inspector } from "./components/Inspector";
import { EndingsPanel, IntroPanel, ScenePanel, TaskPanel, TextPanel } from "./components/Panels";
import { PitchEditor } from "./components/PitchEditor";
import { PlayPanel, PlayTest } from "./components/PlayTest";
import { Timeline, useBlocks } from "./components/Timeline";
import { Toolbar } from "./components/Toolbar";
import { toScript } from "./timeline";

export const AUTOSAVE_MS = 10_000;

export interface StudioProps {
  adapters: StudioAdapters;
  /** Lesson to open first (default: a blank lesson). */
  initialLesson?: Lesson;
  /** Ready-made lessons offered in Open → Examples. */
  examples?: Lesson[];
  /** Templates offered in New. */
  templates?: Template[];
  /** Called after Export, with the exported lesson. */
  onExport?: (lesson: Lesson) => void;
  /** Use an existing store (tests, or hosts that drive the Studio). */
  store?: StudioStore;
  className?: string;
}

/** The Studio: a self-contained React tree. Size its container; it fills it. */
export function Studio(props: StudioProps) {
  const store = useMemo(() => props.store ?? createStudioStore(props.initialLesson), [props.store]);
  useLayoutEffect(() => injectStudioCss(), []);
  const env = useMemo(
    () => ({ store, adapters: props.adapters, examples: props.examples ?? [], templates: props.templates ?? [], ...(props.onExport ? { onExport: props.onExport } : {}) }),
    [store, props.adapters, props.examples, props.templates, props.onExport],
  );
  return (
    <StudioProvider env={env}>
      <Shell className={props.className} />
    </StudioProvider>
  );
}

function Shell({ className }: { className?: string | undefined }) {
  const { store, adapters } = useEnv();
  const mode = useStudio((s) => s.mode);
  const dirty = useStore(store, isDirty);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);

  const save = useCallback(async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    try {
      const author = adapters.currentAuthor?.();
      const lesson = store.getState().lesson;
      const toSave = author && !lesson.meta.author ? { ...lesson, meta: { ...lesson.meta, author } } : lesson;
      const r = await adapters.storage.save(toSave);
      if (store.getState().lesson === lesson) store.getState().markSaved(r.version);
    } catch {
      /* the status keeps showing unsaved changes */
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [adapters, store]);

  // Autosave a draft every 10 s while there are changes.
  useEffect(() => {
    if (!dirty) return;
    const id = setTimeout(() => void save(), AUTOSAVE_MS);
    return () => clearTimeout(id);
  }, [dirty, save, store]);

  useKeyboard(save);

  const left = { scene: <ScenePanel />, intro: <IntroPanel />, task: <TaskPanel />, endings: <EndingsPanel />, text: <TextPanel />, play: <PlayPanel /> }[mode];
  return (
    <div className={`pst${className ? ` ${className}` : ""}`} data-pst="studio" data-mode={mode}>
      <Toolbar saving={saving} onSave={() => void save()} />
      <aside className="pst-left" aria-label="Editor">
        {left}
      </aside>
      {mode === "play" ? <PlayTest /> : <PitchEditor />}
      {(mode === "intro" || mode === "endings") && <Timeline />}
      <aside className="pst-right" aria-label="Inspector and checker">
        <Inspector />
        <CheckerPanel />
      </aside>
    </div>
  );
}

function useKeyboard(save: () => Promise<void>) {
  const { store } = useEnv();
  const blocks = useBlocks();
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = store.getState();
      const typing = e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName);
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void save();
        return;
      }
      if (typing) return;
      if (mod && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) s.redo();
        else s.undo();
      } else if (mod && e.key.toLowerCase() === "y") {
        e.preventDefault();
        s.redo();
      } else if (e.key === "Escape") {
        s.setTool(null);
        s.select(null);
      } else if (e.key === "Delete" || e.key === "Backspace") {
        const sel = s.selection;
        if (sel?.kind === "player" && s.mode === "scene") {
          s.apply((l) => removePlayer(l, sel.id));
          s.select(null);
        } else if (sel?.kind === "rule" && s.mode === "task") {
          s.apply((l) => removeRule(l, sel.index));
          s.select(null);
        } else if (sel?.kind === "block" && (s.mode === "intro" || s.mode === "endings")) {
          s.apply((l) => setScript(l, blocks.key, toScript(blocks.blocks.filter((b) => b.id !== sel.id))));
          s.select(null);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [store, save, blocks]);
}
