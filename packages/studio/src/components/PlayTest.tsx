import { useEffect, useMemo, useRef, useState } from "react";
import { AppPhone } from "./AppPhone";
import { LessonPlayer, type AttemptEvent } from "@pss/player";
import { checkRender, type RenderIssue } from "@pss/checker-render";
import { randomChild } from "@pss/checker";
import { validateLesson, type Lesson } from "@pss/schema";
import { useDerived, useEnv, useStudio } from "../context";
import { Section } from "./fields";

const PHONES = [
  { w: 360, h: 640, label: "Small phone" },
  { w: 430, h: 932, label: "Large phone" },
];

/** Play-test: the app's own puzzle screen when the host brings it (D24), else the Studio's player. */
export function PlayTest() {
  const { adapters } = useEnv();
  const doc = useStudio((s) => s.doc);
  // A story with stages or a finale has no puzzle format in the app: the Studio's player shows it.
  const story = Boolean(doc.stages?.length || doc.finale);
  return adapters.app && !story ? <AppPhone app={adapters.app} /> : <StudioPhones />;
}

/** The Studio's own player in two phone frames, with live layout checks. */
function StudioPhones() {
  const doc = useStudio((s) => s.doc);
  const view = useStudio((s) => s.lesson);
  const stage = useStudio((s) => s.stage);
  const stages = 1 + (doc.stages?.length ?? 0);
  const [onlyStage, setOnlyStage] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  // The whole story by default; or just the stage being edited.
  const lesson = onlyStage && stages > 1 ? view : doc;
  const { adapters } = useEnv();
  const [lang, setLang] = useState("ka");
  const [run, setRun] = useState(0);
  const [attempts, setAttempts] = useState<AttemptEvent[]>([]);
  const valid = useMemo(() => validateLesson(doc).ok, [doc]);
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.8);
  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setScale(Math.min(1, (el.clientHeight - 60) / 932, (el.clientWidth - 80) / (360 + 430 + 30))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  if (!valid) return <div className="pst-phones"><p className="muted">Fix the format problems in the checker to play-test.</p></div>;
  const soundUrl = adapters.assets?.soundUrl;
  return (
    <div className="pst-main" ref={box}>
      <div className="pst-viewbar">
        <button type="button" className={`pst-btn sm${lang === "ka" ? " on" : ""}`} onClick={() => setLang("ka")}>
          ქართული
        </button>
        <button type="button" className={`pst-btn sm${lang === "en" ? " on" : ""}`} onClick={() => setLang("en")}>
          English
        </button>
        <button type="button" className="pst-btn sm" onClick={() => setRun((r) => r + 1)}>
          Restart
        </button>
        {stages > 1 && (
          <label className="small" style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input type="checkbox" checked={onlyStage} onChange={(e) => setOnlyStage(e.target.checked)} />
            Only stage {stage + 1}
          </label>
        )}
        <label className="small" style={{ display: "flex", gap: 6, alignItems: "center" }} title="See the hints as if the child had already made mistakes">
          Start after
          <select value={mistakes} onChange={(e) => setMistakes(Number(e.target.value))} data-pst="preview-mistakes">
            {[0, 1, 2, 3, 4, 5, 6].map((n) => (
              <option key={n} value={n}>
                {n} mistake{n === 1 ? "" : "s"}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="pst-phones" data-pst="phones">
        {PHONES.map((p) => (
          <div key={p.label} style={{ width: p.w * scale, height: p.h * scale + 30 }}>
            <PhoneFrame lesson={lesson} phone={p} scale={scale} lang={lang} run={run} mistakes={mistakes} onAttempt={(e) => setAttempts((a) => [e, ...a].slice(0, 12))} {...(soundUrl ? { soundUrl } : {})} />
          </div>
        ))}
      </div>
      <PlayLog attempts={attempts} />
    </div>
  );
}

function PhoneFrame({ lesson, phone, scale, lang, run, mistakes, onAttempt, soundUrl }: { lesson: Lesson; phone: { w: number; h: number; label: string }; scale: number; lang: string; run: number; mistakes: number; onAttempt: (e: AttemptEvent) => void; soundUrl?: (k: string) => string | undefined }) {
  const ref = useRef<HTMLDivElement>(null);
  const [issues, setIssues] = useState<RenderIssue[] | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Every stage's players matter (the check runs on whichever stage is showing).
    const touchable = [...new Set([lesson.interaction, ...(lesson.stages ?? []).map((s) => s.interaction)].flatMap((i) => i.who))];
    const relevant = [...new Set([...touchable, ...("holder" in lesson.scene.ball ? [lesson.scene.ball.holder] : [])])];
    const run = () => {
      const p = el.querySelector("[data-pss=player]");
      const ph = p?.getAttribute("data-phase");
      if (p && (ph === "task" || ph === "result")) setTimeout(() => setIssues(checkRender(p, { relevant, touchable })), 450);
    };
    const mo = new MutationObserver(run);
    mo.observe(el, { subtree: true, attributes: true, attributeFilter: ["data-phase"] });
    run();
    return () => mo.disconnect();
  }, [lesson]);
  return (
    <div>
      <div className="pst-phone" style={{ width: phone.w, height: phone.h, transform: `scale(${scale})`, transformOrigin: "top left" }} ref={ref}>
        <LessonPlayer key={`${run}-${mistakes}-${JSON.stringify(lesson).length}`} lesson={lesson} lang={lang} onAttempt={onAttempt} previewWrong={mistakes} {...(soundUrl ? { assets: { soundUrl } } : {})} />
      </div>
      <p className="pst-phone-cap" style={{ marginTop: phone.h * (scale - 1) + 14 }}>
        {phone.label} {phone.w}×{phone.h}:{" "}
        {issues === null ? "layout not checked yet" : issues.length === 0 ? <span style={{ color: "var(--ok)" }}>layout OK</span> : <span style={{ color: "var(--warn)" }}>{issues.map((i) => i.message).join("; ")}</span>}
      </p>
    </div>
  );
}

function PlayLog({ attempts }: { attempts: AttemptEvent[] }) {
  if (!attempts.length) return null;
  return (
    <div className="pst-hud">
      {attempts.slice(0, 4).map((a, i) => (
        <span key={i} className={a.result === "wrong" ? "badc" : "good"}>
          {a.stage > 1 ? `Stage ${a.stage} · ` : ""}Try {a.attempt}: {a.result}
          {a.hintLevel ? ` · hint ${a.hintLevel}` : ""}
          {a.failKey ? ` (${a.failKey})` : ""}
        </span>
      ))}
    </div>
  );
}

/** Left panel in play-test mode: the random child. */
export function PlayPanel() {
  const lesson = useStudio((s) => s.lesson);
  const { adapters } = useEnv();
  const { report } = useDerived();
  const pitchTask = !lesson.app || !adapters.app || adapters.app.hasPitchTask(lesson);
  const [results, setResults] = useState<ReturnType<typeof randomChild> | null>(null);
  const [seed, setSeed] = useState(1);
  const valid = report ? !report.errors.some((e) => e.check === "schema" || e.check === "geometry") : false;
  const counts = results?.reduce((m, r) => ({ ...m, [r.verdict.result]: (m[r.verdict.result] ?? 0) + 1 }), {} as Record<string, number>);
  return (
    <div>
      <Section title="Play it like a child">
        <p className="small muted">Play with the mouse, as a child plays with a finger. Every Check shows its result at the bottom of the pitch.</p>
      </Section>
      {pitchTask && <Section title="Random child">
        <p className="small muted">Drops 20 answers near your solution and shows how each one is judged.</p>
        <button
          type="button"
          className="pst-btn primary"
          disabled={!valid}
          onClick={() => {
            setResults(randomChild(lesson, 20, seed));
            setSeed((s) => s + 1);
          }}
        >
          Run 20 answers
        </button>
        {counts && (
          <p>
            <span style={{ color: "var(--ok)" }}>{counts.correct ?? 0} correct</span>, <span style={{ color: "var(--warn)" }}>{counts.almost ?? 0} almost</span>, <span style={{ color: "var(--bad)" }}>{counts.wrong ?? 0} wrong</span>
          </p>
        )}
        <ul className="pst-list small">
          {results?.map((r, i) => (
            <li key={i} style={{ color: r.verdict.result === "wrong" ? "var(--bad)" : r.verdict.result === "almost" ? "var(--warn)" : "var(--ok)" }}>
              {i + 1}. {r.verdict.result}
              {r.verdict.failKey ? `: ${r.verdict.failKey}` : r.verdict.almostKey ? ` (${r.verdict.almostKey})` : ""}
              <span className="muted"> {describe(r.answer)}</span>
            </li>
          ))}
        </ul>
      </Section>}
    </div>
  );
}

function describe(a: ReturnType<typeof randomChild>[number]["answer"]): string {
  switch (a.type) {
    case "drag":
      return Object.entries(a.moves)
        .map(([id, m]) => `${id} → (${m.at.x.toFixed(0)}, ${m.at.y.toFixed(0)})`)
        .join(", ");
    case "path":
      return `run of ${a.path.length} points`;
    case "pass_sequence":
      return a.sequence.join(" → ");
    case "choose":
      return `option ${a.pick}`;
    case "tap_target":
      return typeof a.pick === "string" ? a.pick : `(${a.pick.x.toFixed(0)}, ${a.pick.y.toFixed(0)})`;
    case "pass_space":
      return `pass to (${a.to.x.toFixed(0)}, ${a.to.y.toFixed(0)})`;
    case "dribble": {
      const end = a.path[a.path.length - 1]!;
      const r = a.release === undefined ? "" : typeof a.release === "string" ? `, pass to ${a.release}` : `, pass to (${a.release.x.toFixed(0)}, ${a.release.y.toFixed(0)})`;
      return `carry to (${end.x.toFixed(0)}, ${end.y.toFixed(0)})${r}`;
    }
  }
}
