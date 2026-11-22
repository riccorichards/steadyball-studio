import { isKnownLandmark } from "@pss/geometry";
import type { Lesson, Rule } from "@pss/schema";
import { useEnv, useStudio } from "../context";
import { moveRule, removeRule, updateRule } from "../lessonOps";
import { ruleSpec, type FieldSpec } from "../ruleForms";
import { NumberField, PlayerSelect, PlayersPick, ZoneField } from "./fields";

const TARGET_EXTRA = [
  { value: "ball", label: "The ball" },
  { value: "goal.opp", label: "The opponent goal" },
  { value: "goal.own", label: "Our goal" },
  { value: "penaltySpot.opp", label: "Penalty spot" },
];

export function RuleCard({ index }: { index: number }) {
  const { store } = useEnv();
  const lesson = useStudio((s) => s.lesson);
  const selection = useStudio((s) => s.selection);
  const rule = lesson.rules[index]!;
  const spec = ruleSpec(rule.type);
  const open = selection?.kind === "rule" && selection.index === index;
  const st = store.getState;
  const set = (params: Record<string, unknown>) => st().apply((l) => updateRule(l, index, { params }));
  const params = rule.params as Record<string, unknown>;

  return (
    <div className={`pst-card${open ? " sel" : ""}`} data-pst-rule={index}>
      <div className="pst-card-head">
        <button type="button" className="pst-item" style={{ padding: 0 }} onClick={() => st().select(open ? null : { kind: "rule", index })} aria-expanded={open}>
          <strong>{spec.label}</strong>
        </button>
        <button type="button" className="pst-btn sm" aria-label="Move up" disabled={index === 0} onClick={() => st().apply((l) => moveRule(l, index, -1))}>
          ↑
        </button>
        <button type="button" className="pst-btn sm" aria-label="Move down" disabled={index === lesson.rules.length - 1} onClick={() => st().apply((l) => moveRule(l, index, 1))}>
          ↓
        </button>
      </div>
      {!open && <span className="small muted">{summary(rule, lesson)}</span>}
      {open && (
        <>
          <span className="small muted">{spec.description}</span>
          {spec.fields.map((f) => (
            <Field key={f.key} f={f} value={params[f.key]} lesson={lesson} onChange={(v) => set({ [f.key]: v })} onDraw={() => st().setTool({ kind: "zone", ruleIndex: index })} />
          ))}
          <div className="pst-grid2">
            <label>
              Reason key
              <input
                defaultValue={rule.failKey}
                key={rule.failKey}
                onBlur={(e) => {
                  const v = e.target.value.trim();
                  if (/^[a-zA-Z][a-zA-Z0-9_]{0,31}$/.test(v) && v !== rule.failKey) st().apply((l) => updateRule(l, index, { failKey: v }));
                  else e.target.value = rule.failKey;
                }}
              />
            </label>
            <label>
              Counts as
              <select value={rule.weight ?? "must"} onChange={(e) => st().apply((l) => updateRule(l, index, { weight: e.target.value as "must" | "soft" }))}>
                <option value="must">Must pass</option>
                <option value="soft">Bonus (almost if missed)</option>
              </select>
            </label>
          </div>
          <div className="pst-row" style={{ justifyContent: "flex-end" }}>
            <button type="button" className="pst-btn sm danger" disabled={lesson.rules.length <= 1} onClick={() => st().apply((l) => removeRule(l, index))}>
              Remove rule
            </button>
          </div>
        </>
      )}
    </div>
  );
}

function summary(r: Rule, l: Lesson): string {
  const num = (id: unknown) => (typeof id === "string" ? `#${l.scene.players.find((p) => p.id === id)?.number ?? id}` : "");
  const p = r.params as Record<string, unknown>;
  switch (r.type) {
    case "in_zone":
      return `${num(p.who)} ends ${typeof p.zone === "string" ? `in ${p.zone}` : "in the drawn zone"}`;
    case "lane_open":
      return `${num(p.from)} → ${num(p.to)} lane open`;
    case "sees":
      return `${num(p.who)} sees ${(p.targets as unknown[]).map((t) => (typeof t === "string" ? (t.startsWith("goal") ? "goal" : t === "ball" ? "ball" : num(t)) : "a point")).join(" and ")}`;
    case "sequence":
      return ((p.order as string[] | undefined) ?? []).map(num).join(" → ") || "any of several orders";
    case "picks":
      return `Right answer: ${Array.isArray(p.correct) ? (p.correct as string[]).join(", ") : String(p.correct)}`;
    case "out_of_shadow":
      return `${num(p.who)} out of ${num(p.presser)}'s shadow`;
    case "min_distance":
      return `${num(p.who)} ≥ ${p.m} m from ${typeof p.from === "object" && p.from && "team" in p.from ? "every opponent" : num(p.from)}`;
    default:
      return ruleSpec(r.type).description;
  }
}

