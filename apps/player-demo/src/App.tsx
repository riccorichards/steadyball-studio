import { useEffect, useMemo, useRef, useState } from "react";
import { LessonPlayer, t, type AttemptEvent, type CompleteEvent } from "@pss/player";
import { validateLesson, type Lesson } from "@pss/schema";
import { checkRender, type RenderIssue } from "@pss/checker-render";

// Every fixture lesson in the repo.
const files = import.meta.glob("../../../fixtures/*.lesson.json", { eager: true, import: "default" }) as Record<string, unknown>;
const LESSONS: Lesson[] = Object.values(files).flatMap((raw) => {
  const r = validateLesson(raw);
  return r.ok ? [r.value] : [];
});

const PHONES = {
  small: { w: 360, h: 640, label: "360 × 640" },
  large: { w: 430, h: 932, label: "430 × 932" },
} as const;

type LogLine = { kind: "attempt"; e: AttemptEvent } | { kind: "complete"; e: CompleteEvent };

const isPhone = () => typeof window !== "undefined" && window.matchMedia("(max-width: 600px)").matches;

export function App() {
  const [index, setIndex] = useState(0);
  const [lang, setLang] = useState<"ka" | "en">("ka");
  const [phone, setPhone] = useState<keyof typeof PHONES>("small");
  const [muted, setMuted] = useState(false);
  const [run, setRun] = useState(0);
  const [log, setLog] = useState<LogLine[]>([]);
  const [layout, setLayout] = useState<RenderIssue[] | null>(null);
  const [fullScreen] = useState(isPhone);
  const frame = useRef<HTMLDivElement>(null);
  const lesson = LESSONS[index]!;

  const next = () => {
    setIndex((i) => (i + 1) % LESSONS.length);
    setRun((r) => r + 1);
  };

  // Run the layout checks whenever the task screen (or a result) is showing.
  useEffect(() => {
    const el = frame.current;
    if (!el) return;
    const player = () => el.querySelector("[data-pss=player]");
    // Story lessons: every stage's players matter.
    const touchable = [...new Set([lesson.interaction, ...(lesson.stages ?? []).map((st) => st.interaction)].flatMap((i) => i.who))];
    const relevant = [...new Set([...touchable, ...("holder" in lesson.scene.ball ? [lesson.scene.ball.holder] : [])])];
    const check = () => {
      const p = player();
      const ph = p?.getAttribute("data-phase");
      if (p && (ph === "task" || ph === "result")) {
        // Wait for the banner to finish sliding in.
        setTimeout(() => setLayout(checkRender(p, { relevant, touchable })), 450);
      }
    };
    const mo = new MutationObserver(check);
    mo.observe(el, { subtree: true, attributes: true, attributeFilter: ["data-phase"] });
    check();
    return () => mo.disconnect();
  }, [lesson, run, phone]);

  const player = (
    <LessonPlayer
      key={`${lesson.id}-${run}`}
      lesson={lesson}
      lang={lang}
      muted={muted}
      onAttempt={(e) => setLog((l) => [{ kind: "attempt" as const, e }, ...l].slice(0, 30))}
      onComplete={(e) => setLog((l) => [{ kind: "complete" as const, e }, ...l].slice(0, 30))}
      onNext={next}
    />
  );

  const size = PHONES[phone];
  const summary = useMemo(
    () => LESSONS.map((l) => ({ id: l.id, title: t(l.meta.title, lang), type: l.interaction.type, level: l.meta.level })),
    [lang],
  );

  if (fullScreen) {
    return (
      <div className="full" ref={frame}>
        {player}
      </div>
    );
  }

  return (
    <div className="demo">
      <aside className="panel lessons">
        <h1>Player preview</h1>
        <p className="muted">The reference lessons. Play them as a child would.</p>
        <ul>
          {summary.map((s, i) => (
            <li key={s.id}>
              <button
                type="button"
                className={i === index ? "on" : ""}
                onClick={() => {
                  setIndex(i);
                  setRun((r) => r + 1);
                  setLayout(null);
                }}
              >
                <strong>{s.title}</strong>
                <span>
                  {s.type.replace("_", " ")}, {s.level}
                </span>
              </button>
            </li>
          ))}
        </ul>
        <p className="muted small">On a phone, open this page's network address to play full screen.</p>
      </aside>

      <main className="stage">
        <div className="controls">
          <div className="seg" role="group" aria-label="Phone size">
            {(Object.keys(PHONES) as (keyof typeof PHONES)[]).map((k) => (
              <button type="button" key={k} className={phone === k ? "on" : ""} onClick={() => setPhone(k)}>
                {PHONES[k].label}
              </button>
            ))}
          </div>
          <div className="seg" role="group" aria-label="Language">
            {(["ka", "en"] as const).map((k) => (
              <button type="button" key={k} className={lang === k ? "on" : ""} onClick={() => setLang(k)}>
                {k === "ka" ? "ქართული" : "English"}
              </button>
            ))}
          </div>
          <button type="button" className="plain" onClick={() => setMuted((m) => !m)}>
            {muted ? "Sound off" : "Sound on"}
          </button>
          <button type="button" className="plain" onClick={() => setRun((r) => r + 1)}>
            Restart
          </button>
        </div>
        <div className="phone" style={{ width: size.w, height: size.h }} ref={frame}>
          {player}
        </div>
      </main>

      <aside className="panel log">
        <h2>Layout check</h2>
        {layout === null ? (
          <p className="muted">Runs when the task appears.</p>
        ) : layout.length === 0 ? (
          <p className="ok">No overlapping text, hidden players or small targets.</p>
        ) : (
          <ul className="issues">
            {layout.map((i, k) => (
              <li key={k}>{i.message}</li>
            ))}
          </ul>
        )}
        <h2>Events</h2>
        {log.length === 0 && <p className="muted">Each Check sends an attempt event to the host app.</p>}
        <ul className="events">
          {log.map((l, k) => (
            <li key={k} className={l.kind === "complete" ? "done" : l.e.result}>
              {l.kind === "attempt" ? (
                <>
                  <strong>
                    Attempt {l.e.attempt}: {l.e.result}
                  </strong>
                  {l.e.failKey && <span> ({l.e.failKey})</span>}
                  <span className="muted"> {(l.e.msOnTask / 1000).toFixed(1)} s</span>
                </>
              ) : (
                <>
                  <strong>Completed: +{l.e.xp} XP</strong>
                  <span className="muted"> after {l.e.attempts} attempt(s)</span>
                </>
              )}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
