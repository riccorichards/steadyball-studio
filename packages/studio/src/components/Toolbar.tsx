import { useEffect, useRef, useState } from "react";
import type { LessonSummary, Template } from "@pss/schema";
import { useDerived, useEnv, useStudio } from "../context";
import { MAX_STAGES } from "@pss/schema";
import { addStage, removeStage, renameStage } from "../stageOps";
import { blankLesson, importLesson, lessonFromTemplate, templateFromLesson } from "../lessonOps";
import { isDirty, type Mode } from "../store";

const MODES: Array<{ mode: Mode; label: string }> = [
  { mode: "scene", label: "Scene" },
  { mode: "intro", label: "Intro" },
  { mode: "task", label: "Task" },
  { mode: "endings", label: "Endings" },
  { mode: "text", label: "Texts" },
  { mode: "play", label: "Play-test" },
];

/** Save a JSON document as a file download. */
export function downloadJson(name: string, data: unknown) {
  const blob = new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function Toolbar({ saving, onSave }: { saving: boolean; onSave: () => void }) {
  const { store, adapters, onExport } = useEnv();
  const lesson = useStudio((s) => s.doc);
  const mode = useStudio((s) => s.mode);
  const canUndo = useStudio((s) => s.past.length > 0);
  const canRedo = useStudio((s) => s.future.length > 0);
  const dirty = useStudio(isDirty);
  const savedVersion = useStudio((s) => s.savedVersion);
  const { report } = useDerived();
  const [dialog, setDialog] = useState<null | "open" | "new">(null);
  const file = useRef<HTMLInputElement>(null);
  const st = store.getState;
  const blocked = !report || !report.ok;
  const title = lesson.meta.title.ka || lesson.meta.title.en || lesson.id;

  const app = adapters.app;
  const isApp = Boolean(app && lesson.app);
  const pitchTask = !isApp || app!.hasPitchTask(lesson);

  /** Several files: each is saved in this browser, then ◀ ▶ walk through them. */
  const onImportMany = async (files: File[]) => {
    const ids: string[] = [];
    const notes: string[] = [];
    for (const f of [...files].sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }))) {
      try {
        const raw = JSON.parse(await f.text());
        const l = app?.matches(raw) ? app.open(raw) : importLesson(raw).lesson;
        await adapters.storage.save(l);
        if (!ids.includes(l.id)) ids.push(l.id);
      } catch (e) {
        notes.push(`Could not open ${f.name}: ${(e as Error).message}`);
      }
    }
    if (ids[0]) st().load(await adapters.storage.load(ids[0]), { notes });
    else st().load(st().doc, { notes });
    st().setPack(ids);
  };

  const onImport = async (f: File) => {
    st().setPack([]);
    try {
      const raw = JSON.parse(await f.text());
      if (app?.matches(raw)) {
        st().load(app.open(raw));
        return;
      }
      if (raw && typeof raw === "object" && "solutionIntent" in raw) {
        st().load(st().doc, { notes: ["This is an AI scenario spec. Specs are turned into lessons by the AI intake (M6); import a lesson JSON for now."] });
        return;
      }
      const doc = Array.isArray(raw) ? raw[0] : raw && typeof raw === "object" && "lessons" in raw ? (raw as { lessons: unknown[] }).lessons[0] : raw;
      const r = importLesson(doc);
      st().load(r.lesson, { notes: Array.isArray(raw) || (raw && typeof raw === "object" && "lessons" in raw) ? ["Opened the first lesson of the pack.", ...r.notes] : r.notes });
    } catch (e) {
      st().load(st().doc, { notes: [`Could not open ${f.name}: ${(e as Error).message}`] });
    }
  };

  return (
    <header className="pst-top">
      <span className="pst-title" title={lesson.id}>
        {title}
      </span>
      <nav className="pst-tabs" role="tablist" aria-label="Studio mode">
        {MODES.map((m) => (
          <button key={m.mode} type="button" role="tab" className="pst-tab" aria-selected={mode === m.mode} disabled={m.mode === "task" && !pitchTask} title={m.mode === "task" && !pitchTask ? "This kind of puzzle asks a question; its answers can't be edited in the Studio yet" : undefined} onClick={() => st().setMode(m.mode)}>
            {m.label}
          </button>
        ))}
      </nav>
      {!isApp && <StageStrip />}
      <PackStrip />
      <button type="button" className="pst-btn sm" disabled={!canUndo} onClick={() => st().undo()} title="Undo (Ctrl+Z)">
        Undo
      </button>
      <button type="button" className="pst-btn sm" disabled={!canRedo} onClick={() => st().redo()} title="Redo (Ctrl+Shift+Z)">
        Redo
      </button>
      <span className="pst-spacer" />
      <span className="pst-status" aria-live="polite">
        {saving ? "Saving…" : dirty ? "Unsaved changes" : savedVersion ? `Saved (v${savedVersion})` : ""}
      </span>
      <button type="button" className="pst-btn sm" onClick={() => setDialog("new")}>
        New
      </button>
      <button type="button" className="pst-btn sm" onClick={() => setDialog("open")}>
        Open
      </button>
      <button type="button" className="pst-btn sm" onClick={() => file.current?.click()}>
        Import JSON
      </button>
      <input
        ref={file}
        type="file"
        accept="application/json,.json"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          if (files.length > 1) void onImportMany(files);
          else if (files[0]) void onImport(files[0]);
          e.target.value = "";
        }}
      />
      <button type="button" className="pst-btn sm" onClick={onSave} title="Save (Ctrl+S)">
        Save
      </button>
      <button
        type="button"
        className="pst-btn sm primary"
        disabled={blocked}
        title={blocked ? "Fix the problems in the checker first" : isApp ? "Download the puzzle in the app's format" : "Download the lesson JSON for SteadyBall"}
        onClick={() => {
          if (isApp) {
            downloadJson(`${lesson.id}.json`, app!.toApp(lesson));
            onExport?.(lesson);
            return;
          }
          const l = { ...lesson, meta: { ...lesson.meta, checkedAt: new Date().toISOString(), render: lesson.meta.render ?? "pending" } };
          downloadJson(`${lesson.id}.lesson.json`, l);
          onExport?.(l);
        }}
      >
        Export
      </button>
      {dialog === "open" && <OpenDialog onClose={() => setDialog(null)} />}
      {dialog === "new" && <NewDialog onClose={() => setDialog(null)} />}
    </header>
  );
}

function Dialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div className="pst-dialog" role="dialog" aria-modal="true" aria-label={title} onPointerDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="pst-dialog-card">
        <div className="pst-row" style={{ justifyContent: "space-between" }}>
          <h3>{title}</h3>
          <button type="button" className="pst-btn sm" onClick={onClose}>
            Close
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

function OpenDialog({ onClose }: { onClose: () => void }) {
  const { store, adapters, examples } = useEnv();
  const [saved, setSaved] = useState<LessonSummary[] | null>(null);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => {
    adapters.storage.list().then(setSaved, (e: Error) => setErr(e.message));
  }, [adapters]);
  const open = async (id: string) => {
    try {
      const l = await adapters.storage.load(id);
      const s = saved?.find((x) => x.id === id);
      store.getState().load(l, s ? { saved: { version: s.version } } : {});
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    }
  };
  return (
    <Dialog title="Open a lesson" onClose={onClose}>
      {err && <p style={{ color: "var(--bad)" }}>{err}</p>}
      <h2>Saved lessons</h2>
      {saved === null ? (
        <p className="muted">Loading…</p>
      ) : saved.length === 0 ? (
        <p className="muted">Nothing saved yet. Lessons you save appear here.</p>
      ) : (
        <div className="pst-pick">
          {saved.map((s) => (
            <button key={s.id} type="button" onClick={() => void open(s.id)}>
              <strong>{s.title.ka || s.title.en || s.id}</strong>
              <span className="small muted">
                {s.topic}, {s.level}, {s.status} (v{s.version})
              </span>
            </button>
          ))}
        </div>
      )}
      {examples.length > 0 && (
        <>
          <h2>Examples</h2>
          <div className="pst-pick">
            {examples.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => {
                  store.getState().load(structuredClone(l));
                  onClose();
                }}
              >
                <strong>{l.meta.title.ka || l.meta.title.en || l.id}</strong>
                <span className="small muted">
                  {l.interaction.type.replace("_", " ")}, {l.meta.level}
                </span>
              </button>
            ))}
          </div>
        </>
      )}
    </Dialog>
  );
}

function NewDialog({ onClose }: { onClose: () => void }) {
  const { store, adapters, templates } = useEnv();
  const [stored, setStored] = useState<Template[]>([]);
  useEffect(() => {
    void adapters.storage.listTemplates?.().then(setStored, () => undefined);
  }, [adapters]);
  const all = [...templates, ...stored.filter((t) => !templates.some((x) => x.id === t.id))];
  const lesson = store.getState().doc;
  return (
    <Dialog title="New lesson" onClose={onClose}>
      <div className="pst-pick">
        <button
          type="button"
          onClick={() => {
            store.getState().load(blankLesson());
            onClose();
          }}
        >
          <strong>Blank lesson</strong>
          <span className="small muted">A passer, the child's player and one opponent.</span>
        </button>
        {all.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => {
              store.getState().load(lessonFromTemplate(t));
              onClose();
            }}
          >
            <strong>{t.name.ka || t.name.en}</strong>
            <span className="small muted">{t.description?.en ?? t.description?.ka ?? `${t.interaction.type.replace("_", " ")} template`}</span>
          </button>
        ))}
      </div>
      {adapters.storage.saveTemplate && (
        <>
          <h2>Save the current lesson as a template</h2>
          <p className="small muted">Keeps its scene, task and rules so you can start new lessons from it.</p>
          <button
            type="button"
            className="pst-btn"
            onClick={async () => {
              const name = lesson.meta.title.ka || lesson.meta.title.en || lesson.id;
              await adapters.storage.saveTemplate!(templateFromLesson(lesson, `tpl-${lesson.id}`.slice(0, 64), { ka: name, en: lesson.meta.title.en || name }));
              setStored(await adapters.storage.listTemplates!());
            }}
          >
            Save as template
          </button>
        </>
      )}
    </Dialog>
  );
}


