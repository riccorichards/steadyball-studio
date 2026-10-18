import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react";
import confetti from "canvas-confetti";
import {
  angleTo,
  clampToPitch,
  dist,
  DRAG_LIFT_PX,
  inShape,
  LANE_CLEARANCE_M,
  pathLengthM,
  pointAtDistanceM,
  resolveLandmark,
  segmentClearance,
  smoothPath,
  TOUCH_TARGET_PX,
  type P,
} from "@pss/geometry";
import type { Answer, Lesson } from "@pss/schema";
import { judge, startAnswer, type Verdict } from "@pss/rules";
import { frameAt, freezeState, initialState, playOutcome, simulate, snapshot, type SimEvent, type SimResult, type SimState } from "@pss/sim";
import { Sounds, vibrate, type PlayerAssets } from "./audio";
import { Pitch } from "./Pitch";
import { Ball, Ghost, OptionMark, PassLine, RotateHandle, RunPath, shapeToSvg, Token, type Pos, type TokenMeta } from "./Scene";
import { t as tr, UI } from "./text";
import { COLORS, injectCss } from "./theme";
import { usePlayback } from "./usePlayback";
import { clientToPitch, lerpBox, rectAround, viewBoxFor, type ViewBox } from "./viewport";

export interface AttemptEvent {
  lessonId: string;
  /** 1 for the first try. */
  attempt: number;
  answer: Answer;
  result: Verdict["result"];
  failKey?: string;
  almostKey?: string;
  /** Time from the task appearing to Check. */
  msOnTask: number;
  timedOut: boolean;
}

export interface CompleteEvent {
  lessonId: string;
  result: "correct" | "almost";
  attempts: number;
  xp: number;
  msTotal: number;
}

export interface LessonPlayerProps {
  lesson: Lesson;
  /** Text language; falls back to Georgian, then English. */
  lang?: string;
  assets?: PlayerAssets;
  muted?: boolean;
  onAttempt?: (e: AttemptEvent) => void;
  onComplete?: (e: CompleteEvent) => void;
  /** The host decides what "next" means. Hidden when not given. */
  onNext?: () => void;
  /** Start straight at the task (Studio previews, tests). */
  skipIntro?: boolean;
  className?: string;
  style?: CSSProperties;
}

type Phase = "intro" | "task" | "outcome" | "result";
type Drag = { at: P; facing: number };
type Gesture =
  | { mode: "drag"; id: string; pointerId: number; lift: number; from: P }
  | { mode: "rotate"; id: string; pointerId: number }
  | { mode: "path"; pointerId: number };

const OPTION_LETTERS = ["A", "B", "C", "D"];
const ease = (u: number) => 1 - (1 - u) ** 3;

