import { cameraPxPerM, listStaticLandmarks, MIN_PX_PER_M_DRAG, MIN_PX_PER_M_TAP, type P } from "@pss/geometry";
import type { InteractionType, Lesson, Script } from "@pss/schema";
import { useDerived, useEnv, useStudio } from "../context";
import {
  addRule,
  cameraAround,
  setBall,
  setCamera,
  setInteractionType,
  setMeta,
  setScript,
  setSolution,
  setText,
  setTolerance,
  toggleTouchable,
  type TextField,
} from "../lessonOps";
import { rulesFor } from "../ruleForms";
import { NumberField, Section, TextArea } from "./fields";
import { RuleCard } from "./RuleCard";

const INTERACTIONS: Array<{ type: InteractionType; label: string; hint: string }> = [
  { type: "drag", label: "Move a player", hint: "The child drags one or more players (and can turn their body)." },
  { type: "path", label: "Draw a run", hint: "The child draws a run with a finger; the pass can be timed during the run." },
  { type: "pass_sequence", label: "Tap the passes", hint: "The child taps players in order to pass the ball." },
  { type: "choose", label: "Choose a spot", hint: "The child picks one of 2–4 marked spots." },
  { type: "tap_target", label: "Tap the answer", hint: "The child taps the player or space that matters." },
];

const chipClass = (p: Lesson["scene"]["players"][number]) => (p.isGK ? `gk-${p.team}` : p.team);

// ── Scene ───────────────────────────────────────────────────

export function ScenePanel() {
  const { store } = useEnv();
  const lesson = useStudio((s) => s.lesson);
  const tool = useStudio((s) => s.tool);
  const selection = useStudio((s) => s.selection);
  const snap = useStudio((s) => s.snap);
  const overlays = useStudio((s) => s.overlays);
  const st = store.getState;
  const addTool = (team: "home" | "away", isGK = false) => st().setTool(tool?.kind === "add" && tool.team === team && !!tool.isGK === isGK ? null : { kind: "add", team, ...(isGK ? { isGK } : {}) });
  const isAdd = (team: string, gk = false) => tool?.kind === "add" && tool.team === team && !!tool.isGK === gk;
  const px = cameraPxPerM(lesson.scene.camera.focus);
  const need = lesson.interaction.type === "drag" || lesson.interaction.type === "path" ? MIN_PX_PER_M_DRAG : MIN_PX_PER_M_TAP;
  const holder = "holder" in lesson.scene.ball ? lesson.scene.ball.holder : "";
  const dynamic = [
    { id: "offsideLine.away", label: "Offside line" },
    { id: "betweenTheLines.away", label: "Between the lines" },
    { id: "spaceBehind.away", label: "Space behind the line" },
    ...lesson.scene.players.filter((p) => p.team === "away" && !p.isGK).map((p) => ({ id: `coverShadow(${p.id})`, label: `Cover shadow of #${p.number}` })),
  ];
  const groups = ["thirds", "lanes", "channels", "zones", "box"] as const;
  const statics = listStaticLandmarks();

  return (
    <div>
      <Section title="Add players" right={<label style={{ display: "flex", gap: 6, alignItems: "center" }}><input type="checkbox" checked={snap} onChange={(e) => st().setSnap(e.target.checked)} />Snap</label>}>
        <div className="pst-grid2">
          <button type="button" className={`pst-btn${isAdd("home") ? " on" : ""}`} onClick={() => addTool("home")}>
            + Our player
          </button>
          <button type="button" className={`pst-btn${isAdd("away") ? " on" : ""}`} onClick={() => addTool("away")}>
            + Opponent
          </button>
          <button type="button" className={`pst-btn${isAdd("home", true) ? " on" : ""}`} onClick={() => addTool("home", true)}>
            + Our keeper
          </button>
          <button type="button" className={`pst-btn${isAdd("away", true) ? " on" : ""}`} onClick={() => addTool("away", true)}>
            + Their keeper
          </button>
        </div>
        <p className="small muted">{tool?.kind === "add" ? "Click the pitch to place. Hold Alt to place without snapping. Esc to stop." : "Drag players to move them; drag the yellow handle to turn them."}</p>
      </Section>

      <Section title={`Players (${lesson.scene.players.length})`}>
        <ul className="pst-list">
          {lesson.scene.players.map((p) => (
            <li key={p.id}>
              <button type="button" className={`pst-item${selection?.kind === "player" && selection.id === p.id ? " sel" : ""}`} onClick={() => st().select({ kind: "player", id: p.id })}>
                <span className={`pst-chip ${chipClass(p)}`}>{p.number}</span>
                <span style={{ flex: 1 }}>
                  {p.team === "home" ? "Our" : "Their"} {p.isGK ? "keeper" : p.role ?? "player"}
                  {p.highlight ? " · the child" : ""}
                </span>
                {holder === p.id && <span className="small muted">ball</span>}
              </button>
            </li>
          ))}
        </ul>
        <label>
          Ball with
          <select value={holder} onChange={(e) => st().apply((l) => setBall(l, { holder: e.target.value }))}>
            {lesson.scene.players.map((p) => (
              <option key={p.id} value={p.id}>
                {p.team === "home" ? "Our" : "Their"} #{p.number}
              </option>
            ))}
          </select>
        </label>
      </Section>

      <Section title="Phone camera">
        <p className="small" style={{ color: px >= need ? "var(--ok)" : "var(--bad)" }}>
          {px.toFixed(1)} px per metre on a small phone (needs {need}+ for this task)
        </p>
        <div className="pst-grid2">
          <button type="button" className={`pst-btn${tool?.kind === "camera" ? " on" : ""}`} onClick={() => st().setTool(tool?.kind === "camera" ? null : { kind: "camera" })}>
            Draw camera
          </button>
          <button
            type="button"
            className="pst-btn"
            onClick={() => {
              const pts: P[] = lesson.scene.players.map((p) => p.at).filter((a): a is P => "x" in a);
              Object.values(lesson.solution.moves ?? {}).forEach((m) => m.at && pts.push(m.at));
              st().apply((l) => setCamera(l, cameraAround(pts)));
            }}
          >
            Fit to players
          </button>
        </div>
      </Section>

      <Section title="Show on the pitch">
        {dynamic.map((o) => (
          <label key={o.id} style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)" }}>
            <input type="checkbox" checked={overlays.includes(o.id)} onChange={() => st().toggleOverlay(o.id)} />
            {o.label}
          </label>
        ))}
        <details>
          <summary className="small muted" style={{ cursor: "pointer" }}>
            Pitch areas
          </summary>
          {groups.map((g) => (
            <div key={g} style={{ display: "grid", gap: 2, marginTop: 6 }}>
              {statics
                .filter((s) => s.group === g && !s.id.endsWith(".own"))
                .slice(0, g === "zones" ? 18 : 12)
                .map((s) => (
                  <label key={s.id} style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)" }}>
                    <input type="checkbox" checked={overlays.includes(s.id)} onChange={() => st().toggleOverlay(s.id)} />
                    {s.label}
                  </label>
                ))}
            </div>
          ))}
        </details>
      </Section>
    </div>
  );
}

