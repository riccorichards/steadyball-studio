import { useState, type ReactNode } from "react";
import { listStaticLandmarks, type Rect } from "@pss/geometry";
import type { Lesson } from "@pss/schema";

export function PlayerSelect({ lesson, value, onChange, team, label, extra }: { lesson: Lesson; value: string | undefined; onChange: (v: string) => void; team?: "home" | "away"; label: string; extra?: Array<{ value: string; label: string }> }) {
  const players = lesson.scene.players.filter((p) => !team || p.team === team);
  return (
    <label>
      {label}
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
        {value && !players.some((p) => p.id === value) && !extra?.some((x) => x.value === value) && <option value={value}>{value} (missing)</option>}
        {extra?.map((x) => (
          <option key={x.value} value={x.value}>
            {x.label}
          </option>
        ))}
        {players.map((p) => (
          <option key={p.id} value={p.id}>
            {p.team === "home" ? "Home" : "Away"} #{p.number}
            {p.role ? ` ${p.role}` : ""}
            {p.highlight ? " (child)" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}

export function NumberField({ label, value, onChange, placeholder, step = 0.5, unit, min, max }: { label: string; value: number | undefined; onChange: (v: number | undefined) => void; placeholder?: number; step?: number; unit?: string; min?: number; max?: number }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <label>
      {label}
      {unit ? ` (${unit})` : ""}
      <input
        type="number"
        step={step}
        min={min}
        max={max}
        value={text ?? (value ?? "")}
        placeholder={placeholder === undefined ? "" : String(placeholder)}
        onChange={(e) => {
          setText(e.target.value);
          const v = e.target.value.trim() === "" ? undefined : Number(e.target.value);
          if (v === undefined || Number.isFinite(v)) onChange(v);
        }}
        onBlur={() => setText(null)}
      />
    </label>
  );
}

const LANDMARK_OPTIONS = listStaticLandmarks().filter((d) => d.shape.kind === "rect" || d.shape.kind === "circle");

/** A zone: a named area of the pitch, or a rectangle drawn on it. */
export function ZoneField({ value, onChange, onDraw }: { value: string | Rect; onChange: (v: string | Rect) => void; onDraw: () => void }) {
  const isRect = typeof value !== "string";
  return (
    <label>
      Zone
      <div className="pst-row">
        <select value={isRect ? "_rect" : value} onChange={(e) => (e.target.value === "_rect" ? onDraw() : onChange(e.target.value))} style={{ flex: 1 }}>
          <option value="_rect">{isRect ? "Drawn on the pitch" : "Draw on the pitch…"}</option>
          {LANDMARK_OPTIONS.map((d) => (
            <option key={d.id} value={d.id}>
              {d.label}
            </option>
          ))}
        </select>
        <button type="button" className="pst-btn sm" onClick={onDraw}>
          Draw
        </button>
      </div>
    </label>
  );
}

export function Section({ title, children, right }: { title: string; children: ReactNode; right?: ReactNode }) {
  return (
    <section>
      <div className="pst-row" style={{ justifyContent: "space-between", marginTop: 16 }}>
        <h2 style={{ margin: 0 }}>{title}</h2>
        {right}
      </div>
      <div style={{ display: "grid", gap: 8, marginTop: 8 }}>{children}</div>
    </section>
  );
}

export function TextArea({ label, value, onChange, max, rows = 2, lang }: { label: string; value: string; onChange: (v: string) => void; max?: number; rows?: number; lang?: string }) {
  const n = [...value].length;
  return (
    <label>
      {label}
      <textarea rows={rows} value={value} lang={lang} onChange={(e) => onChange(e.target.value)} />
      {max !== undefined && <span className={`pst-count${n > max ? " over" : ""}`}>{n} / {max}</span>}
    </label>
  );
}

/** Tick the players that take part. */
export function PlayersPick({ lesson, value, onChange, team }: { lesson: Lesson; value: readonly string[]; onChange: (v: string[]) => void; team?: "home" | "away" }) {
  const players = lesson.scene.players.filter((p) => !team || p.team === team);
  return (
    <div className="pst-picks" role="group" aria-label="Players">
      {players.map((p) => {
        const on = value.includes(p.id);
        return (
          <button
            key={p.id}
            type="button"
            className={`pst-chip ${p.isGK ? `gk-${p.team}` : p.team}${on ? " on" : " off"}`}
            aria-pressed={on}
            title={`${p.team === "home" ? "Home" : "Away"} #${p.number}`}
            onClick={() => onChange(on ? value.filter((v) => v !== p.id) : [...value, p.id])}
          >
            {p.number}
          </button>
        );
      })}
    </div>
  );
}
