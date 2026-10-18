import { useEffect, useRef, useState } from "react";
import type { LessonSummary, Template } from "@pss/schema";
import { useDerived, useEnv, useStudio } from "../context";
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
  const { store, onExport } = useEnv();
  const lesson = useStudio((s) => s.lesson);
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

  const onImport = async (f: File) => {
    try {
      const raw = JSON.parse(await f.text());
      if (raw && typeof raw === "object" && "solutionIntent" in raw) {
        st().load(st().lesson, { notes: ["This is an AI scenario spec. Specs are turned into lessons by the AI intake (M6); import a lesson JSON for now."] });
        return;
      }
      const doc = Array.isArray(raw) ? raw[0] : raw && typeof raw === "object" && "lessons" in raw ? (raw as { lessons: unknown[] }).lessons[0] : raw;
      const r = importLesson(doc);
      st().load(r.lesson, { notes: Array.isArray(raw) || (raw && typeof raw === "object" && "lessons" in raw) ? ["Opened the first lesson of the pack.", ...r.notes] : r.notes });
    } catch (e) {
      st().load(st().lesson, { notes: [`Could not open ${f.name}: ${(e as Error).message}`] });
    }
  };

  return (
    <header className="pst-top">
      <span className="pst-title" title={lesson.id}>
        {title}
      </span>
      <nav className="pst-tabs" role="tablist" aria-label="Studio mode">
        {MODES.map((m) => (
          <button key={m.mode} type="button" role="tab" className="pst-tab" aria-selected={mode === m.mode} onClick={() => st().setMode(m.mode)}>
            {m.label}
          </button>
        ))}
      </nav>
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
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onImport(f);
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
        title={blocked ? "Fix the problems in the checker first" : "Download the lesson JSON for SteadyBall"}
        onClick={() => {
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
  const lesson = store.getState().lesson;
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