// ── Intro and endings ───────────────────────────────────────

export function IntroPanel() {
  return (
    <div>
      <Section title="Intro">
        <p className="muted">What happens before the action freezes. Keep it short: about 1.5 seconds.</p>
        <ol className="small muted" style={{ paddingLeft: 18, margin: 0, display: "grid", gap: 4 }}>
          <li>Press Record, then drag players on the pitch while the clock runs.</li>
          <li>Press Stop. Each drag becomes a move or a curved run.</li>
          <li>Add passes, shots and presses from the timeline bar.</li>
          <li>Drag blocks to retime them; drag their right edge to make them longer.</li>
        </ol>
      </Section>
    </div>
  );
}

export function EndingsPanel() {
  const { store } = useEnv();
  const lesson = useStudio((s) => s.lesson);
  const key = useStudio((s) => s.scriptKey);
  const st = store.getState;
  const fail = lesson.outcomes.fail;
  const single = "steps" in fail && Array.isArray((fail as Script).steps);
  const perKey = single ? {} : (fail as Record<string, Script>);
  const keys = [...new Set(lesson.rules.map((r) => r.failKey))];
  const away = lesson.scene.players.filter((p) => p.team === "away");

  return (
    <div>
      <Section title="Which ending">
        <ul className="pst-list">
          <li>
            <button type="button" className={`pst-item${key === "success" ? " sel" : ""}`} onClick={() => st().setScriptKey("success")}>
              <span className="pst-chip" style={{ background: "var(--ok)", color: "#0a1b2e" }}>✓</span>
              Success
            </button>
          </li>
          <li>
            <button type="button" className={`pst-item${key === "fail" ? " sel" : ""}`} onClick={() => st().setScriptKey("fail")}>
              <span className="pst-chip" style={{ background: "var(--bad)" }}>✕</span>
              Any wrong answer
            </button>
          </li>
          {keys.map((k) => (
            <li key={k}>
              <button type="button" className={`pst-item${key === `fail:${k}` ? " sel" : ""}`} onClick={() => st().setScriptKey(`fail:${k}`)}>
                <span className="pst-chip" style={{ background: perKey[k] ? "var(--bad)" : "var(--line)" }}>✕</span>
                <span style={{ flex: 1 }}>Wrong: {k}</span>
                {!perKey[k] && <span className="small muted">uses “any”</span>}
              </button>
            </li>
          ))}
        </ul>
        {key.startsWith("fail:") && !perKey[key.slice(5)] && (
          <button type="button" className="pst-btn" onClick={() => st().apply((l) => setScript(l, key as `fail:${string}`, { mode: "sequential", steps: [{ kind: "play_answer" }] }))}>
            Give “{key.slice(5)}” its own ending
          </button>
        )}
        <p className="small muted">The child's answer replays first when the ending has the “Child's answer” block. Success starts from the stored solution.</p>
      </Section>

      <Section title="Opponents react">
        {away.length === 0 && <p className="muted">No opponents in the scene.</p>}
        {away.map((p) => {
          const b = p.behaviour ?? { kind: "static" as const };
          const set = (behaviour: NonNullable<typeof p.behaviour> | undefined) =>
            st().apply((l) => ({ ...l, scene: { ...l.scene, players: l.scene.players.map((q) => (q.id === p.id ? (behaviour ? { ...q, behaviour } : (({ behaviour: _b, ...rest }) => rest)(q)) : q)) } }));
          const homeIds = lesson.scene.players.filter((q) => q.team === "home");
          return (
            <div key={p.id} className="pst-card">
              <div className="pst-card-head">
                <span className={`pst-chip ${chipClass(p)}`}>{p.number}</span>
                <strong>{p.role ?? "Opponent"}</strong>
              </div>
              <select
                value={b.kind}
                onChange={(e) => {
                  const k = e.target.value;
                  const target = homeIds.find((q) => q.highlight)?.id ?? homeIds[0]?.id ?? p.id;
                  if (k === "static") set(undefined);
                  else if (k === "follow") set({ kind: "follow", target, gapM: 2 });
                  else if (k === "press") set({ kind: "press", target, speedMps: 5 });
                  else if (k === "holdLine") set({ kind: "holdLine", withIds: away.filter((q) => q.id !== p.id && !q.isGK).map((q) => q.id).slice(0, 3).concat(away.length < 2 ? [p.id] : []) });
                  else if (k === "cover") set({ kind: "cover", zone: "thirds.final" });
                }}
              >
                <option value="static">Stays still</option>
                <option value="follow">Follows a player</option>
                <option value="press">Presses a player</option>
                <option value="holdLine">Holds the line</option>
                <option value="cover">Covers a zone</option>
              </select>
              {(b.kind === "follow" || b.kind === "press") && (
                <select value={b.target} onChange={(e) => set({ ...b, target: e.target.value })}>
                  {homeIds.map((q) => (
                    <option key={q.id} value={q.id}>
                      Our #{q.number}
                    </option>
                  ))}
                </select>
              )}
            </div>
          );
        })}
      </Section>
    </div>
  );
}

