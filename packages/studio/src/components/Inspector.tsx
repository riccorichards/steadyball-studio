import type { Report, CheckIssue } from "@pss/checker";
import { formatPath, type Lesson } from "@pss/schema";
import { useDerived, useEnv, useStudio } from "../context";
import { patchAt, removePlayer, setScript, updatePlayer } from "../lessonOps";
import type { Mode, Selection, StudioState } from "../store";
import { toBlocks, toScript, type Block, type Primitive } from "../timeline";
import { NumberField, PlayerSelect } from "./fields";
import { blockLabel, useBlocks } from "./Timeline";

export function Inspector() {
  const selection = useStudio((s) => s.selection);
  const mode = useStudio((s) => s.mode);
  if (selection?.kind === "player" && mode === "scene") return <PlayerInspector id={selection.id} />;
  if (selection?.kind === "block" && (mode === "intro" || mode === "endings")) return <BlockInspector id={selection.id} />;
  return null;
}

function PlayerInspector({ id }: { id: string }) {
  const { store } = useEnv();
  const lesson = useStudio((s) => s.lesson);
  const p = lesson.scene.players.find((q) => q.id === id);
  const st = store.getState;
  if (!p) return null;
  const set = (patch: Parameters<typeof updatePlayer>[2]) => st().apply((l) => updatePlayer(l, id, patch));
  return (
    <div className="pst-card" data-pst="inspector">
      <div className="pst-card-head">
        <span className={`pst-chip ${p.isGK ? `gk-${p.team}` : p.team}`}>{p.number}</span>
        <strong>{p.team === "home" ? "Our player" : "Opponent"}</strong>
      </div>
      <div className="pst-grid2">
        <NumberField label="Shirt" value={p.number} step={1} min={1} max={99} onChange={(v) => v && v >= 1 && v <= 99 && set({ number: Math.round(v) })} />
        <label>
          Role
          <input defaultValue={p.role ?? ""} key={`${id}-role`} maxLength={12} placeholder="CB, RCM…" onBlur={(e) => set({ role: e.target.value.trim() || undefined })} />
        </label>
        <NumberField label="Facing" unit="°" step={5} value={Math.round(p.facing)} onChange={(v) => v !== undefined && set({ facing: v })} />
        <label>
          Team
          <select value={p.team} onChange={(e) => set({ team: e.target.value as "home" | "away" })}>
            <option value="home">Ours</option>
            <option value="away">Opponent</option>
          </select>
        </label>
      </div>
      <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)" }}>
        <input type="checkbox" checked={!!p.isGK} onChange={(e) => set({ isGK: e.target.checked || undefined })} />
        Goalkeeper
      </label>
      {p.team === "home" && (
        <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)" }}>
          <input type="checkbox" checked={!!p.highlight} onChange={(e) => set({ highlight: e.target.checked || undefined })} />
          This is the child's player
        </label>
      )}
      <div className="pst-row" style={{ justifyContent: "space-between" }}>
        <button type="button" className="pst-btn sm" onClick={() => st().apply((l) => ({ ...l, scene: { ...l.scene, ball: { holder: id } } }))}>
          Give the ball
        </button>
        <button
          type="button"
          className="pst-btn sm danger"
          onClick={() => {
            st().apply((l) => removePlayer(l, id));
            st().select(null);
          }}
        >
          Remove
        </button>
      </div>
    </div>
  );
}

function BlockInspector({ id }: { id: string }) {
  const { store } = useEnv();
  const lesson = useStudio((s) => s.lesson);
  const { key, blocks } = useBlocks();
  const b = blocks.find((x) => x.id === id);
  const st = store.getState;
  if (!b) return null;
  const update = (step: Primitive, start = b.start) => st().apply((l) => setScript(l, key, toScript(blocks.map((x) => (x.id === id ? ({ ...x, step, start } as Block) : x)))));
  const remove = () => {
    st().apply((l) => setScript(l, key, toScript(blocks.filter((x) => x.id !== id))));
    st().select(null);
  };
  const s = b.step;
  return (
    <div className="pst-card" data-pst="inspector">
      <div className="pst-card-head">
        <strong>{blockLabel(b, lesson)}</strong>
      </div>
      <div className="pst-grid2">
        <NumberField label="Starts at" unit="ms" step={50} value={b.start} onChange={(v) => v !== undefined && update(s, Math.max(0, v))} />
        {"ms" in s && s.kind !== "play_answer" && <NumberField label="Takes" unit="ms" step={50} value={s.ms} onChange={(v) => v && update({ ...s, ms: Math.max(50, Math.round(v)) } as Primitive)} />}
      </div>
      {s.kind === "pass" && (
        <>
          <PlayerSelect lesson={lesson} label="From" value={s.from} onChange={(v) => update({ ...s, from: v })} />
          <PlayerSelect lesson={lesson} label="To" value={typeof s.to === "string" ? s.to : undefined} onChange={(v) => update({ ...s, to: v })} />
          <PlayerSelect lesson={lesson} label="Cut out by" team="away" value={s.interceptedBy ?? "_none"} extra={[{ value: "_none", label: "Nobody" }]} onChange={(v) => update(v === "_none" ? (({ interceptedBy: _i, ...rest }) => rest)(s) : { ...s, interceptedBy: v })} />
          <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)" }}>
            <input type="checkbox" checked={!!s.lofted} onChange={(e) => update(e.target.checked ? { ...s, lofted: true } : (({ lofted: _l, ...rest }) => rest)(s))} />
            Lofted
          </label>
        </>
      )}
      {s.kind === "shoot" && (
        <label>
          Result
          <select value={s.result} onChange={(e) => update({ ...s, result: e.target.value as typeof s.result })}>
            <option value="goal">Goal</option>
            <option value="save">Saved</option>
            <option value="wide">Wide</option>
          </select>
        </label>
      )}
      {s.kind === "rush" && <PlayerSelect lesson={lesson} label="Presses" value={s.at} onChange={(v) => update({ ...s, at: v })} />}
      {s.kind === "move" && (
        <label>
          Faces
          <select value={s.face === undefined ? "_run" : String(s.face)} onChange={(e) => update(e.target.value === "_run" ? (({ face: _f, ...rest }) => rest)(s) : { ...s, face: e.target.value === "ball" ? "ball" : Number(e.target.value) })}>
            <option value="_run">Where they run</option>
            <option value="ball">The ball</option>
            <option value="0">Opponent goal</option>
            <option value="180">Own goal</option>
          </select>
        </label>
      )}
      <div className="pst-row" style={{ justifyContent: "flex-end" }}>
        <button type="button" className="pst-btn sm danger" onClick={remove}>
          Delete
        </button>
      </div>
    </div>
  );
}

