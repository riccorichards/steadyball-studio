import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useStore } from "zustand";
import { checkLesson, type CheckIssue, type Report } from "@pss/checker";
import { solutionAnswer, startAnswer } from "@pss/rules";
import type { Answer, AppAdapter, Lesson, StudioAdapters, Template } from "@pss/schema";
import { applyAnswerToState, freezeState, initialState, simulate, stageCount, type SimResult, type SimState } from "@pss/sim";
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

/** A checker issue, with where it lives: its stage and its path in the whole lesson. */
export interface StageIssue extends CheckIssue {
  stage: number;
  docPath: (string | number)[];
}

/** Which stage an issue (path in the whole lesson) belongs to, and its path inside that stage's view. */
export function locateIssue(path: readonly (string | number)[], stages: number): { stage: number; path: (string | number)[] } {
  if (path[0] === "stages" && typeof path[1] === "number") {
    const rest = path.slice(2);
    const rel = rest[0] === "camera" || rest[0] === "overlays" ? ["scene", ...rest] : rest;
    return { stage: path[1] + 1, path: rel };
  }
  if (path[0] === "finale") return { stage: stages - 1, path: [...path] };
  return { stage: 0, path: [...path] };
}

/** The whole lesson's report, seen from one stage: heatmaps and verdicts of that stage, every issue tagged. */
export function viewReport(full: Report, stage: number, stages: number): Report {
  const tag = (i: CheckIssue): StageIssue => {
    const loc = locateIssue(i.path, stages);
    const fix = i.fix?.patch ? { ...i.fix, patch: { ...i.fix.patch, path: locateIssue(i.fix.patch.path, stages).path } } : i.fix;
    return { ...i, ...(fix ? { fix } : {}), path: loc.path, stage: loc.stage, docPath: [...i.path] };
  };
  const st = full.stages?.[stage];
  const { heatmaps: _h, verdicts: _v, pxPerM: _p, graceM: _g, ...rest } = full;
  return { ...rest, ...(stage === 0 ? { heatmaps: full.heatmaps, verdicts: full.verdicts, pxPerM: full.pxPerM, graceM: full.graceM } : st ?? {}), errors: full.errors.map(tag), warnings: full.warnings.map(tag) };
}

/**
 * The Studio's checks and, for the app's puzzle files, the app's own ones, in one list (D24).
 * A place the Studio already reports as a problem isn't reported twice.
 */
export function fullReport(doc: Lesson, app?: AppAdapter): Report {
  if (!app || !doc.app) return checkLesson(doc, { heatmaps: true });
  // The question formats have no pitch task for the Studio's checks to try.
  const own: Report = app.hasPitchTask(doc) ? checkLesson(doc, { heatmaps: true }) : { ok: true, errors: [], warnings: [] };
  const known = new Set(own.errors.map((e) => e.path.join(".")));
  const issues = app.check(doc).filter((i) => !known.has(i.path.join("."))).map((i): CheckIssue => ({ ...i, check: "app" }));
  const errors = [...own.errors, ...issues.filter((i) => i.severity === "error")];
  return { ...own, ok: errors.length === 0, errors, warnings: [...own.warnings, ...issues.filter((i) => i.severity === "warning")] };
}

export const useDerived = (): Derived => {
  const v = useContext(DerivedCtx);
  if (!v) throw new Error("useDerived outside <Studio>");
  return v;
};

function scriptContext(lesson: Lesson, key: ScriptKey, start: SimState, freeze: SimState): { st: SimState; answer: Answer | undefined } {
  if (key === "intro") return { st: start, answer: undefined };
  if (key === "finale") {
    // The finale starts where this (last) stage's success ending finishes.
    const a = solutionAnswer(lesson);
    return { st: simulate(lesson, lesson.outcomes.success, { start: applyAnswerToState(freeze, a), answer: a, behaviours: true, frames: false }).final, answer: undefined };
  }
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
      <DerivedProvider store={env.store} app={env.adapters.app}>{children}</DerivedProvider>
    </Ctx.Provider>
  );
}

function DerivedProvider({ store, app, children }: { store: StudioStore; app: AppAdapter | undefined; children: ReactNode }) {
  const lesson = useStore(store, (s) => s.lesson);
  const doc = useStore(store, (s) => s.doc);
  const stage = useStore(store, (s) => s.stage);
  const key = useStore(store, (s) => s.scriptKey);
  const mode = useStore(store, (s) => s.mode);
  const [full, setReport] = useState<Report | null>(null);
  const [checking, setChecking] = useState(false);

  // D: the checker runs on every change, debounced 300 ms.
  useEffect(() => {
    setChecking(true);
    const id = setTimeout(() => {
      try {
        setReport(fullReport(doc, app));
      } catch (e) {
        setReport({ ok: false, errors: [{ check: "geometry", severity: "error", path: [], message: (e as Error).message }], warnings: [] });
      }
      setChecking(false);
    }, 300);
    return () => clearTimeout(id);
  }, [doc, app]);
  const report = useMemo(() => (full ? viewReport(full, stage, stageCount(doc)) : null), [full, stage, doc]);

  const sims = useMemo(() => {
    try {
      const start = initialState(lesson);
      const freeze = freezeState(lesson);
      const k: ScriptKey = mode === "intro" ? "intro" : key;
      const { st, answer } = scriptContext(lesson, k, start, freeze);
      const preview = simulate(lesson, getScript(lesson, k), { start: st, ...(answer ? { answer } : {}), behaviours: k !== "intro" ? true : "intro" });
      const answerMs = answer ? simulate(lesson, { mode: "sequential", steps: [{ kind: "play_answer" }] }, { start: st, answer, frames: false }).durationMs : 0;
      return { start, freeze, scriptStart: st, scriptAnswer: answer, preview, answerMs, error: null as string | null };
    } catch (e) {
      return { start: null, freeze: null, scriptStart: null, scriptAnswer: undefined, preview: null, answerMs: 0, error: (e as Error).message };
    }
  }, [lesson, key, mode]);

  const value = useMemo<Derived>(() => ({ ...sims, report, checking }), [sims, report, checking]);
  return <DerivedCtx.Provider value={value}>{children}</DerivedCtx.Provider>;
}