/** ◀ 3 / 50 ▶: the files opened together. Changes are saved before moving on. */
function PackStrip() {
  const { store, adapters } = useEnv();
  const pack = useStudio((s) => s.pack);
  const id = useStudio((s) => s.doc.id);
  const at = pack.indexOf(id);
  if (pack.length < 2) return null;
  const go = async (to: number) => {
    const next = pack[to];
    if (!next) return;
    const s = store.getState();
    try {
      if (isDirty(s)) await adapters.storage.save(s.doc);
      s.load(await adapters.storage.load(next));
    } catch (e) {
      s.load(s.doc, { notes: [`Could not open ${next}: ${(e as Error).message}`] });
    }
  };
  return (
    <nav className="pst-pack" aria-label="Opened files" data-pst="pack">
      <button type="button" className="pst-btn sm" aria-label="Previous file" disabled={at <= 0} onClick={() => void go(at - 1)}>
        ◀
      </button>
      <select aria-label="File" value={at < 0 ? "" : id} onChange={(e) => void go(pack.indexOf(e.target.value))}>
        {at < 0 && <option value="">{id}</option>}
        {pack.map((p, i) => (
          <option key={p} value={p}>
            {i + 1} / {pack.length} · {p}
          </option>
        ))}
      </select>
      <button type="button" className="pst-btn sm" aria-label="Next file" disabled={at === pack.length - 1} onClick={() => void go(at + 1)}>
        ▶
      </button>
    </nav>
  );
}

/** Stage 1 | Stage 2 | + | Finale. A story lesson has up to five stages and an optional finale. */
function StageStrip() {
  const { store } = useEnv();
  const doc = useStudio((s) => s.doc);
  const stage = useStudio((s) => s.stage);
  const mode = useStudio((s) => s.mode);
  const key = useStudio((s) => s.scriptKey);
  const st = store.getState;
  const n = 1 + (doc.stages?.length ?? 0);
  const onFinale = mode === "endings" && key === "finale";
  return (
    <nav className="pst-stages" aria-label="Stages" data-pst="stages">
      {Array.from({ length: n }, (_, k) => (
        <button
          key={k}
          type="button"
          className="pst-tab"
          aria-selected={stage === k && !onFinale}
          title={k === 0 ? "Stage 1: the lesson's first task" : `Stage ${k + 1} (${doc.stages![k - 1]!.id}): starts where stage ${k} ends`}
          onClick={() => {
            st().setStage(k);
            if (onFinale) st().setScriptKey("success");
          }}
          onDoubleClick={() => {
            if (k === 0) return;
            const id = prompt("Stage name (lowercase letters, numbers, dashes)", doc.stages![k - 1]!.id);
            if (id && /^[a-z0-9][a-z0-9-]*$/.test(id)) st().applyDoc((l) => renameStage(l, k, id));
          }}
        >
          {k + 1}
        </button>
      ))}
      {n < MAX_STAGES && (
        <button
          type="button"
          className="pst-tab"
          title="Add a stage: the story continues from where the last stage's success ending finishes"
          onClick={() => {
            st().applyDoc(addStage);
            st().setStage(n);
            st().setMode("task");
          }}
        >
          +
        </button>
      )}
      <button
        type="button"
        className="pst-tab"
        aria-selected={onFinale}
        title="Finale: plays after the last stage is solved"
        onClick={() => {
          st().setStage(n - 1);
          st().setMode("endings");
          st().setScriptKey("finale");
        }}
      >
        Finale{doc.finale ? " ★" : ""}
      </button>
      {stage > 0 && (
        <button
          type="button"
          className="pst-tab"
          title={`Remove stage ${stage + 1}`}
          onClick={() => {
            if (!confirm(`Remove stage ${stage + 1}?`)) return;
            const k = stage;
            st().applyDoc((l) => removeStage(l, k));
            st().setStage(k - 1);
          }}
        >
          ✕
        </button>
      )}
    </nav>
  );
}