/** Where an issue lives in the editor. */
export function navigateTo(issue: CheckIssue, lesson: Lesson, s: StudioState) {
  const p = issue.path;
  const go = (mode: Mode, sel: Selection = null) => {
    s.setMode(mode);
    s.select(sel);
  };
  if (issue.check === "camera-scale" || issue.check === "camera-crop") return go("scene");
  if (p[0] === "scene" && p[1] === "players" && typeof p[2] === "number") return go("scene", { kind: "player", id: lesson.scene.players[p[2]]?.id ?? "" });
  if (p[0] === "scene") return go("scene");
  if (p[0] === "rules" && typeof p[1] === "number") return go("task", { kind: "rule", index: p[1] });
  if (p[0] === "solution" || p[0] === "interaction" || p[0] === "rules") return go("task");
  if (p[0] === "text" || p[0] === "meta") return go("text");
  if (p[0] === "intro") return go("intro");
  if (p[0] === "outcomes") {
    go("endings");
    if (p[1] === "success") s.setScriptKey("success");
    else if (p[1] === "fail") s.setScriptKey(typeof p[2] === "string" && p[2] !== "default" ? `fail:${p[2]}` : "fail");
    return;
  }
  return go("task");
}

const CHECK_NAMES: Record<string, string> = {
  schema: "Format",
  geometry: "Geometry",
  "start-must-fail": "No task",
  "solution-must-pass": "Solution",
  jitter: "Finger test",
  "half-valid-zone": "Misleading zone",
  "valid-region-size": "Small target",
  "player-overlap": "Overlap",
  "off-pitch": "Off the pitch",
  "camera-crop": "Camera",
  "camera-scale": "Camera zoom",
  "text-present": "Missing text",
  "text-length": "Long text",
  "touch-targets": "Touch",
  determinism: "Replay",
  "level-fit": "Level",
  "behaviour-overlap": "Behaviour",
};

export function CheckerPanel() {
  const { store } = useEnv();
  const lesson = useStudio((s) => s.lesson);
  const { report, checking } = useDerived();
  const st = store.getState;
  const r: Report | null = report;
  return (
    <div data-pst="checker">
      <h2>Checker {checking && <span className="small muted">checking…</span>}</h2>
      {!r ? (
        <p className="muted">Checking…</p>
      ) : (
        <>
          <div className={`pst-ready ${r.ok ? "ok" : "bad"}`}>{r.ok ? "Ready to export" : `${r.errors.length} problem${r.errors.length === 1 ? "" : "s"} to fix before export`}</div>
          {r.verdicts?.solution && <p className="small muted">Your solution: {r.verdicts.solution.result}{r.pxPerM ? ` · ${r.pxPerM.toFixed(1)} px/m` : ""}</p>}
          {[...r.errors, ...r.warnings].map((i, k) => (
            <div key={k}>
              <button type="button" className="pst-issue" onClick={() => navigateTo(i, lesson, st())} title={formatPath(i.path)}>
                <i style={{ background: i.severity === "error" ? "var(--bad)" : "var(--warn)" }} />
                <span>
                  <strong className="small">{CHECK_NAMES[i.check] ?? i.check}</strong>
                  <br />
                  {i.message}
                  {i.fix && <span className="small muted"><br />{i.fix.message}</span>}
                </span>
              </button>
              {i.fix?.patch && (
                <div style={{ paddingLeft: 26, marginBottom: 6 }}>
                  <button type="button" className="pst-btn sm" onClick={() => st().apply((l) => patchAt(l, i.fix!.patch!.path, i.fix!.patch!.value))}>
                    Apply fix
                  </button>
                </div>
              )}
            </div>
          ))}
          {r.errors.length === 0 && r.warnings.length === 0 && <p className="muted small">No warnings either.</p>}
        </>
      )}
    </div>
  );
}

export { toBlocks };
