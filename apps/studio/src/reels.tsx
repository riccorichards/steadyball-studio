import {
  StrictMode,
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import { createRoot } from "react-dom/client";

/**
 * The Reels page (E318): pick a lesson, tick the languages, "Create MP4". The Studio's local
 * server (apps/studio/reel-runner.ts) makes the voices, one MP4 per language and the files the
 * app imports; the page shows each step, then the reels and where the files are.
 */

interface LessonInfo {
  path: string;
  id: string;
  title: Record<string, string>;
  beats: number;
  reels: string[];
}
interface State {
  lessons: LessonInfo[];
  voices: string[];
  busy: boolean;
  out: string;
}
const LANGS = [
  { code: "ka", name: "ქართული" },
  { code: "en", name: "English" },
  { code: "ru", name: "Русский" },
] as const;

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
const titleOf = (l: LessonInfo) => l.title.ka || l.title.en || l.id;
/** A file on this computer, through the dev server (cache-busted so a new render shows). */
const fsUrl = (abs: string, v: number) =>
  `/@fs/${abs.replace(/\\/g, "/").replace(/^\/+/, "")}?v=${String(v)}`;

function App() {
  const [s, setS] = useState<State | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [langs, setLangs] = useState<string[]>(["ka", "en", "ru"]);
  const [voice, setVoice] = useState("Achird");
  const [log, setLog] = useState<string[]>([]);
  const [run, setRun] = useState<"idle" | "running" | "done" | "failed">(
    "idle",
  );
  const [stamp, setStamp] = useState(Date.now());
  const [err, setErr] = useState<string | null>(null);
  const logEnd = useRef<HTMLDivElement>(null);
  const file = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    const r = await fetch("/api/reels/lessons");
    const st = (await r.json()) as State;
    setS(st);
    setSel((cur) => cur ?? st.lessons[0]?.path ?? null);
  }, []);
  useEffect(() => {
    void load();
  }, [load]);
  useEffect(() => {
    logEnd.current?.scrollIntoView({ block: "end" });
  }, [log]);

  const lesson = s?.lessons.find((l) => l.path === sel) ?? null;

  const create = async () => {
    if (!lesson) return;
    setErr(null);
    setLog([]);
    setRun("running");
    const r = await fetch("/api/reels/create", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ path: lesson.path, langs, voice }),
    });
    if (!r.ok || !r.body) {
      const e = (await r.json().catch(() => ({ error: r.statusText }))) as {
        error?: string;
      };
      setErr(e.error ?? "could not start");
      setRun("failed");
      return;
    }
    const reader = r.body.getReader();
    const dec = new TextDecoder();
    let rest = "";
    let last = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      rest += dec.decode(value, { stream: true });
      const lines = rest.split("\n");
      rest = lines.pop() ?? "";
      const keep = lines
        .map((l) => l.replace(/\x1b\[[0-9;]*m/g, "").trimEnd())
        .filter((l) => l.trim());
      if (keep.length) {
        last = keep[keep.length - 1]!;
        // Remotion's "Rendered 123/900" lines replace each other instead of piling up
        setLog((prev) => {
          const next = [...prev];
          for (const l of keep) {
            const progress =
              /^(Rendered|Encoded|Bundling|Getting composition|Copying)/.test(
                l.trim(),
              );
            if (
              progress &&
              next.length &&
              /^(Rendered|Encoded|Bundling|Getting composition|Copying)/.test(
                next[next.length - 1]!.trim(),
              )
            )
              next[next.length - 1] = l;
            else next.push(l);
          }
          return next.slice(-400);
        });
      }
    }
    setRun(last.startsWith("✓ done") ? "done" : "failed");
    setStamp(Date.now());
    void load();
  };

  const upload = async (f: File) => {
    setErr(null);
    try {
      const raw = (await f.text()).replace(/^﻿/, "");
      const r = await fetch("/api/reels/upload", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: raw,
      });
      const d = (await r.json()) as LessonInfo & { error?: string };
      if (!r.ok) throw new Error(d.error ?? "could not open it");
      await load();
      setSel(d.path);
    } catch (e) {
      setErr(`${f.name}: ${(e as Error).message}`);
    }
  };

  if (!s) return <div style={{ padding: 32, color: C.muted }}>Loading…</div>;
  const busy = run === "running" || s.busy;
  const steps = log.filter((l) => l.startsWith("▸"));

  return (
    <div
      style={{
        display: "grid",
        gridTemplateColumns: "340px 1fr",
        minHeight: "100vh",
      }}
    >
      {/* the lessons */}
      <aside
        style={{
          background: C.panel,
          borderRight: `1px solid ${C.line}`,
          padding: 20,
          display: "flex",
          flexDirection: "column",
          gap: 12,
        }}
      >
        <a
          href="/"
          style={{ color: C.muted, textDecoration: "none", fontSize: 13 }}
        >
          ← Studio
        </a>
        <a
          href="/team.html"
          style={{ color: C.muted, textDecoration: "none", fontSize: 13 }}
        >
          Team · points and KPIs per role →
        </a>
        <h1 style={{ margin: "4px 0 0", fontSize: 22 }}>Reels</h1>
        <div style={{ color: C.muted, fontSize: 13 }}>
          A lesson in; its voices, one MP4 per language and the app's files out.
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 6,
            marginTop: 8,
          }}
        >
          {s.lessons.map((l) => (
            <button
              key={l.path}
              type="button"
              onClick={() => setSel(l.path)}
              disabled={busy}
              style={{
                textAlign: "left",
                padding: "10px 12px",
                borderRadius: 8,
                border: `1px solid ${l.path === sel ? C.cyan : C.line}`,
                background: l.path === sel ? "#163355" : "transparent",
                color: C.ink,
                cursor: busy ? "default" : "pointer",
                font: "inherit",
              }}
            >
              <div style={{ fontWeight: 600 }}>{titleOf(l)}</div>
              <div style={{ color: C.muted, fontSize: 12 }}>
                {l.id} · {l.beats} beats
                {l.reels.length
                  ? ` · ${String(l.reels.length)} reel${l.reels.length > 1 ? "s" : ""} made`
                  : ""}
                {l.path.startsWith("lessons-in/") ? " · opened file" : ""}
              </div>
            </button>
          ))}
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => file.current?.click()}
          style={btn(false)}
        >
          Open a lesson file…
        </button>
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void upload(f);
            e.target.value = "";
          }}
        />
      </aside>

      {/* the settings, the button, the progress, the result */}
      <main
        style={{
          padding: "28px 36px",
          display: "flex",
          flexDirection: "column",
          gap: 20,
          maxWidth: 1100,
        }}
      >
        {lesson ? (
          <>
            <div>
              <div style={{ color: C.muted, fontSize: 13 }}>{lesson.id}</div>
              <h2 style={{ margin: 0, fontSize: 26 }}>{titleOf(lesson)}</h2>
            </div>
            <div
              style={{
                display: "flex",
                gap: 28,
                alignItems: "flex-end",
                flexWrap: "wrap",
              }}
            >
              <fieldset style={{ border: "none", padding: 0, margin: 0 }}>
                <legend
                  style={{ color: C.muted, fontSize: 12, marginBottom: 6 }}
                >
                  Languages
                </legend>
                <div style={{ display: "flex", gap: 8 }}>
                  {LANGS.map((l) => {
                    const on = langs.includes(l.code);
                    return (
                      <label
                        key={l.code}
                        style={{
                          display: "flex",
                          gap: 8,
                          alignItems: "center",
                          padding: "8px 12px",
                          borderRadius: 8,
                          border: `1px solid ${on ? C.cyan : C.line}`,
                          cursor: "pointer",
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={on}
                          disabled={busy}
                          onChange={() =>
                            setLangs((cur) =>
                              on
                                ? cur.filter((c) => c !== l.code)
                                : LANGS.map((x) => x.code).filter(
                                    (c) => c === l.code || cur.includes(c),
                                  ),
                            )
                          }
                        />
                        {l.name}
                      </label>
                    );
                  })}
                </div>
              </fieldset>
              <label
                style={{ display: "flex", flexDirection: "column", gap: 6 }}
              >
                <span style={{ color: C.muted, fontSize: 12 }}>
                  Coach's voice
                </span>
                <select
                  value={voice}
                  disabled={busy}
                  onChange={(e) => setVoice(e.target.value)}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 8,
                    background: C.panel,
                    color: C.ink,
                    border: `1px solid ${C.line}`,
                    font: "inherit",
                  }}
                >
                  {s.voices.map((v) => (
                    <option key={v} value={v}>
                      {v}
                      {v === "Achird" ? " (chosen)" : ""}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="button"
                disabled={busy || !langs.length}
                onClick={() => void create()}
                style={btn(true, busy || !langs.length)}
              >
                {busy ? "Making…" : "Create MP4"}
              </button>
            </div>
            <div style={{ color: C.muted, fontSize: 13 }}>
              One Gemini call per language whose text changed; a language
              already voiced with the same text and voice costs nothing.
            </div>
          </>
        ) : (
          <div style={{ color: C.muted }}>No lesson with a story found.</div>
        )}

        {err && <div style={{ color: C.red }}>{err}</div>}

        {(run !== "idle" || log.length > 0) && (
          <section
            style={{
              background: C.panel,
              border: `1px solid ${C.line}`,
              borderRadius: 10,
              padding: 16,
            }}
          >
            <div
              style={{
                display: "flex",
                gap: 18,
                marginBottom: 10,
                flexWrap: "wrap",
              }}
            >
              {steps.map((st, i) => {
                const doneStep = i < steps.length - 1 || run === "done";
                return (
                  <span
                    key={i}
                    style={{
                      color: doneStep
                        ? C.green
                        : run === "failed"
                          ? C.red
                          : C.gold,
                      fontWeight: 600,
                    }}
                  >
                    {doneStep ? "✓" : run === "failed" ? "✗" : "…"}{" "}
                    {st.replace(/^▸\s*/, "")}
                  </span>
                );
              })}
            </div>
            <pre
              style={{
                margin: 0,
                maxHeight: 260,
                overflow: "auto",
                fontSize: 12,
                color: C.muted,
                whiteSpace: "pre-wrap",
              }}
            >
              {log.join("\n")}
              <div ref={logEnd} />
            </pre>
          </section>
        )}

        {lesson && lesson.reels.length > 0 && (
          <section>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 16,
                marginBottom: 12,
              }}
            >
              <h3 style={{ margin: 0 }}>Made</h3>
              <button
                type="button"
                style={btn(false)}
                onClick={() =>
                  void fetch("/api/reels/open", {
                    method: "POST",
                    headers: { "content-type": "application/json" },
                    body: JSON.stringify({ id: lesson.id }),
                  })
                }
              >
                Open the folder
              </button>
              <span style={{ color: C.muted, fontSize: 12 }}>
                {lesson.id}.json and lesson-audio/ are what the admin imports.
              </span>
            </div>
            <div style={{ display: "flex", gap: 16, flexWrap: "wrap" }}>
              {lesson.reels.map((r) => (
                <figure key={r} style={{ margin: 0 }}>
                  <video
                    src={fsUrl(`${s.out}/${lesson.id}/${r}`, stamp)}
                    controls
                    preload="metadata"
                    style={{
                      width: 240,
                      aspectRatio: "9 / 16",
                      background: "#000",
                      borderRadius: 8,
                    }}
                  />
                  <figcaption style={{ color: C.muted, fontSize: 12 }}>
                    {r}
                  </figcaption>
                </figure>
              ))}
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function btn(primary: boolean, disabled = false): CSSProperties {
  return {
    font: "inherit",
    padding: primary ? "11px 22px" : "8px 14px",
    borderRadius: 8,
    border: primary ? "none" : `1px solid ${C.line}`,
    background: primary ? (disabled ? "#3a4a60" : C.gold) : "transparent",
    color: primary ? "#1b1446" : C.ink,
    fontWeight: primary ? 800 : 500,
    fontSize: primary ? 16 : 14,
    cursor: disabled ? "default" : "pointer",
  };
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