function Field({ f, value, lesson, onChange, onDraw }: { f: FieldSpec; value: unknown; lesson: Lesson; onChange: (v: unknown) => void; onDraw: () => void }) {
  switch (f.kind) {
    case "player":
      return <PlayerSelect lesson={lesson} label={f.label} value={value as string} onChange={onChange} {...(f.team ? { team: f.team } : {})} />;
    case "number":
      return <NumberField label={f.label} value={value as number | undefined} onChange={(v) => onChange(v === undefined && !f.optional ? f.defaultValue : v)} {...(f.defaultValue === undefined ? {} : { placeholder: f.defaultValue })} {...(f.unit ? { unit: f.unit } : {})} />;
    case "zone":
      return <ZoneField value={value as string} onChange={onChange} onDraw={onDraw} />;
    case "target":
      return <PlayerSelect lesson={lesson} label={f.label} value={typeof value === "string" ? value : "ball"} onChange={onChange} extra={TARGET_EXTRA} />;
    case "targets": {
      const list = (Array.isArray(value) ? value : []) as unknown[];
      const strs = list.filter((x): x is string => typeof x === "string");
      return (
        <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: 4 }}>
          <legend className="small muted">{f.label}</legend>
          {[...TARGET_EXTRA, ...lesson.scene.players.map((p) => ({ value: p.id, label: `${p.team === "home" ? "Home" : "Away"} #${p.number}` }))].map((o) => (
            <label key={o.value} style={{ display: "flex", gap: 8, alignItems: "center", color: "var(--ink)" }}>
              <input
                type="checkbox"
                checked={strs.includes(o.value)}
                onChange={(e) => {
                  const next = e.target.checked ? [...strs, o.value] : strs.filter((s) => s !== o.value);
                  if (next.length) onChange(next);
                }}
              />
              {o.label}
            </label>
          ))}
        </fieldset>
      );
    }
    case "playerSet": {
      const isTeam = typeof value === "object" && value !== null && !Array.isArray(value) && "team" in value;
      return (
        <PlayerSelect
          lesson={lesson}
          label={f.label}
          value={isTeam ? `_team_${(value as { team: string }).team}` : Array.isArray(value) ? (value[0] as string) : (value as string)}
          onChange={(v) => onChange(v.startsWith("_team_") ? { team: v.slice(6) } : v)}
          extra={[
            { value: "_team_away", label: "Every opponent" },
            { value: "_team_home", label: "Every teammate" },
          ]}
        />
      );
    }
    case "order": {
      const order = (Array.isArray(value) ? value : []) as string[];
      return (
        <div style={{ display: "grid", gap: 4 }}>
          <span className="small muted">{f.label}: set it by demonstrating the passes, or edit here</span>
          {order.map((id, i) => (
            <div className="pst-row" key={i}>
              <span className="small muted">{i + 1}.</span>
              <div style={{ flex: 1 }}>
                <PlayerSelect lesson={lesson} label="" value={id} team="home" onChange={(v) => onChange(order.map((x, k) => (k === i ? v : x)))} />
              </div>
              <button type="button" className="pst-btn sm" disabled={order.length <= 2} onClick={() => onChange(order.filter((_, k) => k !== i))}>
                ✕
              </button>
            </div>
          ))}
          <button type="button" className="pst-btn sm" onClick={() => onChange([...order, lesson.scene.players.find((p) => p.team === "home")!.id])}>
            Add a pass
          </button>
        </div>
      );
    }
    case "orders":
      return null;
    case "team":
      return (
        <label>
          {f.label}
          <select value={(value as string) ?? "home"} onChange={(e) => onChange(e.target.value)}>
            <option value="home">Ours</option>
            <option value="away">Opponents</option>
          </select>
        </label>
      );
    case "players": {
      const list = (Array.isArray(value) ? value : []) as string[];
      return (
        <div style={{ display: "grid", gap: 4 }}>
          <span className="small muted">{f.label}</span>
          <PlayersPick lesson={lesson} value={list} {...(f.team ? { team: f.team } : {})} onChange={(v) => v.length >= 2 && onChange(v)} />
        </div>
      );
    }
    case "optPlayer":
      return (
        <PlayerSelect
          lesson={lesson}
          label={f.label}
          value={typeof value === "string" ? value : "_none"}
          extra={[{ value: "_none", label: f.help ?? "Nobody" }]}
          onChange={(v) => onChange(v === "_none" ? undefined : v)}
          {...(f.team ? { team: f.team } : {})}
        />
      );
    case "correct": {
      const opts = lesson.interaction.options?.map((o, i) => ({ value: o.id, label: `Option ${"ABCD"[i] ?? o.id}` })) ?? [];
      const v = Array.isArray(value) ? (value[0] as string) : (value as string);
      if (lesson.interaction.type === "choose") {
        return (
          <label>
            {f.label}
            <select value={v} onChange={(e) => onChange(e.target.value)}>
              {opts.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
        );
      }
      return <PlayerSelect lesson={lesson} label={f.label} value={isKnownLandmark(v) || lesson.scene.players.some((p) => p.id === v) ? v : undefined} onChange={onChange} />;
    }
  }
}
