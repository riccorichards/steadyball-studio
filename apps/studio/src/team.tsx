import { StrictMode, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import type { Kpis, RoleRow, TeamStats } from "../../../packages/team-stats/src/stats";

/**
 * The Team page (docs/pm/specs/team-dashboard.md): one row per role of the reel team, its points
 * and KPIs, for every reel or one. Each count opens the files behind it, and each file opens here.
 * The numbers come from the Studio's local server (team-api.ts), counted again on every load.
 */

const C = {
  bg: "#0b1726",
  panel: "#12223a",
  line: "#1f3554",
  ink: "#eef3f8",
  muted: "#8ea3bd",
  cyan: "#45d6ff",
  gold: "#ffc81e",
  red: "#ff4d6d",
  green: "#4ade80",
};
const ALL = "__all";

type Row = { r: RoleRow; k: Kpis; score: number | null; formula: string };
type Pick = { title: string; items: { label: string; file?: string }[] };

const tokensK = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : `${(n / 1e3).toFixed(0)}k`);
const minutes = (ms: number) => `${(ms / 60000).toFixed(1)} min`;
const scoreColor = (s: number | null) => (s === null ? C.muted : s >= 90 ? C.green : s >= 70 ? C.gold : C.red);

function rowsFor(stats: TeamStats, scope: string): Row[] {
  return stats.roles.flatMap((r): Row[] => {
    if (scope === ALL) {
      const parts = Object.entries(r.byScope);
      return [
        {
          r,
          k: r.all,
          score: r.all.score,
          formula: parts.length > 1 ? `mean of ${parts.map(([s, k]) => `${s} ${k.points}`).join(", ")}` : (parts[0]?.[1].formula ?? ""),
        },
      ];
    }
    const k = r.byScope[scope];
    return k ? [{ r, k, score: k.points, formula: k.formula }] : [];
  });
}