// ── Task ────────────────────────────────────────────────────

export function TaskPanel() {
  const { store } = useEnv();
  const lesson = useStudio((s) => s.lesson);
  const tool = useStudio((s) => s.tool);
  const d = useDerived();
  const st = store.getState;
  const it = lesson.interaction;
  const home = lesson.scene.players.filter((p) => p.team === "home");
  const palette = rulesFor(it.type);
  const heat = d.report?.heatmaps ? Object.values(d.report.heatmaps)[0] : undefined;

  return (
    <div>
      <Section title="What the child does">
        <select value={it.type} onChange={(e) => st().apply((l) => setInteractionType(l, e.target.value as InteractionType))} aria-label="Interaction">
          {INTERACTIONS.map((i) => (
            <option key={i.type} value={i.type}>
              {i.label}
            </option>
          ))}
        </select>
        <p className="small muted">{INTERACTIONS.find((i) => i.type === it.type)?.hint}</p>
        {(it.type === "drag" || it.type === "path" || it.type === "pass_sequence") && (
          <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 4 }}>
            <legend className="small muted">{it.type === "pass_sequence" ? "Players who can receive" : "Players the child can move"}</legend>
            {home.map((p) => (
              <label key={p.id} style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)" }}>
                <input type="checkbox" checked={it.who.includes(p.id)} onChange={() => st().apply((l) => toggleTouchable(l, p.id))} />
                <span className={`pst-chip ${chipClass(p)}`}>{p.number}</span>
                {p.role ?? "player"}
              </label>
            ))}
          </fieldset>
        )}
        {it.type === "drag" && (
          <>
            <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)" }}>
              <input type="checkbox" checked={!!it.allowRotate} onChange={(e) => st().apply((l) => ({ ...l, interaction: { ...l.interaction, allowRotate: e.target.checked } }))} />
              The child can turn the player's body
            </label>
            <div className="pst-row">
              <button type="button" className={`pst-btn sm${tool?.kind === "bounds" ? " on" : ""}`} onClick={() => st().setTool(tool?.kind === "bounds" ? null : { kind: "bounds" })}>
                Draw where drops are allowed
              </button>
              {it.bounds && (
                <button type="button" className="pst-btn sm" onClick={() => st().apply((l) => ({ ...l, interaction: (({ bounds: _b, ...rest }) => rest)(l.interaction) }))}>
                  Allow anywhere
                </button>
              )}
            </div>
          </>
        )}
        {it.type === "path" && (
          <div className="pst-grid2">
            <NumberField label="Pass after" unit="m" value={it.path?.passAfterM} onChange={(v) => st().apply((l) => ({ ...l, interaction: { ...l.interaction, path: { ...l.interaction.path, ...(v === undefined ? {} : { passAfterM: v }) } } }))} />
            <NumberField label="Longest run" unit="m" value={it.path?.maxLengthM} placeholder={45} onChange={(v) => st().apply((l) => ({ ...l, interaction: { ...l.interaction, path: { ...l.interaction.path, ...(v === undefined ? {} : { maxLengthM: v }) } } }))} />
          </div>
        )}
        {it.type === "choose" && (
          <div className="pst-row">
            <button type="button" className={`pst-btn sm${tool?.kind === "option" ? " on" : ""}`} onClick={() => st().setTool(tool?.kind === "option" ? null : { kind: "option" })}>
              Place spots ({it.options?.length ?? 0}/4)
            </button>
            <button type="button" className="pst-btn sm" disabled={(it.options?.length ?? 0) <= 2} onClick={() => st().apply((l) => ({ ...l, interaction: { ...l.interaction, options: (l.interaction.options ?? []).slice(0, -1) } }))}>
              Remove last
            </button>
          </div>
        )}
      </Section>

      <Section title="Demonstrate the answer">
        <p className="small muted">
          {it.type === "drag"
            ? "Drag the highlighted players to the ideal spot on the pitch."
            : it.type === "path"
              ? "Draw the ideal run on the pitch, starting anywhere; it always starts at the runner."
              : it.type === "pass_sequence"
                ? "Tap the players in the order the ball should go."
                : it.type === "choose"
                  ? "Tap the right spot."
                  : "Tap the right player (or space)."}
        </p>
        {it.type === "pass_sequence" && (
          <button type="button" className="pst-btn sm" onClick={() => st().apply((l) => setSolution(l, { sequence: d.freeze?.ball.holder ? [d.freeze.ball.holder] : [] }))}>
            Start the passes again
          </button>
        )}
        <label>
          Forgiveness: {lesson.solution.tolerance.radiusM.toFixed(1)} m
          <input type="range" min={1} max={3} step={0.1} value={lesson.solution.tolerance.radiusM} onChange={(e) => st().apply((l) => setTolerance(l, Number(e.target.value), l.solution.tolerance.facingDeg), { live: true })} onPointerDown={() => st().beginGesture()} />
        </label>
        {heat && (
          <p className="small">
            <span style={{ color: "#3ddc97" }}>■</span> correct <span style={{ color: "#ffb020" }}>■</span> almost <span style={{ color: "#ff6b6b" }}>■</span> wrong · safe area radius {heat.correctRadiusM.toFixed(1)} m
          </p>
        )}
      </Section>

      <Section
        title={`Rules (${lesson.rules.length})`}
        right={
          <select
            value=""
            onChange={(e) => {
              if (!e.target.value) return;
              const type = e.target.value as Lesson["rules"][number]["type"];
              st().apply((l) => addRule(l, type));
              st().select({ kind: "rule", index: lesson.rules.length });
            }}
            aria-label="Add a rule"
          >
            <option value="">+ Add rule</option>
            {palette.map((s) => (
              <option key={s.type} value={s.type}>
                {s.label}
              </option>
            ))}
          </select>
        }
      >
        <p className="small muted">All “must” rules have to pass. The first failing rule picks the message the child sees.</p>
        {lesson.rules.map((_, i) => (
          <RuleCard key={i} index={i} />
        ))}
      </Section>
    </div>
  );
}