function reducedMotion() {
  try {
    return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** The child-facing lesson player. Fills its container; size the container 9:16. */
export function LessonPlayer(props: LessonPlayerProps) {
  const { lesson, lang = "ka" } = props;
  const it = lesson.interaction;
  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const confettiRef = useRef<HTMLCanvasElement>(null);
  const sounds = useMemo(() => new Sounds(props.assets), [props.assets]);
  sounds.muted = !!props.muted;
  useEffect(() => () => sounds.dispose(), [sounds]);
  useLayoutEffect(() => injectCss(rootRef.current?.ownerDocument), []);

  // ── Size and camera ──────────────────────────────────────────
  const [size, setSize] = useState({ w: 360, h: 640 });
  useLayoutEffect(() => {
    const el = rootRef.current;
    if (!el) return;
    const measure = () => {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) setSize({ w: r.width, h: r.height });
    };
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const focusBox = useMemo(() => viewBoxFor(lesson.scene.camera.focus, size), [lesson, size]);

  // ── Simulation ───────────────────────────────────────────────
  const meta = useMemo<Record<string, TokenMeta>>(
    () => Object.fromEntries(lesson.scene.players.map((p) => [p.id, { id: p.id, team: p.team, number: p.number, ...(p.isGK ? { isGK: true } : {}), ...(p.highlight ? { highlight: true } : {}) }])),
    [lesson],
  );
  const freeze = useMemo(() => freezeState(lesson), [lesson]);
  const introSim = useMemo(() => simulate(lesson, lesson.intro, { start: initialState(lesson) }), [lesson]);
  const touchable = useMemo(() => new Set(it.who), [it]);

  // ── State ────────────────────────────────────────────────────
  const [phase, setPhase] = useState<Phase>(props.skipIntro ? "task" : "intro");
  const [frozen, setFrozen] = useState(false);
  const [drags, setDrags] = useState<Record<string, Drag>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [path, setPath] = useState<P[]>([]);
  const [sequence, setSequence] = useState<string[]>(() => (freeze.ball.holder ? [freeze.ball.holder] : []));
  const [pick, setPick] = useState<string | P | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [outcome, setOutcome] = useState<SimResult | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [fx, setFx] = useState({ goal: 0, flood: 0, shake: false });
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);
  const gesture = useRef<Gesture | null>(null);
  const taskStart = useRef(0);
  const lessonStart = useRef(Date.now());
  const completed = useRef(false);
  const openLanes = useRef(new Set<string>());

  // Reset everything when the lesson changes.
  useEffect(() => {
    setPhase(props.skipIntro ? "task" : "intro");
    setDrags({});
    setSelected(null);
    setPath([]);
    setSequence(freeze.ball.holder ? [freeze.ball.holder] : []);
    setPick(null);
    setVerdict(null);
    setOutcome(null);
    setAttempts(0);
    completed.current = false;
    lessonStart.current = Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson]);

  const resetTask = useCallback(() => {
    setDrags({});
    setSelected(null);
    setPath([]);
    setSequence(freeze.ball.holder ? [freeze.ball.holder] : []);
    setPick(null);
    setVerdict(null);
    setOutcome(null);
    setShowHint(false);
    openLanes.current.clear();
    setPhase("task");
  }, [freeze]);

  // ── Intro playback, then the freeze moment ───────────────────
  const introT = usePlayback(introSim, {
    playing: phase === "intro",
    onEnd: () => {
      setFrozen(true);
      setTimeout(() => setFrozen(false), 550);
      setPhase("task");
    },
  });

  useEffect(() => {
    if (phase !== "task") return;
    taskStart.current = Date.now();
    const limit = lesson.timing?.timeLimitMs;
    if (!limit) {
      setTimeLeft(null);
      return;
    }
    setTimeLeft(limit);
    const id = setInterval(() => {
      const left = Math.max(0, limit - (Date.now() - taskStart.current));
      setTimeLeft(left);
      if (left === 0) {
        clearInterval(id);
        submitRef.current(true);
      }
    }, 100);
    return () => clearInterval(id);
  }, [phase, lesson]);

  // ── Positions on screen ──────────────────────────────────────
  const taskPositions = useMemo(() => {
    const out: Record<string, Pos> = {};
    for (const [id, p] of Object.entries(freeze.players)) {
      const d = drags[id];
      out[id] = d ? { x: d.at.x, y: d.at.y, facing: d.facing } : { x: p.at.x, y: p.at.y, facing: p.facing };
    }
    return out;
  }, [freeze, drags]);

  // Path tasks: show the runner at the start of the run; the run plays in the outcome.
  const taskBall = useMemo<P>(() => {
    const h = freeze.ball.holder;
    return h && taskPositions[h] ? taskPositions[h] : freeze.ball.at;
  }, [freeze, taskPositions]);

  // ── Outcome playback ─────────────────────────────────────────
  const slowFrom = useMemo(() => {
    if (!outcome || !verdict?.solved) return Infinity;
    const passes = outcome.events.filter((e) => e.kind === "pass");
    return passes.length ? passes[passes.length - 1]!.t : Infinity;
  }, [outcome, verdict]);

  const onOutcomeEvent = useCallback(
    (e: SimEvent) => {
      if (e.kind === "pass") {
        sounds.play("kick");
        if (e.intercepted) setTimeout(() => sounds.play("oooh"), 350);
      } else if (e.kind === "shot") {
        if (e.result === "goal") {
          sounds.play("net");
          sounds.play("roar");
          vibrate([30, 40, 60]);
          setFx((f) => ({ goal: f.goal + 1, flood: f.flood + 1, shake: !reducedMotion() }));
          setTimeout(() => setFx((f) => ({ ...f, shake: false })), 500);
          if (confettiRef.current?.getContext?.("2d") && !reducedMotion()) {
            try {
              const fire = confetti.create(confettiRef.current, { resize: true, disableForReducedMotion: true });
              void fire({ particleCount: 90, spread: 75, origin: { y: 0.25 }, colors: [COLORS.home, COLORS.flood, "#ffffff"], scalar: 0.9 })?.catch?.(() => undefined);
            } catch {
              /* no canvas */
            }
          }
        } else sounds.play("oooh");
      } else if (e.kind === "flag") sounds.play("whistle");
    },
    [sounds],
  );

  const outcomeT = usePlayback(outcome, {
    playing: phase === "outcome",
    speedAt: (t) => (t >= slowFrom ? 0.45 : 1),
    onEvent: onOutcomeEvent,
    onEnd: () => setPhase("result"),
  });

  const outcomeBox = useMemo<ViewBox | null>(() => {
    if (!outcome) return null;
    const pts: P[] = [];
    const first = outcome.frames[0];
    const last = outcome.frames[outcome.frames.length - 1];
    for (const f of outcome.frames) pts.push({ x: f.ball.x, y: f.ball.y });
    if (first && last) {
      for (const id of Object.keys(last.players)) {
        const a = first.players[id]!;
        const b = last.players[id]!;
        if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) > 0.5) pts.push(a, b);
      }
    }
    return viewBoxFor(rectAround(lesson.scene.camera.focus, pts), size);
  }, [outcome, lesson, size]);

  // ── What to draw this frame ──────────────────────────────────
  let positions: Record<string, Pos> = taskPositions;
  let ballAt: P = taskBall;
  let trail: P[] = [];
  let vb: ViewBox = focusBox;
  const frameSource = phase === "intro" ? frameAt(introSim, introT) : phase === "outcome" || phase === "result" ? (outcome ? frameAt(outcome, phase === "result" ? outcome.durationMs : outcomeT) : undefined) : undefined;
  if (frameSource) {
    positions = frameSource.players;
    ballAt = { x: frameSource.ball.x, y: frameSource.ball.y };
    if (outcome && phase === "outcome" && !frameSource.ball.holder) {
      const i = Math.round(outcomeT / (1000 / 60));
      for (let k = 6; k >= 1; k--) {
        const f = outcome.frames[Math.max(0, i - k * 2)];
        if (f) trail.push({ x: f.ball.x, y: f.ball.y });
      }
    }
  }
  if ((phase === "outcome" || phase === "result") && outcomeBox) {
    vb = lerpBox(focusBox, outcomeBox, ease(Math.min(1, (phase === "result" ? 9e9 : outcomeT) / 450)));
  }
  const pxPerM = size.w / vb.w;
  // Tokens stay at least 12 px in radius on screen; the ball sits at the carrier's feet.
  const tokenScale = Math.max(1, 12 / (1.1 * pxPerM));
  const holder = phase === "task" ? freeze.ball.holder : frameSource?.ball.holder ?? null;
  if (holder && positions[holder]) {
    const hp = positions[holder]!;
    const r = (hp.facing * Math.PI) / 180;
    const off = 1.55 * tokenScale;
    ballAt = { x: hp.x + (off * Math.sin(r)) / 0.68, y: hp.y + (off * Math.cos(r)) / 1.05 };
  }

  // ── Feedback while dragging: open lanes and shapes ───────────
  const lanes = useMemo(() => {
    if (phase !== "task" || (it.type !== "drag" && it.type !== "path")) return [];
    const opp = (team: string) => Object.entries(taskPositions).filter(([id]) => meta[id]?.team !== team).map(([id, p]) => ({ x: p.x, y: p.y, id }));
    return lesson.rules
      .filter((r): r is Extract<Lesson["rules"][number], { type: "lane_open" }> => r.type === "lane_open")
      // Only lanes the child has changed: an untouched scene gives nothing away.
      .filter((r) => r.params.to in drags || r.params.from in drags || (it.type === "path" && touchable.has(r.params.to)))
      .map((r) => {
        const a = taskPositions[r.params.from]!;
        const b = taskPositions[r.params.to]!;
        const c = segmentClearance(a, b, opp(meta[r.params.from]!.team));
        return { key: `${r.params.from}>${r.params.to}`, from: r.params.from, a, b, open: c.min >= (r.params.clearanceM ?? LANE_CLEARANCE_M) };
      });
  }, [phase, it.type, lesson, taskPositions, touchable, meta, drags]);

  useEffect(() => {
    for (const l of lanes) {
      const was = openLanes.current.has(l.key);
      if (l.open && !was && Object.keys(drags).length) {
        sounds.play("ding");
        vibrate(12);
      }
      if (l.open) openLanes.current.add(l.key);
      else openLanes.current.delete(l.key);
    }
  }, [lanes, drags, sounds]);

  const triangle = useMemo(() => {
    const open = lanes.filter((l) => l.open);
    const byPasser = new Map<string, typeof open>();
    for (const l of open) byPasser.set(l.from, [...(byPasser.get(l.from) ?? []), l]);
    for (const [, ls] of byPasser) if (ls.length >= 2) return [ls[0]!.a, ls[0]!.b, ls[1]!.b];
    return null;
  }, [lanes]);

  // ── Pointer input ────────────────────────────────────────────
  const toPitch = (e: { clientX: number; clientY: number }): P => {
    const r = svgRef.current!.getBoundingClientRect();
    return clientToPitch(e.clientX, e.clientY, r, vb);
  };
  const rotateDistM = Math.max(3, 40 / pxPerM);
  const nearest = (pt: P, ids: Iterable<string>, maxPx = TOUCH_TARGET_PX) => {
    let best: string | null = null;
    let bd = Infinity;
    for (const id of ids) {
      const p = positions[id];
      if (!p) continue;
      const d = dist(pt, p) * pxPerM;
      if (d < bd) {
        bd = d;
        best = id;
      }
    }
    return bd <= maxPx ? best : null;
  };
  const handlePos = (id: string): P => {
    const p = positions[id]!;
    const r = (p.facing * Math.PI) / 180;
    return { x: p.x + (rotateDistM * Math.sin(r)) / 0.68, y: p.y + (rotateDistM * Math.cos(r)) / 1.05 };
  };

  const onPointerDown = (e: RPointerEvent<SVGSVGElement>) => {
    sounds.unlock();
    if (phase !== "task") return;
    const pt = toPitch(e);
    const capture = () => {
      try {
        (e.currentTarget as Element).setPointerCapture(e.pointerId);
      } catch {
        /* jsdom */
      }
    };
    switch (it.type) {
      case "drag": {
        if (it.allowRotate && selected && dist(pt, handlePos(selected)) * pxPerM <= 26) {
          gesture.current = { mode: "rotate", id: selected, pointerId: e.pointerId };
          capture();
          return;
        }
        const id = nearest(pt, it.who);
        if (!id) return;
        const lift = e.pointerType === "mouse" ? 0 : DRAG_LIFT_PX / pxPerM;
        gesture.current = { mode: "drag", id, pointerId: e.pointerId, lift, from: { x: positions[id]!.x, y: positions[id]!.y } };
        setSelected(id);
        capture();
        moveDrag(id, pt, lift);
        return;
      }
      case "path": {
        const who = it.who[0]!;
        const start = freeze.players[who]!.at;
        gesture.current = { mode: "path", pointerId: e.pointerId };
        setPath([start, clampToPitch(pt)]);
        capture();
        return;
      }
      case "pass_sequence": {
        const id = nearest(pt, it.who);
        if (id && id !== sequence[sequence.length - 1]) {
          setSequence((s) => [...s, id]);
          sounds.play("kick");
          vibrate(10);
        }
        return;
      }
      case "choose": {
        let best: string | null = null;
        let bd = Infinity;
        for (const o of it.options ?? []) {
          const d = dist(pt, o.at) * pxPerM;
          if (d < bd) {
            bd = d;
            best = o.id;
          }
        }
        if (best && bd <= TOUCH_TARGET_PX) {
          setPick(best);
          vibrate(10);
        }
        return;
      }
      case "tap_target": {
        const id = nearest(pt, Object.keys(positions));
        setPick(id ?? pt);
        vibrate(10);
        return;
      }
    }
  };

  const moveDrag = (id: string, pt: P, lift: number) => {
    const at = clampToPitch({ x: pt.x, y: pt.y + lift / 1.05 });
    setDrags((d) => ({ ...d, [id]: { at, facing: d[id]?.facing ?? positions[id]!.facing } }));
  };

  const onPointerMove = (e: RPointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return;
    const pt = toPitch(e);
    if (g.mode === "drag") moveDrag(g.id, pt, g.lift);
    else if (g.mode === "rotate") {
      const p = positions[g.id]!;
      const facing = angleTo(p, pt);
      setDrags((d) => ({ ...d, [g.id]: { at: d[g.id]?.at ?? { x: p.x, y: p.y }, facing } }));
    } else if (g.mode === "path") {
      setPath((cur) => {
        const last = cur[cur.length - 1];
        const q = clampToPitch(pt);
        if (last && dist(last, q) < 0.5) return cur;
        const max = it.path?.maxLengthM ?? 45;
        if (pathLengthM(cur) + (last ? dist(last, q) : 0) > max) return cur;
        return [...cur, q];
      });
    }
  };

  const onPointerUp = (e: RPointerEvent<SVGSVGElement>) => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return;
    gesture.current = null;
    if (g.mode === "drag") {
      const d = drags[g.id];
      if (d && it.bounds) {
        const shape = "landmark" in it.bounds ? resolveLandmark(it.bounds.landmark, snapshot(freeze)) : ({ kind: "rect", ...it.bounds } as const);
        if (!inShape(d.at, shape)) {
          // Outside the allowed area: snap back. Not a failed attempt.
          setDrags((all) => {
            const next = { ...all };
            if (dist(g.from, freeze.players[g.id]!.at) < 1e-6) delete next[g.id];
            else next[g.id] = { at: g.from, facing: all[g.id]?.facing ?? freeze.players[g.id]!.facing };
            return next;
          });
          vibrate([8, 40, 8]);
          return;
        }
      }
      vibrate(10);
    }
  };

  // ── Check ────────────────────────────────────────────────────
  const currentAnswer = (): Answer | null => {
    switch (it.type) {
      case "drag": {
        const moves = Object.fromEntries(Object.entries(drags).filter(([id]) => touchable.has(id)).map(([id, d]) => [id, { at: d.at, facing: d.facing }]));
        return Object.keys(moves).length ? { type: "drag", moves } : null;
      }
      case "path":
        return path.length >= 2 ? { type: "path", who: it.who[0]!, path: path.slice(1) } : null;
      case "pass_sequence":
        return sequence.length >= 2 ? { type: "pass_sequence", sequence } : null;
      case "choose":
        return typeof pick === "string" ? { type: "choose", pick } : null;
      case "tap_target":
        return pick !== null ? { type: "tap_target", pick } : null;
    }
  };
  const answerReady = phase === "task" && currentAnswer() !== null;

  const submit = (timedOut = false) => {
    if (phase !== "task") return;
    const answer = currentAnswer() ?? startAnswer(lesson, freeze) ?? { type: "pass_sequence" as const, sequence: [] };
    const v = judge(lesson, answer, freeze);
    const n = attempts + 1;
    setAttempts(n);
    setVerdict(v);
    const msOnTask = Date.now() - taskStart.current;
    props.onAttempt?.({
      lessonId: lesson.id,
      attempt: n,
      answer,
      result: v.result,
      ...(v.failKey ? { failKey: v.failKey } : {}),
      ...(v.almostKey ? { almostKey: v.almostKey } : {}),
      msOnTask,
      timedOut,
    });
    // Play the ending from where the judge put everyone (after nudges and snap-backs).
    let played: Answer = answer;
    if (answer.type === "drag") {
      const moves = { ...answer.moves };
      for (const id of v.snappedBack) delete moves[id];
      for (const n2 of v.nudged) moves[n2.id] = { ...moves[n2.id]!, at: n2.to };
      played = { type: "drag", moves };
      setDrags(Object.fromEntries(Object.entries(moves).map(([id, m]) => [id, { at: m.at, facing: m.facing ?? freeze.players[id]!.facing }])));
    }
    setOutcome(playOutcome(lesson, played, v.solved, v.failKey));
    setSelected(null);
    setPhase("outcome");
    if (v.solved && !completed.current) {
      completed.current = true;
      const speed = lesson.rewards.speedBonus;
      const bonus = speed && lesson.meta.level === "recognize" && n === 1 && msOnTask <= speed.underSeconds * 1000 ? speed.xp : 0;
      props.onComplete?.({ lessonId: lesson.id, result: v.result as "correct" | "almost", attempts: n, xp: lesson.rewards.xp + bonus, msTotal: Date.now() - lessonStart.current });
    }
  };
  const submitRef = useRef(submit);
  submitRef.current = submit;

  const replay = () => {
    setOutcome((o) => (o ? { ...o } : o));
    setPhase("outcome");
  };

  // ── Render ───────────────────────────────────────────────────
  const failText = verdict && !verdict.solved ? tr(lesson.text.fail[verdict.failKey ?? ""], lang) : "";
  const almost = verdict?.result === "almost";
  const runPreview = it.type === "path" && path.length >= 2 ? smoothPath(path) : null;
  const passAt = runPreview && it.path?.passAfterM !== undefined ? pointAtDistanceM(runPreview, it.path.passAfterM) : undefined;
  const ids = Object.keys(positions).sort((a, b) => (meta[a]?.highlight ? 1 : 0) - (meta[b]?.highlight ? 1 : 0));
  const overlays = useMemo(() => {
    const snap = snapshot(freeze as SimState);
    return (lesson.scene.overlays ?? []).flatMap((o, i) => {
      try {
        return [{ i, style: o.style ?? "hint", shape: resolveLandmark(o.landmark, snap) }];
      } catch {
        return [];
      }
    });
  }, [lesson, freeze]);
  const timeLimit = lesson.timing?.timeLimitMs;

  return (
    <div
      ref={rootRef}
      className={`pss-root${frozen ? " pss-blur" : ""}${fx.shake ? " pss-shake" : ""}${props.className ? ` ${props.className}` : ""}`}
      style={props.style}
      data-pss="player"
      data-phase={phase}
    >
      <svg
        ref={svgRef}
        className="pss-svg"
        viewBox={`${vb.x.toFixed(3)} ${vb.y.toFixed(3)} ${vb.w.toFixed(3)} ${vb.h.toFixed(3)}`}
        preserveAspectRatio="none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        role="application"
        aria-label={tr(lesson.text.banner, lang)}
      >
        <Pitch netRipple={fx.goal} />
        {overlays.map((o) => (
          <g key={`ov${o.i}`}>
          {shapeToSvg(o.shape, {
            fill: o.style === "zone" ? COLORS.flood : "none",
            fillOpacity: 0.12,
            stroke: o.style === "line" ? "#fff" : COLORS.flood,
            strokeOpacity: 0.7,
            strokeWidth: 0.2,
            strokeDasharray: "1 0.7",
            pointerEvents: "none",
          })}
          </g>
        ))}
        {phase === "task" && triangle && <polygon points={triangle.map((p) => { const s = { sx: p.x * 0.68, sy: (100 - p.y) * 1.05 }; return `${s.sx},${s.sy}`; }).join(" ")} fill={COLORS.flood} fillOpacity={0.12} pointerEvents="none" />}
        {phase === "task" && lanes.filter((l) => l.open).map((l) => <PassLine key={l.key} from={l.a} to={l.b} kind="lane" />)}
        {phase === "task" && Object.keys(drags).map((id) => <Ghost key={`g${id}`} at={freeze.players[id]!.at} />)}
        {phase === "task" && runPreview && <RunPath path={runPreview} {...(passAt ? { passAt } : {})} />}
        {phase === "task" && it.type === "pass_sequence" && sequence.slice(1).map((id, i) => <PassLine key={`s${i}`} from={positions[sequence[i]!]!} to={positions[id]!} kind="arrow" />)}
        {phase === "task" && it.type === "choose" && it.options?.map((o, i) => <OptionMark key={o.id} at={o.at} label={OPTION_LETTERS[i] ?? o.id} picked={pick === o.id} />)}
        {phase === "task" && it.type === "tap_target" && pick !== null && typeof pick !== "string" && <circle cx={pick.x * 0.68} cy={(100 - pick.y) * 1.05} r={1.5} fill="none" stroke={COLORS.flood} strokeWidth={0.3} />}
        {ids.map((id) => {
          const m = meta[id];
          const p = positions[id];
          if (!m || !p) return null;
          const isTouch = phase === "task" && touchable.has(id) && it.type !== "tap_target";
          const isSel = (phase === "task" && selected === id) || (it.type === "tap_target" && pick === id) || (it.type === "pass_sequence" && phase === "task" && sequence.includes(id) && sequence.length > 1);
          return <Token key={id} meta={m} pos={p} touchable={isTouch} selected={isSel} scale={tokenScale} />;
        })}
        <Ball at={ballAt} trail={trail} scale={tokenScale} />
        {phase === "task" && it.type === "drag" && it.allowRotate && selected && positions[selected] && <RotateHandle at={positions[selected]!} facing={positions[selected]!.facing} distM={rotateDistM} />}
      </svg>

      <canvas ref={confettiRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />
      <div className={`pss-flood${fx.flood ? " pss-in" : ""}`} key={`f${fx.flood}`} />
      <div className={`pss-goal${fx.goal ? " pss-in" : ""}`} key={`g${fx.goal}`} data-pss-text="goal" aria-hidden={!fx.goal}>
        {tr(UI.goal, lang)}
      </div>

      <div className={`pss-banner${phase === "task" || phase === "outcome" ? " pss-in" : ""}`} data-pss-text="banner" role="status">
        <span className="pss-banner-text">{showHint && lesson.text.hint ? tr(lesson.text.hint, lang) : tr(lesson.text.banner, lang)}</span>
        {lesson.text.hint && phase === "task" && (
          <button type="button" className="pss-hint" aria-label={tr(UI.hint, lang)} aria-pressed={showHint} onClick={() => setShowHint((s) => !s)}>
            ?
          </button>
        )}
        {timeLimit && timeLeft !== null && phase === "task" && (
          <span className="pss-timer" aria-hidden>
            <i style={{ transform: `scaleX(${timeLeft / timeLimit})` }} />
          </span>
        )}
      </div>

      {phase === "task" && (
        <div className="pss-bar" data-pss-text="bar">
          {it.type === "pass_sequence" && sequence.length > 1 && (
            <button type="button" className="pss-btn pss-btn-ghost" onClick={() => setSequence((s) => s.slice(0, -1))}>
              {tr(UI.undo, lang)}
            </button>
          )}
          {it.type === "path" && path.length > 1 && (
            <button type="button" className="pss-btn pss-btn-ghost" onClick={() => setPath([])}>
              {tr(UI.clear, lang)}
            </button>
          )}
          <button type="button" className="pss-btn pss-btn-main" data-pss="check" disabled={!answerReady} onClick={() => submit(false)}>
            {tr(UI.check, lang)}
          </button>
        </div>
      )}

      {phase === "result" && verdict && !verdict.solved && (
        <div className="pss-sheet pss-in" data-pss-text="fail" role="alert">
          <p className="pss-sheet-msg">
            <span className="pss-dot" style={{ background: COLORS.wrong }} />
            <span>{timeLeft === 0 ? tr(UI.timeUp, lang) : failText}</span>
          </p>
          <div className="pss-bar">
            <button type="button" className="pss-btn pss-btn-main" data-pss="retry" onClick={resetTask} autoFocus>
              {tr(UI.tryAgain, lang)}
            </button>
          </div>
        </div>
      )}

      {phase === "result" && verdict?.solved && (
        <div className="pss-modal pss-in" data-pss-text="victory" role="dialog" aria-modal="true">
          <div className="pss-card">
            <p className="pss-xp">
              +{lesson.rewards.xp}
              <small>XP</small>
            </p>
            <p className="pss-line">{tr(lesson.text.lessonLine, lang)}</p>
            <p className="pss-sub">{almost ? `${tr(UI.almostTitle, lang)} ${tr(lesson.text.almost, lang)}`.trim() : tr(lesson.text.success, lang)}</p>
            <div className="pss-bar">
              <button type="button" className="pss-btn pss-btn-ghost" data-pss="replay" onClick={replay}>
                {tr(UI.watchAgain, lang)}
              </button>
              {props.onNext && (
                <button type="button" className="pss-btn pss-btn-main" data-pss="next" onClick={props.onNext} autoFocus>
                  {tr(UI.next, lang)}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