function App() {
  const [stats, setStats] = useState<TeamStats | null>(null);
  const [err, setErr] = useState("");
  const [scope, setScope] = useState(ALL);
  const [pick, setPick] = useState<Pick | null>(null);
  const [file, setFile] = useState<{ path: string; text: string } | null>(null);

  const load = () => {
    setErr("");
    fetch("/api/team")
      .then(async (r) => (r.ok ? ((await r.json()) as TeamStats) : Promise.reject(new Error(await r.text()))))
      .then(setStats)
      .catch((e: Error) => setErr(e.message));
  };
  useEffect(load, []);
  const open = (path: string) =>
    fetch(`/api/team/file?path=${encodeURIComponent(path.replace(/#.*$/, ""))}`)
      .then((r) => r.text())
      .then((text) => setFile({ path, text }));

  if (err) return <div style={{ padding: 24, color: C.red }}>Couldn't count: {err}</div>;
  if (!stats) return <div style={{ padding: 24, color: C.muted }}>Counting…</div>;
  const rows = rowsFor(stats, scope);
  const runsOf = (k: Kpis) => stats.runs.filter((r) => k.runIds.includes(r.id));

  const files = (title: string, list: string[]): ReactNode =>
    list.length ? (
      <button style={linkBtn} onClick={() => setPick({ title, items: list.map((f) => ({ label: f, file: f })) })}>
        {list.length}
      </button>
    ) : (
      <span style={{ color: C.muted }}>0</span>
    );

  return (
    <div style={{ display: "grid", gridTemplateColumns: pick || file ? "1fr 460px" : "1fr", minHeight: "100vh" }}>
      <main style={{ padding: 24, overflowX: "auto" }}>
        <div style={{ display: "flex", gap: 16, alignItems: "baseline", flexWrap: "wrap" }}>
          <a href="/" style={{ color: C.muted, textDecoration: "none", fontSize: 13 }}>
            ← Studio
          </a>
          <a href="/reels.html" style={{ color: C.muted, textDecoration: "none", fontSize: 13 }}>
            Reels
          </a>
          <h1 style={{ margin: 0, fontSize: 22 }}>Team</h1>
          <label style={{ color: C.muted, fontSize: 13 }}>
            Reel{" "}
            <select value={scope} onChange={(e) => setScope(e.target.value)} style={select}>
              <option value={ALL}>All reels</option>
              {stats.scopes.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </label>
          <button style={btn} onClick={load}>
            Count again
          </button>
          <span style={{ color: C.muted, fontSize: 12 }}>
            {stats.runs.length} runs, {stats.reviews.length} reviews, {stats.feedback.length} feedback points ·{" "}
            {new Date(stats.generatedAt).toLocaleString()}
          </span>
        </div>
        <p style={{ color: C.muted, fontSize: 13, maxWidth: 900 }}>
          Points start at {stats.points.start}. Makers: {stats.points.maker.rejection} per rejection,{" "}
          {stats.points.maker.escape} per escape, {stats.points.maker.knownErrorRepeat} per known error repeated.
          Reviewers: +{stats.points.reviewer.catch} per catch (up to {stats.points.reviewer.catchCap}),{" "}
          {stats.points.reviewer.overruled} per overruled, {stats.points.reviewer.missed} per missed. Everyone:{" "}
          {stats.points.tokens.over} above {stats.points.tokens.overRatio}× the role's median tokens per reel, +
          {stats.points.tokens.under} below {stats.points.tokens.underRatio}×. (docs/pm/data/points.json)
        </p>
        <table style={{ borderCollapse: "collapse", fontSize: 13, minWidth: 1100 }}>
          <thead>
            <tr>
              {[
                "Role",
                "Points",
                "Runs",
                "First pass",
                "Rounds to pass",
                "Escapes",
                "Known-error repeats",
                "Rejections",
                "Catches",
                "Overruled",
                "Missed",
                "Escalations",
                "Tokens (in / cache write / cache read / out)",
                "Cost",
                "Time",
                "Tool calls",
              ].map((h) => (
                <th key={h} style={th}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(({ r, k, score, formula }) => (
              <tr key={r.role}>
                <td style={td}>
                  <b>{r.name}</b>
                  <div style={{ color: C.muted, fontSize: 11 }}>{r.reviewer ? "reviewer" : "maker"}</div>
                </td>
                <td style={td}>
                  <span style={{ color: scoreColor(score), fontWeight: 800, fontSize: 16 }}>{score ?? "–"}</span>
                  <div style={{ color: C.muted, fontSize: 11, maxWidth: 260 }}>{formula}</div>
                </td>
                <td style={td}>
                  <button
                    style={linkBtn}
                    onClick={() =>
                      setPick({
                        title: `${r.name}: runs`,
                        items: runsOf(k).map((x) => ({
                          label: `${x.start?.slice(0, 16).replace("T", " ") ?? ""} · ${x.description || x.agentType} · ${tokensK(x.usage.input + x.usage.cacheWrite5m + x.usage.cacheWrite1h + x.usage.cacheRead + x.usage.output)} · ${x.cost === null ? "?" : `$${x.cost.toFixed(2)}`} · ${minutes(x.wallMs)}`,
                        })),
                      })
                    }
                  >
                    {k.runs}
                  </button>
                </td>
                <td style={td}>{r.reviewer || !k.firstPass.of ? "–" : `${Math.round((100 * k.firstPass.passed) / k.firstPass.of)}% (${k.firstPass.passed}/${k.firstPass.of})`}</td>
                <td style={td}>{k.roundsToPass === null ? "–" : k.roundsToPass.toFixed(1)}</td>
                <td style={{ ...td, background: k.escapes.length ? "rgba(255,77,109,0.15)" : undefined }}>
                  {files(`${r.name}: escapes`, k.escapes)}
                </td>
                <td style={td}>{files(`${r.name}: known-error repeats`, k.knownErrorRepeats)}</td>
                <td style={td}>{files(`${r.name}: rejections of its work`, k.rejections)}</td>
                <td style={td}>{r.reviewer ? files(`${r.name}: catches`, k.catches) : "–"}</td>
                <td style={td}>{r.reviewer ? files(`${r.name}: overruled`, k.overruled) : "–"}</td>
                <td style={td}>{r.reviewer ? files(`${r.name}: missed`, k.missed) : "–"}</td>
                <td style={td}>{files(`${r.name}: escalations`, k.escalations)}</td>
                <td style={td}>
                  <b>{tokensK(k.tokens)}</b>
                  <div style={{ color: C.muted, fontSize: 11 }}>
                    {tokensK(k.usage.input)} / {tokensK(k.usage.cacheWrite5m + k.usage.cacheWrite1h)} / {tokensK(k.usage.cacheRead)} /{" "}
                    {tokensK(k.usage.output)}
                  </div>
                </td>
                <td style={td}>{k.cost === null ? "?" : `$${k.cost.toFixed(2)}`}</td>
                <td style={td}>{minutes(k.wallMs)}</td>
                <td style={td}>{k.toolCalls}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {stats.unassigned.length > 0 && (
          <p style={{ color: C.muted, fontSize: 12 }}>Not counted (no role): {stats.unassigned.join("; ")}</p>
        )}
      </main>
      {(pick || file) && (
        <aside style={{ background: C.panel, borderLeft: `1px solid ${C.line}`, padding: 20, overflow: "auto", maxHeight: "100vh", position: "sticky", top: 0 }}>
          <button style={{ ...btn, float: "right" }} onClick={() => (file ? setFile(null) : setPick(null))}>
            {file ? "← Back" : "Close"}
          </button>
          {file ? (
            <>
              <h3 style={{ marginTop: 0, fontSize: 14 }}>{file.path}</h3>
              <pre style={{ whiteSpace: "pre-wrap", fontSize: 12, lineHeight: 1.45 }}>{file.text}</pre>
            </>
          ) : pick ? (
            <>
              <h3 style={{ marginTop: 0, fontSize: 14 }}>{pick.title}</h3>
              <ul style={{ paddingLeft: 18, fontSize: 13 }}>
                {pick.items.map((it, i) => (
                  <li key={i} style={{ marginBottom: 6 }}>
                    {it.file ? (
                      <button style={linkBtn} onClick={() => void open(it.file!)}>
                        {it.label}
                      </button>
                    ) : (
                      it.label
                    )}
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </aside>
      )}
    </div>
  );
}

const th: CSSProperties = { textAlign: "left", padding: "8px 10px", borderBottom: `1px solid ${C.line}`, color: C.muted, fontWeight: 600, verticalAlign: "bottom" };
const td: CSSProperties = { padding: "8px 10px", borderBottom: `1px solid ${C.line}`, verticalAlign: "top" };
const btn: CSSProperties = { background: C.line, color: C.ink, border: 0, borderRadius: 6, padding: "6px 12px", cursor: "pointer", font: "600 13px system-ui" };
const linkBtn: CSSProperties = { background: "none", border: 0, padding: 0, color: C.cyan, cursor: "pointer", font: "inherit", textDecoration: "underline", textAlign: "left" };
const select: CSSProperties = { background: C.panel, color: C.ink, border: `1px solid ${C.line}`, borderRadius: 6, padding: "4px 8px" };

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
