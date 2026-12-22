import { useEffect, useMemo, useRef, useState } from "react";
import type { AppAdapter } from "@pss/schema";
import { useStudio } from "../context";

const PHONES = [
  { id: "small", w: 360, h: 640, label: "Small phone" },
  { id: "normal", w: 390, h: 844, label: "Normal phone" },
  { id: "large", w: 430, h: 932, label: "Large phone" },
] as const;

const LANGS = [
  { id: "ka", label: "ქართული" },
  { id: "en", label: "English" },
  { id: "ru", label: "Русский" },
  { id: "tr", label: "Türkçe" },
] as const;

/** One try on the phone, as the app's test page reports it. */
interface Try {
  attempt: number;
  result: "correct" | "almost" | "wrong";
  key: string;
}

/**
 * Play-test with the app itself (D24): the page runs the app's own puzzle screen and scoring in a
 * frame of a phone's size. The Studio sends it the puzzle in the app's format, so what the coach
 * tests is what the child gets.
 */
export function AppPhone({ app }: { app: AppAdapter }) {
  const doc = useStudio((s) => s.doc);
  const [lang, setLang] = useState<string>("ka");
  const [phoneId, setPhoneId] = useState<string>("normal");
  const [run, setRun] = useState(0);
  const [sound, setSound] = useState(true);
  const [ready, setReady] = useState(false);
  const [tries, setTries] = useState<Try[]>([]);
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.8);
  const phone = PHONES.find((p) => p.id === phoneId) ?? PHONES[1];

  const puzzle = useMemo(() => {
    try {
      return { json: JSON.stringify(app.toApp(doc)), error: null };
    } catch (e) {
      return { json: null, error: (e as Error).message };
    }
  }, [app, doc]);

  useEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => setScale(Math.min(1, (el.clientHeight - 110) / phone.h, (el.clientWidth - 60) / phone.w)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [phone]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.source !== frame.current?.contentWindow || e.origin !== location.origin) return;
      const m = e.data as { type?: string } & Try;
      if (m.type === "steadyball:ready") setReady(true);
      if (m.type === "steadyball:try") setTries((t) => [{ attempt: m.attempt, result: m.result, key: m.key }, ...t].slice(0, 4));
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);

  // A new puzzle, language, size or Restart starts it from the beginning.
  useEffect(() => {
    if (!ready || !puzzle.json) return;
    setTries([]);
    frame.current?.contentWindow?.postMessage({ type: "steadyball:play", challenge: JSON.parse(puzzle.json), lang, muted: !sound, run }, location.origin);
  }, [ready, puzzle.json, lang, sound, run, phone]);

  return (
    <div className="pst-main" ref={box} data-pst="app-phone">
      <div className="pst-viewbar">
        {LANGS.map((l) => (
          <button key={l.id} type="button" className={`pst-btn sm${lang === l.id ? " on" : ""}`} aria-pressed={lang === l.id} onClick={() => setLang(l.id)}>
            {l.label}
          </button>
        ))}
        <select aria-label="Phone size" value={phoneId} onChange={(e) => setPhoneId(e.target.value)}>
          {PHONES.map((p) => (
            <option key={p.id} value={p.id}>
              {p.label} {p.w}×{p.h}
            </option>
          ))}
        </select>
        <button type="button" className="pst-btn sm" aria-pressed={sound} onClick={() => setSound((s) => !s)}>
          Sound {sound ? "on" : "off"}
        </button>
        <button type="button" className="pst-btn sm" onClick={() => setRun((r) => r + 1)}>
          Restart
        </button>
      </div>
      <div className="pst-phones" data-pst="phones">
        {puzzle.error !== null && (
          <p className="muted" role="alert">
            The app can't play this yet: {puzzle.error}
          </p>
        )}
        {/* Kept while there is a problem, so the app doesn't have to open again after the fix. */}
        <div style={{ width: phone.w * scale, height: phone.h * scale, display: puzzle.error === null ? undefined : "none" }}>
          <div className="pst-phone" style={{ width: phone.w, height: phone.h, transform: `scale(${scale})`, transformOrigin: "top left" }}>
            <iframe ref={frame} src={app.testUrl} title="The puzzle in the app" allow="autoplay" style={{ display: "block", width: "100%", height: "100%", border: 0 }} />
          </div>
        </div>
      </div>
      {tries.length > 0 && (
        <div className="pst-hud" aria-live="polite">
          {tries.map((t) => (
            <span key={t.attempt} className={t.result === "correct" ? "good" : "badc"}>
              Try {t.attempt}: {t.result}
              {t.key.startsWith("fail.") ? ` (${t.key.slice(5)})` : ""}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
