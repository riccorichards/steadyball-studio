import { useEffect, useMemo, useRef, useState } from "react";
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

/** Play-test: the real player in two phone frames, with live layout checks. */
export function PlayTest() {
  const lesson = useStudio((s) => s.lesson);
  const { adapters } = useEnv();
  const [lang, setLang] = useState("ka");
  const [run, setRun] = useState(0);
  const [attempts, setAttempts] = useState<AttemptEvent[]>([]);
  const valid = useMemo(() => validateLesson(lesson).ok, [lesson]);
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
      </div>
      <div className="pst-phones" data-pst="phones">
        {PHONES.map((p) => (
          <div key={p.label} style={{ width: p.w * scale, height: p.h * scale + 30 }}>
            <PhoneFrame lesson={lesson} phone={p} scale={scale} lang={lang} run={run} onAttempt={(e) => setAttempts((a) => [e, ...a].slice(0, 12))} {...(soundUrl ? { soundUrl } : {})} />
          </div>
        ))}
      </div>
      <PlayLog attempts={attempts} />
    </div>
  );
}

function PhoneFrame({ lesson, phone, scale, lang, run, onAttempt, soundUrl }: { lesson: Lesson; phone: { w: number; h: number; label: string }; scale: number; lang: string; run: number; onAttempt: (e: AttemptEvent) => void; soundUrl?: (k: string) => string | undefined }) {
  const ref = useRef<HTMLDivElement>(null);
  const [issues, setIssues] = useState<RenderIssue[] | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const relevant = [...new Set([...lesson.interaction.who, ...("holder" in lesson.scene.ball ? [lesson.scene.ball.holder] : [])])];
    const run = () => {
      const p = el.querySelector("[data-pss=player]");
      const ph = p?.getAttribute("data-phase");
      if (p && (ph === "task" || ph === "result")) setTimeout(() => setIssues(checkRender(p, { relevant, touchable: lesson.interaction.who })), 450);
    };
    const mo = new MutationObserver(run);
    mo.observe(el, { subtree: true, attributes: true, attributeFilter: ["data-phase"] });
    run();
    return () => mo.disconnect();
  }, [lesson]);
  return (
    <div>
      <div className="pst-phone" style={{ width: phone.w, height: phone.h, transform: `scale(${scale})`, transformOrigin: "top left" }} ref={ref}>
        <LessonPlayer key={`${run}-${JSON.stringify(lesson).length}`} lesson={lesson} lang={lang} onAttempt={onAttempt} {...(soundUrl ? { assets: { soundUrl } } : {})} />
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
          Try {a.attempt}: {a.result}
          {a.failKey ? ` (${a.failKey})` : ""}
        </span>
      ))}
    </div>
  );
}

/** Left panel in play-test mode: the random child. */
export function PlayPanel() {
  const lesson = useStudio((s) => s.lesson);
  const { report } = useDerived();
  const [results, setResults] = useState<ReturnType<typeof randomChild> | null>(null);
  const [seed, setSeed] = useState(1);
  const valid = report ? !report.errors.some((e) => e.check === "schema" || e.check === "geometry") : false;
  const counts = results?.reduce((m, r) => ({ ...m, [r.verdict.result]: (m[r.verdict.result] ?? 0) + 1 }), {} as Record<string, number>);
  return (
    <div>
      <Section title="Play it like a child">
        <p className="small muted">Play on both phones with the mouse. Every Check shows its result at the bottom of the pitch.</p>
      </Section>
      <Section title="Random child">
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
      </Section>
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
  }
}
