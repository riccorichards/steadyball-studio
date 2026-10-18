import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { checkLesson, type Report } from "@pss/checker";
import { solutionAnswer, startAnswer } from "@pss/rules";
import type { Answer, Lesson, StudioAdapters, Template } from "@pss/schema";
import { applyAnswerToState, freezeState, initialState, simulate, type SimResult, type SimState } from "@pss/sim";
import { getScript, type ScriptKey } from "./lessonOps";
import type { StudioState, StudioStore } from "./store";

export interface StudioEnv {
  store: StudioStore;
  adapters: StudioAdapters;
  examples: Lesson[];
  templates: Template[];
  onExport?: (lesson: Lesson) => void;
}

const Ctx = createContext<StudioEnv | null>(null);
const DerivedCtx = createContext<Derived | null>(null);

export function useEnv(): StudioEnv {
  const v = useContext(Ctx);
  if (!v) throw new Error("Studio components must be inside <Studio>");
  return v;
}

export function useStudio<T>(sel: (s: StudioState) => T): T {
  return useStore(useEnv().store, sel);
}

/** Values computed from the lesson, shared by all panels. */
export interface Derived {
  start: SimState | null;
  freeze: SimState | null;
  /** Live checker report (debounced 300 ms). */
  report: Report | null;
  checking: boolean;
  /** Where the current script starts, and its preview. */
  scriptStart: SimState | null;
  scriptAnswer: Answer | undefined;
  preview: SimResult | null;
  /** How long the child's answer replay takes in an ending (ms). */
  answerMs: number;
  error: string | null;
}

export const useDerived = (): Derived => {
  const v = useContext(DerivedCtx);
  if (!v) throw new Error("useDerived outside <Studio>");
  return v;
};

function scriptContext(lesson: Lesson, key: ScriptKey, start: SimState, freeze: SimState): { st: SimState; answer: Answer | undefined } {
  if (key === "intro") return { st: start, answer: undefined };
  if (key === "success") {
    const a = solutionAnswer(lesson);
    return { st: applyAnswerToState(freeze, a), answer: a };
  }
  const a = startAnswer(lesson, freeze) ?? solutionAnswer(lesson);
  return { st: applyAnswerToState(freeze, a), answer: a };
}

export function StudioProvider({ env, children }: { env: StudioEnv; children: ReactNode }) {
  return (
    <Ctx.Provider value={env}>
      <DerivedProvider store={env.store}>{children}</DerivedProvider>
    </Ctx.Provider>
  );
}

function DerivedProvider({ store, children }: { store: StudioStore; children: ReactNode }) {
  const lesson = useStore(store, (s) => s.lesson);
  const key = useStore(store, (s) => s.scriptKey);
  const mode = useStore(store, (s) => s.mode);
  const [report, setReport] = useState<Report | null>(null);
  const [checking, setChecking] = useState(false);

  // D: the checker runs on every change, debounced 300 ms.
  useEffect(() => {
    setChecking(true);
    const id = setTimeout(() => {
      try {
        setReport(checkLesson(lesson, { heatmaps: true }));
      } catch (e) {
        setReport({ ok: false, errors: [{ check: "geometry", severity: "error", path: [], message: (e as Error).message }], warnings: [] });
      }
      setChecking(false);
    }, 300);
    return () => clearTimeout(id);
  }, [lesson]);

  const sims = useMemo(() => {
    try {
      const start = initialState(lesson);
      const freeze = freezeState(lesson);
      const k: ScriptKey = mode === "intro" ? "intro" : key;
      const { st, answer } = scriptContext(lesson, k, start, freeze);
      const preview = simulate(lesson, getScript(lesson, k), { start: st, ...(answer ? { answer } : {}), behaviours: k !== "intro" });
      const answerMs = answer ? simulate(lesson, { mode: "sequential", steps: [{ kind: "play_answer" }] }, { start: st, answer, frames: false }).durationMs : 0;
      return { start, freeze, scriptStart: st, scriptAnswer: answer, preview, answerMs, error: null as string | null };
    } catch (e) {
      return { start: null, freeze: null, scriptStart: null, scriptAnswer: undefined, preview: null, answerMs: 0, error: (e as Error).message };
    }
  }, [lesson, key, mode]);

  const value = useMemo<Derived>(() => ({ ...sims, report, checking }), [sims, report, checking]);
  return <DerivedCtx.Provider value={value}>{children}</DerivedCtx.Provider>;
}
