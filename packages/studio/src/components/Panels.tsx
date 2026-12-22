import { cameraPxPerM, listStaticLandmarks, MIN_PX_PER_M_DRAG, MIN_PX_PER_M_TAP, type P } from "@pss/geometry";
import type { InteractionType, Lesson, Script } from "@pss/schema";
import { useDerived, useEnv, useStudio } from "../context";
import { carryOut, passRace, raceMarginM, TACKLE_M } from "@pss/sim";
import {
  addHint,
  addRule,
  removeHint,
  updateHint,
  cameraAround,
  setBall,
  setCamera,
  setDribble,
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
import { NumberField, PlayersPick, Section, TextArea, ZoneField } from "./fields";
import { RuleCard } from "./RuleCard";

const INTERACTIONS: Array<{ type: InteractionType; label: string; hint: string }> = [
  { type: "drag", label: "Move a player", hint: "The child drags one or more players (and can turn their body)." },
  { type: "path", label: "Draw a run", hint: "The child draws a run with a finger; the pass can be timed during the run." },
  { type: "pass_sequence", label: "Tap the passes", hint: "The child taps players in order to pass the ball." },
  { type: "choose", label: "Choose a spot", hint: "The child picks one of 2–4 marked spots." },
  { type: "tap_target", label: "Tap the answer", hint: "The child taps the player or space that matters." },
  { type: "dribble", label: "Dribble", hint: "The child draws a carry from the player on the ball; opponents react and can tackle. Then a pass, if you want one." },
  { type: "pass_space", label: "Pass into space", hint: "The child aims a pass at any spot; the first player to get there wins the ball." },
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

  const stage = useStudio((s) => s.stage);
  return (
    <div>
      {stage > 0 && (
        <div className="pst-card" data-pst="stage-note">
          <strong>Stage {stage + 1}</strong>
          <p className="small muted" style={{ margin: 0 }}>
            Players start where stage {stage}'s success ending finishes. To change where they are, edit that ending. Here you set this stage's camera; shirts, roles and behaviours are shared by all stages.
          </p>
        </div>
      )}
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
        <label>
          What our players see (vision cones)
          <select
            value={lesson.scene.vision ?? "attackers"}
            data-pst="vision"
            onChange={(e) => {
              const v = e.target.value as "attackers" | "child" | "none";
              st().apply((l) => ({ ...l, scene: v === "attackers" ? (({ vision: _v, ...rest }) => rest)(l.scene) : { ...l.scene, vision: v } }));
            }}
          >
            <option value="attackers">Every outfield player of ours</option>
            <option value="child">Only the child's player</option>
            <option value="none">None</option>
          </select>
        </label>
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
  const doc = useStudio((s) => s.doc);
  const stage = useStudio((s) => s.stage);
  const last = stage === (doc.stages?.length ?? 0);

  if (key === "finale")
    return (
      <div>
        <Section title="Finale">
          <p className="muted">The cinematic ending after the last stage is solved: the goal, in slow motion, close up.</p>
          <ol className="small muted" style={{ paddingLeft: 18, margin: 0, display: "grid", gap: 4 }}>
            <li>It starts where the last stage's success ending finishes.</li>
            <li>Add a shot, then Slow-mo and a Camera shot from the Director bar.</li>
            <li>The victory card shows when the finale ends.</li>
          </ol>
          <button type="button" className="pst-btn sm" onClick={() => st().setScriptKey("success")}>
            Back to the stage endings
          </button>
        </Section>
      </div>
    );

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
          {last && (
            <li>
              <button type="button" className="pst-item" onClick={() => st().setScriptKey("finale")}>
                <span className="pst-chip" style={{ background: "var(--flood)", color: "#0a1b2e" }}>★</span>
                <span style={{ flex: 1 }}>Finale</span>
                {!doc.finale && <span className="small muted">none yet</span>}
              </button>
            </li>
          )}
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
                  else if (k === "engage") {
                    const carrier = "holder" in lesson.scene.ball && homeIds.some((q) => q.id === (lesson.scene.ball as { holder: string }).holder) ? (lesson.scene.ball as { holder: string }).holder : target;
                    set({ kind: "engage", target: lesson.interaction.type === "dribble" ? (lesson.interaction.who[0] ?? carrier) : carrier });
                  }
                }}
              >
                <option value="static">Stays still</option>
                <option value="follow">Follows a player</option>
                <option value="press">Presses a player</option>
                <option value="holdLine">Holds the line</option>
                <option value="cover">Covers a zone</option>
                <option value="engage">Engages the ball carrier (1v1, 2v1)</option>
              </select>
              {b.kind === "engage" && (
                <>
                  <label>
                    Ball carrier
                    <select value={b.target} onChange={(e) => set({ ...b, target: e.target.value })}>
                      {homeIds.map((q) => (
                        <option key={q.id} value={q.id}>
                          Our #{q.number}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Before engaging, covers the pass to
                    <select value={b.mark ?? ""} onChange={(e) => set(e.target.value ? { ...b, mark: e.target.value } : (({ mark: _m, ...rest }) => rest)(b))}>
                      <option value="">Nobody (holds his position)</option>
                      {homeIds
                        .filter((q) => q.id !== b.target)
                        .map((q) => (
                          <option key={q.id} value={q.id}>
                            Our #{q.number}
                          </option>
                        ))}
                    </select>
                  </label>
                  <div className="pst-grid2">
                    <NumberField label="Engages within" unit="m" step={0.5} min={1} max={20} value={b.engageM} placeholder={7} onChange={(v) => set(v === undefined ? (({ engageM: _e, ...rest }) => rest)(b) : { ...b, engageM: Math.min(20, Math.max(1, v)) })} />
                    <NumberField label="Speed" unit="m/s" step={0.5} min={1} max={8} value={b.speedMps} placeholder={5} onChange={(v) => set(v === undefined ? (({ speedMps: _s, ...rest }) => rest)(b) : { ...b, speedMps: Math.min(8, Math.max(1, v)) })} />
                  </div>
                </>
              )}
              {(b.kind === "follow" || b.kind === "press") && (
                <select value={b.target} onChange={(e) => set({ ...b, target: e.target.value })}>
                  {homeIds.map((q) => (
                    <option key={q.id} value={q.id}>
                      Our #{q.number}
                    </option>
                  ))}
                </select>
              )}
              {(b.kind === "follow" || b.kind === "press") && (
                <NumberField
                  label="Speed"
                  unit="m/s"
                  step={0.5}
                  min={1}
                  max={9}
                  value={b.speedMps}
                  placeholder={7}
                  onChange={(v) => {
                    if (v !== undefined) set({ ...b, speedMps: Math.min(9, Math.max(1, v)) });
                    else if (b.kind === "follow") set((({ speedMps: _s, ...rest }) => rest)(b));
                  }}
                />
              )}
              {b.kind !== "static" && (
                <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)" }} title="Normally opponents react only in the endings">
                  <input type="checkbox" checked={b.when === "always"} onChange={(e) => set(e.target.checked ? { ...b, when: "always" } : (({ when: _w, ...rest }) => rest)(b))} />
                  Also during the intro
                </label>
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
        {(it.type === "drag" || it.type === "path" || it.type === "pass_sequence" || it.type === "pass_space") && (
          <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 4 }}>
            <legend className="small muted">{it.type === "pass_sequence" || it.type === "pass_space" ? "Players who can receive" : "Players the child can move"}</legend>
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
        {it.type === "drag" && (
          <NumberField
            label="Most players the child may move"
            step={1}
            min={1}
            value={it.maxMoves}
            placeholder={it.who.length}
            onChange={(v) => st().apply((l) => ({ ...l, interaction: v ? { ...l.interaction, maxMoves: Math.max(1, Math.round(v)) } : (({ maxMoves: _m, ...rest }) => rest)(l.interaction) }))}
          />
        )}
        {it.type === "pass_space" && (
          <>
            <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)" }}>
              <input type="checkbox" checked={!!it.pass?.lofted} onChange={(e) => st().apply((l) => ({ ...l, interaction: { ...l.interaction, pass: { ...l.interaction.pass, lofted: e.target.checked || undefined } } }))} />
              Lofted pass (over the players in between)
            </label>
            <NumberField label="Longest pass" unit="m" value={it.pass?.maxLengthM} placeholder={45} onChange={(v) => st().apply((l) => ({ ...l, interaction: { ...l.interaction, pass: { ...l.interaction.pass, maxLengthM: v } } }))} />
            <p className="small muted">The ball travels at {it.pass?.lofted ? 13 : 20} m/s. Players react, then run at 7 m/s; defenders take longer to read the pass. The first one to the spot gets the ball.</p>
          </>
        )}
        {it.type === "dribble" && (
          <>
            <label>
              At the end of the carry
              <select value={it.dribble?.release ?? "none"} onChange={(e) => st().apply((l) => setDribble(l, { release: e.target.value as "none" | "player" | "space" }))} data-pst="release">
                <option value="none">Keep the ball (the carry is the answer)</option>
                <option value="player">Pass to a teammate</option>
                <option value="space">Pass into space</option>
              </select>
            </label>
            {it.dribble?.release === "player" && (
              <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 4 }}>
                <legend className="small muted">Teammates the child may pass to</legend>
                {home
                  .filter((p) => p.id !== it.who[0])
                  .map((p) => (
                    <label key={p.id} style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)" }}>
                      <input
                        type="checkbox"
                        checked={(it.dribble?.to ?? []).includes(p.id)}
                        onChange={() =>
                          st().apply((l) => {
                            const cur = l.interaction.dribble?.to ?? [];
                            const to = cur.includes(p.id) ? cur.filter((x) => x !== p.id) : [...cur, p.id];
                            return to.length ? setDribble(l, { to }) : l;
                          })
                        }
                      />
                      <span className={`pst-chip ${chipClass(p)}`}>{p.number}</span>
                      {p.role ?? "player"}
                    </label>
                  ))}
              </fieldset>
            )}
            <div className="pst-grid2">
              <NumberField label="Longest carry" unit="m" value={it.dribble?.maxLengthM} placeholder={25} onChange={(v) => st().apply((l) => setDribble(l, { maxLengthM: v }))} />
              <NumberField label="Speed with the ball" unit="m/s" step={0.5} value={it.dribble?.speedMps} placeholder={5} onChange={(v) => st().apply((l) => setDribble(l, { speedMps: v === undefined ? undefined : Math.min(7, Math.max(2, v)) }))} />
            </div>
            <p className="small muted">Opponents with a behaviour react while the child dribbles. Give the defender <b>Engage</b> (in the player's settings): he covers the pass, steps out when the carrier gets close, then jockeys and tackles if the carrier keeps coming. Anyone within {TACKLE_M} m wins the ball.</p>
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
                  : it.type === "pass_space"
                    ? "Click where the ball should go."
                    : it.type === "dribble"
                      ? it.dribble?.release === "player"
                        ? "Press on the player with the ball and draw the carry. Then click the teammate he passes to."
                        : it.dribble?.release === "space"
                          ? "Press on the player with the ball and draw the carry. Then click where the pass goes."
                          : "Press on the player with the ball and draw the carry."
                    : "Tap the right player (or space)."}
        </p>
        {it.type === "pass_space" && <RaceReadout />}
        {it.type === "dribble" && <CarryReadout />}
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

      {/* The app has its own ladder (hint, arrow, replay) and no reaction time (D24). */}
      {!lesson.app && <HelpLevel />}

      {!lesson.app && <HintLadder />}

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
  const forApp = Boolean(lesson.app);
  // The app's question formats have no rules, only their own wrong text.
  const keys = [...new Set([...lesson.rules.map((r) => r.failKey), ...(forApp ? Object.keys(t.fail) : [])])];
  const field = (f: TextField, label: string, value: Record<string, string> | undefined, max?: number) => (
    <div className="pst-grid2" key={f}>
      <TextArea label={`${label} (ქართ.)`} lang="ka" value={value?.ka ?? ""} onChange={(v) => st().apply((l) => setText(l, f, "ka", v))} {...(max ? { max } : {})} />
      <TextArea label={`${label} (English)`} lang="en" value={value?.en ?? ""} onChange={(v) => st().apply((l) => setText(l, f, "en", v))} {...(max ? { max } : {})} />
      {/* The app plays in four languages. */}
      {forApp && <TextArea label={`${label} (Русский)`} lang="ru" value={value?.ru ?? ""} onChange={(v) => st().apply((l) => setText(l, f, "ru", v))} {...(max ? { max } : {})} />}
      {forApp && <TextArea label={`${label} (Türkçe)`} lang="tr" value={value?.tr ?? ""} onChange={(v) => st().apply((l) => setText(l, f, "tr", v))} {...(max ? { max } : {})} />}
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
          {!forApp && (
            <>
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
            </>
          )}
          <NumberField label="Difficulty (1–50)" value={lesson.meta.difficulty} step={1} min={1} max={50} onChange={(v) => v && st().apply((l) => setMeta(l, { difficulty: Math.min(50, Math.max(1, Math.round(v))) }))} />
          {!forApp && <NumberField label="XP" value={lesson.rewards.xp} step={5} min={0} onChange={(v) => v !== undefined && st().apply((l) => ({ ...l, rewards: { ...l.rewards, xp: Math.max(0, Math.round(v)) } }))} />}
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
              {!forApp && <option value="archived">Archived</option>}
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

/** After N wrong tries, more help: a text, the right zones, glowing players, a spotlight, the answer as a ghost. */
function HintLadder() {
  const { store } = useEnv();
  const lesson = useStudio((s) => s.lesson);
  const tool = useStudio((s) => s.tool);
  const st = store.getState;
  const hints = lesson.hints ?? [];
  const hasZones = lesson.rules.some((r) => r.type === "in_zone");
  const drawing = (i: number, field: "spotlight" | "reveal") => tool?.kind === "rect" && "hint" in tool.target && tool.target.hint === i && tool.target.field === field;
  return (
    <Section
      title={`Hints (${hints.length})`}
      right={
        <button type="button" className="pst-btn sm" disabled={hints.length >= 5} onClick={() => st().apply(addHint)} data-pst="add-hint">
          + Hint level
        </button>
      }
    >
      <p className="small muted">After a number of wrong tries in this stage, show more help. Each level used costs 25 % of the XP (never below 25 %).</p>
      {hints.map((h, i) => {
        const set = (patch: Parameters<typeof updateHint>[2]) => st().apply((l) => updateHint(l, i, patch));
        return (
          <div key={i} className="pst-card" data-pst="hint">
            <div className="pst-card-head" style={{ justifyContent: "space-between" }}>
              <strong>Level {i + 1}</strong>
              <button type="button" className="pst-btn sm danger" onClick={() => st().apply((l) => removeHint(l, i))}>
                Remove
              </button>
            </div>
            <NumberField label="After wrong tries" step={1} min={1} max={10} value={h.afterWrong} onChange={(v) => v && set({ afterWrong: Math.min(10, Math.max(1, Math.round(v))) })} />
            <div className="pst-grid2">
              <label>
                Text (ქართ.)
                <input lang="ka" value={h.text?.ka ?? ""} onChange={(e) => set({ text: { ...h.text, ka: e.target.value } })} />
              </label>
              <label>
                Text (English)
                <input value={h.text?.en ?? ""} onChange={(e) => set({ text: { ...h.text, en: e.target.value } })} />
              </label>
            </div>
            {hasZones && (
              <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)" }}>
                <input type="checkbox" checked={!!h.showZones} onChange={(e) => set({ showZones: e.target.checked || undefined })} />
                Show the target zones
              </label>
            )}
            <span className="small muted">Glowing players</span>
            <PlayersPick lesson={lesson} value={h.pulse ?? []} onChange={(v) => set({ pulse: v.length ? v : undefined })} />
            <div className="pst-row">
              <button type="button" className={`pst-btn sm${drawing(i, "spotlight") ? " on" : ""}`} onClick={() => st().setTool({ kind: "rect", target: { hint: i, field: "spotlight" } })}>
                {h.spotlight ? "Redraw spotlight" : "Draw a spotlight"}
              </button>
              {h.spotlight && (
                <button type="button" className="pst-btn sm" onClick={() => set({ spotlight: undefined })}>
                  No spotlight
                </button>
              )}
            </div>
            {h.spotlight && "zone" in h.spotlight && <ZoneField value={h.spotlight.zone} onChange={(z) => set({ spotlight: { zone: z } })} onDraw={() => st().setTool({ kind: "rect", target: { hint: i, field: "spotlight" } })} />}
            <div className="pst-row">
              <button type="button" className={`pst-btn sm${drawing(i, "reveal") ? " on" : ""}`} onClick={() => st().setTool({ kind: "rect", target: { hint: i, field: "reveal" } })}>
                + Show an area ({h.reveal?.length ?? 0})
              </button>
              {!!h.reveal?.length && (
                <button type="button" className="pst-btn sm" onClick={() => set({ reveal: undefined })}>
                  Clear areas
                </button>
              )}
            </div>
            <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)" }}>
              <input type="checkbox" checked={!!h.ghost} onChange={(e) => set({ ghost: e.target.checked || undefined })} />
              Show the answer as a moving ghost
            </label>
          </div>
        );
      })}
      {hints.length > 0 && <p className="small muted">See them in Play-test with “Start after N mistakes”.</p>}
    </Section>
  );
}

/** How much the screen helps (assist), and whether opponents react before the answer is judged. */
function HelpLevel() {
  const { store } = useEnv();
  const lesson = useStudio((s) => s.lesson);
  const st = store.getState;
  const assist = lesson.assist ?? "full";
  const it = lesson.interaction;
  return (
    <Section title="Help level">
      <label>
        This task is
        <select
          value={assist}
          onChange={(e) => {
            const v = e.target.value as "full" | "some" | "none";
            st().apply((l) => (v === "full" ? (({ assist: _a, ...rest }) => rest)(l) as typeof l : { ...l, assist: v }));
          }}
          data-pst="assist"
        >
          <option value="full">Guided practice: the child's player and key areas are shown</option>
          <option value="some">Challenge: no glow or spotlight on the task</option>
          <option value="none">Puzzle: nothing shown; the child reads the picture</option>
        </select>
      </label>
      {it.type === "drag" && (
        <>
          <label style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)" }}>
            <input
              type="checkbox"
              checked={!!lesson.reaction}
              onChange={(e) => st().apply((l) => (e.target.checked ? { ...l, reaction: { ms: 1500 } } : ((({ reaction: _r, ...rest }) => rest)(l) as typeof l)))}
              data-pst="reaction"
            />
            Opponents react before the answer is judged
          </label>
          {lesson.reaction && (
            <NumberField label="Reaction time" unit="ms" step={100} min={200} max={4000} value={lesson.reaction.ms} onChange={(v) => v && st().apply((l) => ({ ...l, reaction: { ms: Math.min(4000, Math.max(200, Math.round(v))) } }))} />
          )}
          <p className="small muted">With a reaction, the moved players run to their spots while opponents with a behaviour (follow, hold the line, cover…) respond. The rules judge the picture after that, so a run can pull a defender away and open space.</p>
        </>
      )}
    </Section>
  );
}

/** For a pass into space: who wins the race to the demonstrated spot, and is the pass safe? */
/** What happens to the demonstrated carry: tackled or not, how close the opponents get. */
function CarryReadout() {
  const lesson = useStudio((s) => s.lesson);
  const d = useDerived();
  const carrier = lesson.interaction.who[0];
  const raw = carrier ? lesson.solution.moves?.[carrier]?.path : undefined;
  if (!carrier || !raw || !d.freeze) return null;
  if (d.freeze.ball.holder !== carrier) return <p className="small" style={{ color: "var(--bad)" }}>The carrier doesn't have the ball when the action freezes.</p>;
  const c = carryOut(lesson, d.freeze, raw);
  const num = (id: string) => `#${lesson.scene.players.find((p) => p.id === id)?.number ?? id}`;
  if (c.carry.tackledBy) return <p className="small" style={{ color: "var(--bad)" }} data-pst="carry">{num(c.carry.tackledBy)} tackles after {c.carry.tackleS?.toFixed(1)} s.</p>;
  const end = c.sim.final;
  const near = Object.values(end.players)
    .filter((p) => p.team !== end.players[carrier]!.team)
    .map((p) => ({ id: p.id, d: Math.hypot((p.at.x - end.players[carrier]!.at.x) * 0.68, (p.at.y - end.players[carrier]!.at.y) * 1.05) }))
    .sort((a, b) => a.d - b.d)[0];
  return (
    <p className="small" data-pst="carry" style={{ color: "var(--ok)" }}>
      Keeps the ball · closest opponent {c.carry.minGapM.toFixed(1)} m on the way{near ? ` · ${num(near.id)} is ${near.d.toFixed(1)} m away at the end` : ""}
    </p>
  );
}

function RaceReadout() {
  const lesson = useStudio((s) => s.lesson);
  const d = useDerived();
  const to = lesson.solution.passTo;
  if (!to || !d.freeze) return null;
  const race = passRace(lesson, d.freeze, to);
  if (!race) return <p className="small" style={{ color: "var(--bad)" }}>Nobody has the ball when the action freezes.</p>;
  const num = (id: string) => `#${lesson.scene.players.find((p) => p.id === id)?.number ?? id}`;
  if (race.cutOut) return <p className="small" style={{ color: "var(--bad)" }} data-pst="race">{num(race.cutOut.id)} cuts the pass out on the way.</p>;
  const w = race.winner;
  const team = w ? d.freeze.players[w]?.team : undefined;
  return (
    <p className="small" data-pst="race" style={{ color: team === "home" ? "var(--ok)" : "var(--bad)" }}>
      {w ? `${num(w)} gets there first${team === "home" ? `, ${raceMarginM(race, d.freeze, w).toFixed(1)} m ahead of the nearest opponent` : ""}` : "Nobody can reach it"} · the ball takes {race.ballS.toFixed(1)} s · safe from interception by {race.clearM.toFixed(1)} m
    </p>
  );
}