// ── Texts and details ───────────────────────────────────────

export function TextPanel() {
  const { store } = useEnv();
  const lesson = useStudio((s) => s.lesson);
  const st = store.getState;
  const t = lesson.text;
  const keys = [...new Set(lesson.rules.map((r) => r.failKey))];
  const field = (f: TextField, label: string, value: Record<string, string> | undefined, max?: number) => (
    <div className="pst-grid2" key={f}>
      <TextArea label={`${label} (ქართ.)`} lang="ka" value={value?.ka ?? ""} onChange={(v) => st().apply((l) => setText(l, f, "ka", v))} {...(max ? { max } : {})} />
      <TextArea label={`${label} (English)`} lang="en" value={value?.en ?? ""} onChange={(v) => st().apply((l) => setText(l, f, "en", v))} {...(max ? { max } : {})} />
    </div>
  );
  return (
    <div>
      <Section title="What the child reads">
        <p className="small muted">Georgian is required. One short sentence for the task. Fail messages say what went wrong in football words.</p>
        {field("banner", "Task", t.banner, 60)}
        {field("hint", "Hint", t.hint)}
        {keys.map((k) => field(`fail:${k}`, `Wrong: ${k}`, t.fail[k], 90))}
        {field("almost", "Almost", t.almost, 90)}
        {field("success", "Success", t.success)}
        {field("lessonLine", "Lesson line", t.lessonLine)}
      </Section>
      <Section title="Lesson details">
        {field("title", "Title", lesson.meta.title)}
        <div className="pst-grid2">
          <label>
            Topic
            <input defaultValue={lesson.meta.topic} key={lesson.meta.topic} onBlur={(e) => /^[a-z0-9][a-z0-9-]*$/.test(e.target.value) && st().apply((l) => setMeta(l, { topic: e.target.value }))} />
          </label>
          <label>
            Level
            <select value={lesson.meta.level} onChange={(e) => st().apply((l) => setMeta(l, { level: e.target.value as Lesson["meta"]["level"] }))}>
              <option value="recognize">Recognize</option>
              <option value="decide">Decide</option>
              <option value="execute">Execute</option>
              <option value="defend">Defend</option>
              <option value="game-speed">Game speed</option>
            </select>
          </label>
          <label>
            Ages
            <select value={lesson.meta.ageBand} onChange={(e) => st().apply((l) => setMeta(l, { ageBand: e.target.value as Lesson["meta"]["ageBand"] }))}>
              <option value="9-10">9–10</option>
              <option value="11-13">11–13</option>
            </select>
          </label>
          <NumberField label="Difficulty (1–50)" value={lesson.meta.difficulty} step={1} min={1} max={50} onChange={(v) => v && st().apply((l) => setMeta(l, { difficulty: Math.min(50, Math.max(1, Math.round(v))) }))} />
          <NumberField label="XP" value={lesson.rewards.xp} step={5} min={0} onChange={(v) => v !== undefined && st().apply((l) => ({ ...l, rewards: { ...l.rewards, xp: Math.max(0, Math.round(v)) } }))} />
          <NumberField
            label="Time limit"
            unit="s"
            value={lesson.timing?.timeLimitMs ? lesson.timing.timeLimitMs / 1000 : undefined}
            onChange={(v) => st().apply((l) => (v ? { ...l, timing: { ...l.timing, timeLimitMs: Math.round(v * 1000) } } : (({ timing: _t, ...rest }) => rest)(l) as Lesson))}
          />
          <label>
            Status
            <select value={lesson.meta.status} onChange={(e) => st().apply((l) => setMeta(l, { status: e.target.value as Lesson["meta"]["status"] }))}>
              <option value="draft">Draft</option>
              <option value="review">Ready for review</option>
              <option value="approved">Approved</option>
              <option value="archived">Archived</option>
            </select>
          </label>
          <label>
            Lesson id
            <input defaultValue={lesson.id} key={lesson.id} onBlur={(e) => /^[a-z0-9][a-z0-9-]{1,63}$/.test(e.target.value) && st().apply((l) => ({ ...l, id: e.target.value }))} />
          </label>
        </div>
      </Section>
    </div>
  );
}
