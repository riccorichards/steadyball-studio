import { useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react";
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
  type Shape,
} from "@pss/geometry";
import type { Answer, Lesson, Script } from "@pss/schema";
import { judge, startAnswer, type Verdict } from "@pss/rules";
import { allStages, DRIBBLE_MAX_M, dribblePath, frameAt, freezeState, initialState, MAX_PASS_M, playOutcome, simulate, snapshot, solutionAnswer, type Frame, type SimEvent, type SimResult, type SimState } from "@pss/sim";
import { cameraAt, captionAt, ease, hasCamera, hasSlowmo, hintState, persistentAt, pulsingAt, revealsAt, speedAt as cueSpeed, spotlightAt, xpAfterHints, zoneShape, type Spot } from "./cinema";
import { Sounds, vibrate, type PlayerAssets } from "./audio";
import { Pitch } from "./Pitch";
import { Ball, Ghost, OptionMark, PassLine, RotateHandle, RunPath, shapeToSvg, Token, VisionCone, type Pos, type TokenMeta } from "./Scene";
import { TOKEN_MAX_R_M, TOKEN_PX, TOKEN_R_M } from "./theme";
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
  /** Stage number (1 = first) and its id, for story lessons. */
  stage: number;
  stageId?: string;
  /** Hint levels showing when the child pressed Check. */
  hintLevel: number;
}

export interface CompleteEvent {
  lessonId: string;
  result: "correct" | "almost";
  attempts: number;
  xp: number;
  msTotal: number;
  /** Hint levels used across all stages (each costs 25 % of the XP, floor 25 %). */
  hintLevels: number;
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
  /** Studio preview: show the hints as if the child had already made this many mistakes. */
  previewWrong?: number;
  className?: string;
  style?: CSSProperties;
}

type Phase = "intro" | "task" | "outcome" | "finale" | "result";
type Drag = { at: P; facing: number };
type Gesture =
  | { mode: "drag"; id: string; pointerId: number; lift: number; from: P }
  | { mode: "rotate"; id: string; pointerId: number }
  | { mode: "path"; pointerId: number }
  | { mode: "aim"; pointerId: number };

const OPTION_LETTERS = ["A", "B", "C", "D"];

function reducedMotion() {
  try {
    return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

/** What one stage hands to the next: where everyone ended and where the camera was. */
interface Carry {
  players: Frame["players"];
  ball: P;
  box: ViewBox;
}

interface SolvedInfo {
  result: "correct" | "almost";
  attempts: number;
  hintLevel: number;
  msOnTask: number;
}

interface StageRunProps extends Omit<LessonPlayerProps, "onComplete" | "onAttempt" | "assets" | "muted"> {
  sounds: Sounds;
  stageIndex: number;
  stageCount: number;
  stageId?: string;
  /** The finale, on the last stage only. */
  finale?: Script;
  carry: Carry | null;
  onAttempt: (e: AttemptEvent) => void;
  /** Called when the stage is solved; returns the XP to show when this was the last stage. */
  onSolved: (info: SolvedInfo) => number | undefined;
  onStageDone: (carry: Carry) => void;
}

/**
 * The child-facing lesson player. Fills its container; size the container 9:16.
 * Story lessons play stage after stage; a mistake only repeats the current stage.
 */
export function LessonPlayer(props: LessonPlayerProps) {
  const { lesson } = props;
  const views = useMemo(() => {
    try {
      return allStages(lesson);
    } catch {
      return [lesson];
    }
  }, [lesson]);
  const sounds = useMemo(() => new Sounds(props.assets), [props.assets]);
  sounds.muted = !!props.muted;
  useEffect(() => () => sounds.dispose(), [sounds]);

  const [k, setK] = useState(0);
  const [carry, setCarry] = useState<Carry | null>(null);
  const agg = useRef({ attempts: 0, hints: 0, almost: false, start: Date.now(), done: false });
  useEffect(() => {
    setK(0);
    setCarry(null);
    agg.current = { attempts: 0, hints: 0, almost: false, start: Date.now(), done: false };
  }, [lesson]);

  const idx = Math.min(k, views.length - 1);
  const view = views[idx]!;
  const last = idx === views.length - 1;
  const stageId = idx > 0 ? lesson.stages?.[idx - 1]?.id : undefined;

  const onSolved = (info: SolvedInfo): number | undefined => {
    const a = agg.current;
    a.attempts += info.attempts;
    a.hints += info.hintLevel;
    if (info.result === "almost") a.almost = true;
    if (!last) return undefined;
    const speed = lesson.rewards.speedBonus;
    const bonus = speed && views.length === 1 && lesson.meta.level === "recognize" && info.attempts === 1 && info.msOnTask <= speed.underSeconds * 1000 ? speed.xp : 0;
    const xp = xpAfterHints(lesson.rewards.xp, a.hints) + bonus;
    if (!a.done) {
      a.done = true;
      props.onComplete?.({ lessonId: lesson.id, result: a.almost ? "almost" : "correct", attempts: a.attempts, xp, msTotal: Date.now() - a.start, hintLevels: a.hints });
    }
    return xp;
  };

  return (
    <StageRun
      key={idx}
      {...props}
      lesson={view}
      sounds={sounds}
      stageIndex={idx}
      stageCount={views.length}
      {...(stageId ? { stageId } : {})}
      {...(last && lesson.finale ? { finale: lesson.finale } : {})}
      carry={idx > 0 ? carry : null}
      skipIntro={idx === 0 ? !!props.skipIntro : false}
      onAttempt={(e) => props.onAttempt?.({ ...e, lessonId: lesson.id })}
      onSolved={onSolved}
      onStageDone={(c) => {
        setCarry(c);
        setK((n) => n + 1);
      }}
    />
  );
}

function useClock(active: boolean, durationMs: number): number {
  const [t, setT] = useState(active ? 0 : durationMs);
  useEffect(() => {
    if (!active) return;
    setT(0);
    const t0 = Date.now();
    const raf_ = typeof requestAnimationFrame === "function" ? requestAnimationFrame : (f: FrameRequestCallback) => setTimeout(() => f(Date.now()), 16) as unknown as number;
    const caf = typeof cancelAnimationFrame === "function" ? cancelAnimationFrame : (id: number) => clearTimeout(id);
    let id = 0;
    const tick = () => {
      const e = Date.now() - t0;
      setT(Math.min(durationMs, e));
      if (e < durationMs) id = raf_(tick);
    };
    id = raf_(tick);
    return () => caf(id);
  }, [active, durationMs]);
  return t;
}

const BLEND_MS = 300;
const FREEZE_ZOOM_MS = 500;

function StageRun(props: StageRunProps) {
  const { lesson, lang = "ka", sounds, stageIndex, stageCount, finale, carry } = props;
  const it = lesson.interaction;
  const isLast = stageIndex === stageCount - 1;
  const rootRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const confettiRef = useRef<HTMLCanvasElement>(null);
  const maskId = `pss-spot-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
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
  // D20: how much the screen helps. full = guided, some = challenge, none = puzzle.
  const assist = lesson.assist ?? "full";
  const meta = useMemo<Record<string, TokenMeta>>(
    () =>
      Object.fromEntries(
        lesson.scene.players.map((p) => [p.id, { id: p.id, team: p.team, number: p.number, ...(p.isGK ? { isGK: true } : {}), ...(p.highlight && assist !== "none" ? { highlight: true } : {}), ...(p.role ? { role: p.role } : {}) }]),
      ),
    [lesson, assist],
  );
  const freeze = useMemo(() => freezeState(lesson), [lesson]);
  const introSim = useMemo(() => simulate(lesson, lesson.intro, { start: initialState(lesson), behaviours: "intro" }), [lesson]);
  const touchable = useMemo(() => new Set(it.who), [it]);

  // ── State ────────────────────────────────────────────────────
  const [phase, setPhase] = useState<Phase>(props.skipIntro ? "task" : "intro");
  const [frozen, setFrozen] = useState(false);
  const [drags, setDrags] = useState<Record<string, Drag>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [path, setPath] = useState<P[]>([]);
  const [aim, setAim] = useState<P | null>(null);
  /** Dribble (D21): where the pass at the end of the carry goes (a teammate or a spot). */
  const [rel, setRel] = useState<string | P | null>(null);
  const [movesFlash, setMovesFlash] = useState(0);
  const [sequence, setSequence] = useState<string[]>(() => (freeze.ball.holder ? [freeze.ball.holder] : []));
  const [pick, setPick] = useState<string | P | null>(null);
  const [verdict, setVerdict] = useState<Verdict | null>(null);
  const [outcome, setOutcome] = useState<SimResult | null>(null);
  const [attempts, setAttempts] = useState(0);
  const [fx, setFx] = useState({ goal: 0, flood: 0, shake: false });
  const [timeLeft, setTimeLeft] = useState<number | null>(null);
  const [showHint, setShowHint] = useState(false);
  const [wrong, setWrong] = useState(props.previewWrong ?? 0);
  const [xpShown, setXpShown] = useState<number | null>(null);
  const [finaleSim, setFinaleSim] = useState<SimResult | null>(null);
  const [taskZoom, setTaskZoom] = useState(0);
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
    setAim(null);
    setRel(null);
    setSequence(freeze.ball.holder ? [freeze.ball.holder] : []);
    setPick(null);
    setVerdict(null);
    setOutcome(null);
    setAttempts(0);
    setWrong(props.previewWrong ?? 0);
    setFinaleSim(null);
    completed.current = false;
    lessonStart.current = Date.now();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lesson]);

  const resetTask = useCallback(() => {
    setDrags({});
    setSelected(null);
    setPath([]);
    setAim(null);
    setRel(null);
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
    speedAt: (t) => cueSpeed(introSim.cues, t),
    onEnd: () => {
      setFrozen(true);
      setTimeout(() => setFrozen(false), 550);
      setTaskZoom((n) => n + 1);
      setPhase("task");
    },
  });
  // The zoom-in at the freeze: ease from where the intro left the camera to the stage focus.
  const zoomT = useClock(taskZoom > 0 && phase === "task", FREEZE_ZOOM_MS);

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
    // Automatic slow motion on the final pass only; story stages flow straight on.
    if (!outcome || !verdict?.solved || !isLast || hasSlowmo(outcome.cues)) return Infinity;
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
      else if (e.kind === "tackle") {
        sounds.play("oooh");
        vibrate([20, 30, 20]);
      }
    },
    [sounds],
  );

  const outcomeT = usePlayback(outcome, {
    playing: phase === "outcome",
    speedAt: (t) => (t >= slowFrom ? 0.45 : outcome ? cueSpeed(outcome.cues, t) : 1),
    onEvent: onOutcomeEvent,
    onEnd: () => {
      if (!verdict?.solved || !outcome) return setPhase("result");
      if (!isLast) {
        const f = outcome.frames[outcome.frames.length - 1]!;
        const c: Carry = { players: f.players, ball: { x: f.ball.x, y: f.ball.y }, box: outcomeCam(outcome.durationMs) };
        setTimeout(() => props.onStageDone(c), 450);
        return;
      }
      if (finale && finale.steps.length) {
        setFinaleSim(simulate(lesson, finale, { start: outcome.final, behaviours: true }));
        setPhase("finale");
        return;
      }
      setPhase("result");
    },
  });

  const finaleT = usePlayback(finaleSim, {
    playing: phase === "finale",
    speedAt: (t) => (finaleSim ? cueSpeed(finaleSim.cues, t) : 1),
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

  // ── Camera ───────────────────────────────────────────────────
  const camCtx = (sim: SimResult) => ({
    size,
    focus: lesson.scene.camera.focus,
    posAt: (t: number) => frameAt(sim, t)?.players ?? {},
  });
  const introBase = carry?.box ?? focusBox;
  const introCam = (t: number) => cameraAt(introSim.cues, t, introBase, camCtx(introSim));
  const introEndBox = useMemo(() => introCam(introSim.durationMs), [introSim, size, carry, focusBox]); // eslint-disable-line react-hooks/exhaustive-deps
  const outcomeCam = (t: number): ViewBox => {
    if (!outcome) return focusBox;
    if (hasCamera(outcome.cues)) return cameraAt(outcome.cues, t, focusBox, camCtx(outcome));
    return outcomeBox ? lerpBox(focusBox, outcomeBox, ease(Math.min(1, t / 450))) : focusBox;
  };
  const finaleCam = (t: number): ViewBox => (finaleSim && outcome ? cameraAt(finaleSim.cues, t, outcomeCam(outcome.durationMs), camCtx(finaleSim)) : focusBox);

  // ── What to draw this frame ──────────────────────────────────
  let positions: Record<string, Pos> = taskPositions;
  let ballAt: P = taskBall;
  const trail: P[] = [];
  let vb: ViewBox = focusBox;
  const playing: { sim: SimResult; t: number } | null =
    phase === "intro"
      ? { sim: introSim, t: introT }
      : phase === "outcome" && outcome
        ? { sim: outcome, t: outcomeT }
        : phase === "finale" && finaleSim
          ? { sim: finaleSim, t: finaleT }
          : phase === "result" && finaleSim
            ? { sim: finaleSim, t: finaleSim.durationMs }
            : phase === "result" && outcome
              ? { sim: outcome, t: outcome.durationMs }
              : null;
  const frameSource = playing ? frameAt(playing.sim, playing.t) : undefined;
  if (frameSource && playing) {
    positions = frameSource.players;
    ballAt = { x: frameSource.ball.x, y: frameSource.ball.y };
    if (phase !== "result" && phase !== "intro" && !frameSource.ball.holder) {
      const i = Math.round(playing.t / (1000 / 60));
      for (let k = 6; k >= 1; k--) {
        const f = playing.sim.frames[Math.max(0, i - k * 2)];
        if (f) trail.push({ x: f.ball.x, y: f.ball.y });
      }
    }
  }
  // A new stage blends in from where the last one really ended.
  if (phase === "intro" && carry && introT < BLEND_MS) {
    const u = ease(introT / BLEND_MS);
    const mix: Record<string, Pos> = {};
    for (const [id, p] of Object.entries(positions)) {
      const q = carry.players[id];
      mix[id] = q ? { x: q.x + (p.x - q.x) * u, y: q.y + (p.y - q.y) * u, facing: p.facing } : p;
    }
    positions = mix;
    ballAt = { x: carry.ball.x + (ballAt.x - carry.ball.x) * u, y: carry.ball.y + (ballAt.y - carry.ball.y) * u };
  }
  if (phase === "intro") vb = introCam(introT);
  else if (phase === "task") vb = taskZoom > 0 ? lerpBox(introEndBox, focusBox, ease(zoomT / FREEZE_ZOOM_MS)) : focusBox;
  else if (phase === "outcome") vb = outcomeCam(outcomeT);
  else if (phase === "finale") vb = finaleCam(finaleT);
  else if (phase === "result") vb = finaleSim ? finaleCam(finaleSim.durationMs) : outcomeCam(outcome?.durationMs ?? 0);
  const pxPerM = size.w / vb.w;
  // Tokens stay at least 12 px in radius on screen; the ball sits at the carrier's feet.
  // Tokens keep a steady size on screen (like map pins), within limits in metres.
  const tokenScale = Math.min(TOKEN_MAX_R_M, Math.max(TOKEN_R_M, TOKEN_PX / pxPerM)) / TOKEN_R_M;
  const holder = phase === "task" ? freeze.ball.holder : frameSource?.ball.holder ?? null;
  if (holder && positions[holder]) {
    const hp = positions[holder]!;
    const r = (hp.facing * Math.PI) / 180;
    const off = 2.05 * tokenScale;
    ballAt = { x: hp.x + (off * Math.sin(r)) / 0.68, y: hp.y + (off * Math.cos(r)) / 1.05 };
  }

  // ── Feedback while dragging: open lanes and shapes ───────────
  const lanes = useMemo(() => {
    if (phase !== "task" || assist !== "full" || (it.type !== "drag" && it.type !== "path")) return [];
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
        // Puzzles: at most maxMoves players may be moved (moving one back frees a move).
        if (it.maxMoves !== undefined && !movedIds.includes(id) && movedIds.length >= it.maxMoves) {
          setMovesFlash((n) => n + 1);
          vibrate([8, 40, 8]);
          return;
        }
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
      case "pass_space": {
        gesture.current = { mode: "aim", pointerId: e.pointerId };
        setAim(clampAim(pt));
        capture();
        return;
      }
      case "dribble": {
        const carrier = it.who[0]!;
        const start = freeze.players[carrier]!.at;
        const relMode = it.dribble?.release ?? "none";
        const nearStart = dist(pt, start) * pxPerM <= TOUCH_TARGET_PX;
        if (path.length < 2 || nearStart || relMode === "none") {
          // Draw (or redraw) the carry from the ball carrier.
          gesture.current = { mode: "path", pointerId: e.pointerId };
          setPath([start, clampToPitch(pt)]);
          setRel(null);
          capture();
          return;
        }
        if (relMode === "player") {
          const id = nearest(pt, it.dribble?.to ?? []);
          if (id) {
            setRel(id);
            sounds.play("kick");
            vibrate(10);
          }
          return;
        }
        gesture.current = { mode: "aim", pointerId: e.pointerId };
        setRel(clampRelease(pt));
        capture();
        return;
      }
    }
  };

  /** The carry as it will be played (smoothed, cut at the longest carry). */
  const carryPreview = it.type === "dribble" && path.length >= 2 ? dribblePath(lesson, freeze, path.slice(1)) : null;
  const carryEnd = carryPreview ? carryPreview[carryPreview.length - 1]! : null;
  /** A release into space: on the pitch, and not further than the longest pass from the end of the carry. */
  const clampRelease = (pt: P): P => {
    const q = clampToPitch(pt);
    if (!carryEnd) return q;
    const d = dist(carryEnd, q);
    return d <= MAX_PASS_M ? q : { x: carryEnd.x + ((q.x - carryEnd.x) * MAX_PASS_M) / d, y: carryEnd.y + ((q.y - carryEnd.y) * MAX_PASS_M) / d };
  };

  /** Where a pass into space can go: on the pitch, and not further than the longest pass. */
  const clampAim = (pt: P): P => {
    const q = clampToPitch(pt);
    const h = freeze.ball.holder ? freeze.players[freeze.ball.holder]?.at : undefined;
    const max = it.pass?.maxLengthM ?? MAX_PASS_M;
    if (!h) return q;
    const d = dist(h, q);
    return d <= max ? q : { x: h.x + ((q.x - h.x) * max) / d, y: h.y + ((q.y - h.y) * max) / d };
  };
  const movedIds = Object.keys(drags).filter((id) => freeze.players[id] && dist(drags[id]!.at, freeze.players[id]!.at) > 0.3);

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
    } else if (g.mode === "aim") {
      if (it.type === "dribble") setRel(clampRelease(pt));
      else setAim(clampAim(pt));
    } else if (g.mode === "path") {
      setPath((cur) => {
        const last = cur[cur.length - 1];
        const q = clampToPitch(pt);
        if (last && dist(last, q) < 0.5) return cur;
        const max = it.type === "dribble" ? (it.dribble?.maxLengthM ?? DRIBBLE_MAX_M) : (it.path?.maxLengthM ?? 45);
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
      // Dropped back where it started: that player no longer counts as moved.
      if (d && dist(d.at, freeze.players[g.id]!.at) < 1.2) {
        setDrags((all) => {
          const next = { ...all };
          delete next[g.id];
          return next;
        });
      }
      vibrate(10);
    }
  };

  // ── Director effects and hints ───────────────────────────────
  const hint = useMemo(() => hintState(lesson.hints, wrong), [lesson, wrong]);
  const snap = useMemo(() => snapshot(freeze as SimState), [freeze]);
  // The intro's spotlight and revealed zones stay on for the task (also when the intro is skipped).
  // Only guided lessons keep the intro's spotlight and revealed zones for the task.
  const carried = useMemo(() => (assist === "full" ? persistentAt(introSim.cues, introSim.durationMs) : { spot: null, reveals: [] }), [introSim, assist]);
  let spot: Spot | null = null;
  let pulse: string[] = [];
  let reveals: { zone: Parameters<typeof zoneShape>[0]; alpha: number }[] = [];
  let caption = null as ReturnType<typeof captionAt>;
  if (playing && phase !== "result") {
    spot = spotlightAt(playing.sim.cues, playing.t);
    pulse = pulsingAt(playing.sim.cues, playing.t);
    reveals = revealsAt(playing.sim.cues, playing.t);
    caption = captionAt(playing.sim.cues, playing.t);
  } else if (phase === "task") {
    spot = carried.spot;
    reveals = [...carried.reveals];
    if (hint.spotlight) spot = { on: hint.spotlight, alpha: Math.max(0.45, spot?.alpha ?? 0) };
    pulse = hint.pulse;
    for (const z of hint.reveal) reveals.push({ zone: z, alpha: 1 });
    if (hint.showZones) for (const r of lesson.rules) if (r.type === "in_zone") reveals.push({ zone: r.params.zone, alpha: 1 });
  }
  const revealShapes = reveals.flatMap((r, i) => {
    const shape = zoneShape(r.zone, snap);
    return shape ? [{ i, shape, alpha: r.alpha, zone: r.zone }] : [];
  });
  const spotHoles = (() => {
    if (!spot) return [];
    if ("zone" in spot.on) {
      const s = zoneShape(spot.on.zone, snap);
      return s ? [s] : [];
    }
    return spot.on.players.flatMap((id) => (positions[id] ? [{ kind: "circle" as const, c: { x: positions[id]!.x, y: positions[id]!.y }, rM: 4 * Math.max(1, tokenScale * 0.8) }] : []));
  })();
  const ghostAnswer = useMemo(() => (hint.ghost ? solutionAnswer(lesson) : null), [hint.ghost, lesson]);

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
      case "pass_space":
        return aim ? { type: "pass_space", to: aim } : null;
      case "dribble": {
        if (path.length < 2) return null;
        const relMode = it.dribble?.release ?? "none";
        if (relMode !== "none" && rel === null) return null;
        return { type: "dribble", path: path.slice(1), ...(relMode !== "none" && rel !== null ? { release: rel } : {}) };
      }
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
    if (!v.solved) setWrong((w) => w + 1);
    const msOnTask = Date.now() - taskStart.current;
    props.onAttempt({
      lessonId: lesson.id,
      attempt: n,
      answer,
      result: v.result,
      ...(v.failKey ? { failKey: v.failKey } : {}),
      ...(v.almostKey ? { almostKey: v.almostKey } : {}),
      msOnTask,
      timedOut,
      stage: stageIndex + 1,
      ...(props.stageId ? { stageId: props.stageId } : {}),
      hintLevel: hint.level,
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
    setFinaleSim(null);
    setSelected(null);
    setPhase("outcome");
    if (v.solved && !completed.current) {
      completed.current = true;
      const xp = props.onSolved({ result: v.result as "correct" | "almost", attempts: n, hintLevel: hint.level, msOnTask });
      if (xp !== undefined) setXpShown(xp);
    }
  };
  const submitRef = useRef(submit);
  submitRef.current = submit;

  const replay = () => {
    setOutcome((o) => (o ? { ...o } : o));
    setFinaleSim(null);
    setPhase("outcome");
  };

  // ── Render ───────────────────────────────────────────────────
  const failText = verdict && !verdict.solved ? tr(lesson.text.fail[verdict.failKey ?? ""], lang) : "";
  const almost = verdict?.result === "almost";
  const runPreview = it.type === "path" && path.length >= 2 ? smoothPath(path) : null;
  const passAt = runPreview && it.path?.passAfterM !== undefined ? pointAtDistanceM(runPreview, it.path.passAfterM) : undefined;
  // Role labels only where there is room for them (crowded boxes stay readable).
  const crowded = new Set<string>();
  {
    const rM = TOKEN_R_M * tokenScale;
    const list = Object.entries(positions);
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const [a, p] = list[i]!;
        const [b, q] = list[j]!;
        if (Math.hypot((p.x - q.x) * 0.68, (p.y - q.y) * 1.05) < rM * 3.4) {
          crowded.add(a);
          crowded.add(b);
        }
      }
  }
  const ids = Object.keys(positions).sort((a, b) => (meta[a]?.highlight ? 1 : 0) - (meta[b]?.highlight ? 1 : 0));
  const overlays = useMemo(() => {
    const snap = snapshot(freeze as SimState);
    return (lesson.scene.overlays ?? []).flatMap((o, i) => {
      try {
        return [{ i, style: o.style ?? "hint", shape: resolveLandmark(o.landmark, snap), landmark: o.landmark }];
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
          <AreaMark key={`ov${o.i}`} shape={o.shape} landmark={o.landmark} variant={o.landmark.startsWith("coverShadow") ? "shadow" : o.style === "line" ? "line" : "zone"} />
        ))}
        {revealShapes.map((r) => (
          <g key={`rv${r.i}`} opacity={r.alpha} data-pss-reveal="">
            <AreaMark shape={r.shape} {...(typeof r.zone === "string" ? { landmark: r.zone } : {})} variant={typeof r.zone === "string" && r.zone.startsWith("coverShadow") ? "shadow" : "zone"} />
          </g>
        ))}
        {phase === "task" && ghostAnswer && <HintGhost answer={ghostAnswer} freeze={freeze} options={it.options ?? []} />}
        {phase === "task" && triangle && <polygon points={triangle.map((p) => { const s = { sx: p.x * 0.68, sy: (100 - p.y) * 1.05 }; return `${s.sx},${s.sy}`; }).join(" ")} fill={COLORS.flood} fillOpacity={0.1} pointerEvents="none" />}
        {phase === "task" && lanes.filter((l) => l.open).map((l) => <PassLine key={l.key} from={l.a} to={l.b} kind="lane" scale={tokenScale} />)}
        {phase === "task" && Object.keys(drags).map((id) => <Ghost key={`g${id}`} at={freeze.players[id]!.at} scale={tokenScale} />)}
        {phase === "task" && runPreview && <RunPath path={runPreview} {...(passAt ? { passAt } : {})} />}
        {phase === "task" && carryPreview && <RunPath path={carryPreview} ball />}
        {phase === "task" && carryEnd && rel !== null && (typeof rel !== "string" || positions[rel]) && (
          <AimLine from={carryEnd} to={typeof rel === "string" ? positions[rel]! : rel} />
        )}
        {phase === "task" && it.type === "pass_sequence" && sequence.slice(1).map((id, i) => <PassLine key={`s${i}`} from={positions[sequence[i]!]!} to={positions[id]!} kind="arrow" scale={tokenScale} />)}
        {phase === "task" && it.type === "choose" && it.options?.map((o, i) => <OptionMark key={o.id} at={o.at} label={OPTION_LETTERS[i] ?? o.id} picked={pick === o.id} />)}
        {phase === "task" && it.type === "pass_space" && aim && freeze.ball.holder && positions[freeze.ball.holder] && (
          <AimLine from={positions[freeze.ball.holder]!} to={aim} lofted={!!it.pass?.lofted} />
        )}
        {phase === "task" && it.type === "tap_target" && pick !== null && typeof pick !== "string" && <circle cx={pick.x * 0.68} cy={(100 - pick.y) * 1.05} r={1.6} fill="none" stroke={COLORS.flood} strokeWidth={0.32} filter="url(#pss-glow)" />}
        {(lesson.scene.vision ?? "attackers") !== "none" &&
          ids
            .filter((id) => meta[id]?.team === "home" && !meta[id]?.isGK && (lesson.scene.vision !== "child" || meta[id]?.highlight))
            .map((id) => (positions[id] ? <VisionCone key={`cone${id}`} id={id} pos={positions[id]!} scale={tokenScale} /> : null))}
        {ids.map((id) => {
          const m = meta[id];
          const p = positions[id];
          if (!m || !p) return null;
          const isTouch =
            phase === "task" &&
            assist === "full" &&
            ((touchable.has(id) && it.type !== "tap_target" && it.type !== "pass_space") ||
              (it.type === "dribble" && it.dribble?.release === "player" && path.length >= 2 && rel === null && (it.dribble.to ?? []).includes(id)));
          const isSel = (phase === "task" && selected === id) || (it.type === "tap_target" && pick === id) || (it.type === "pass_sequence" && phase === "task" && sequence.includes(id) && sequence.length > 1);
          return <Token key={id} meta={m} pos={p} touchable={isTouch} selected={isSel} scale={tokenScale} showRole={!crowded.has(id)} />;
        })}
        <Ball at={ballAt} trail={trail} scale={tokenScale} />
        {spot && (
          <g pointerEvents="none" data-pss-spotlight="">
            <defs>
              <mask id={maskId} maskUnits="userSpaceOnUse" x={vb.x} y={vb.y} width={vb.w} height={vb.h}>
                <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill="#fff" />
                {spotHoles.map((h, i) => <g key={i}>{shapeToSvg(h, { fill: "#000" })}</g>)}
              </mask>
            </defs>
            <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill={COLORS.navy} mask={`url(#${maskId})`} opacity={spot.alpha} style={{ transition: "opacity .35s" }} />
          </g>
        )}
        {pulse.map((id) => {
          const p = positions[id];
          if (!p) return null;
          return <circle key={`pl${id}`} className="pss-pulse" data-pss-pulse={id} cx={p.x * 0.68} cy={(100 - p.y) * 1.05} r={TOKEN_R_M * 1.75 * tokenScale} fill="none" stroke={COLORS.flood} strokeWidth={0.3 * tokenScale} filter="url(#pss-glow)" pointerEvents="none" />;
        })}
        {phase === "task" && it.type === "drag" && it.allowRotate && selected && positions[selected] && <RotateHandle at={positions[selected]!} facing={positions[selected]!.facing} distM={rotateDistM} />}
      </svg>

      <canvas ref={confettiRef} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }} />
      <div className={`pss-flood${fx.flood ? " pss-in" : ""}`} key={`f${fx.flood}`} />
      <div className={`pss-goal${fx.goal ? " pss-in" : ""}`} key={`g${fx.goal}`} data-pss-text="goal" aria-hidden={!fx.goal}>
        {tr(UI.goal, lang)}
      </div>

      <div className={`pss-banner${phase === "task" || phase === "outcome" ? " pss-in" : ""}`} data-pss-text="banner" role="status">
        <span className="pss-banner-text">{showHint && lesson.text.hint ? tr(lesson.text.hint, lang) : tr(lesson.text.banner, lang)}</span>
        {stageCount > 1 && (
          <span className="pss-stages" aria-label={`${stageIndex + 1} / ${stageCount}`}>
            {Array.from({ length: stageCount }, (_, i) => (
              <i key={i} className={i < stageIndex ? "pss-done" : i === stageIndex ? "pss-now" : ""} />
            ))}
          </span>
        )}
        {lesson.text.hint && phase === "task" && assist !== "none" && (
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

      {caption && (
        <div className="pss-caption pss-in" data-pss-text="caption" role="status">
          {tr(caption, lang)}
        </div>
      )}
      {phase === "task" && hint.text && (
        <div className="pss-chip" data-pss-text="hint-chip" role="note" data-level={hint.level}>
          <Icon name="bulb" /> <span>{tr(hint.text, lang)}</span>
        </div>
      )}
      {phase === "outcome" && verdict?.solved && !isLast && (
        <div className="pss-caption pss-done-toast pss-in" data-pss-text="stage-done" role="status">
          ✓ {tr(lesson.text.success, lang)}
        </div>
      )}

      {phase === "task" && (
        <div className="pss-bar" data-pss="bar" data-pss-text="bar">
          {it.type === "pass_sequence" && sequence.length > 1 && (
            <button type="button" className="pss-btn pss-btn-ghost" onClick={() => setSequence((s) => s.slice(0, -1))}>
              {tr(UI.undo, lang)}
            </button>
          )}
          {it.type === "drag" && it.maxMoves !== undefined && (
            <span className="pss-moves" key={`mv${movesFlash}`} data-flash={movesFlash > 0 || undefined} aria-label={`${movedIds.length} / ${it.maxMoves}`}>
              <Icon name="move" />
              {movedIds.length}/{it.maxMoves}
            </span>
          )}
          {(it.type === "path" || it.type === "dribble") && path.length > 1 && (
            <button
              type="button"
              className="pss-btn pss-btn-ghost"
              onClick={() => {
                setPath([]);
                setRel(null);
              }}
            >
              {tr(UI.clear, lang)}
            </button>
          )}
          <button type="button" className="pss-btn pss-btn-main" data-pss="check" disabled={!answerReady} onClick={() => submit(false)}>
            <Icon name="check" />
            {tr(UI.check, lang)}
          </button>
        </div>
      )}

      {phase === "result" && verdict && !verdict.solved && (() => {
        const t = feedbackParts(timeLeft === 0 ? tr(UI.timeUp, lang) : failText, tr(UI.notYet, lang));
        return (
          <>
            <div className="pss-toast pss-bad" data-pss-text="fail" role="alert">
              <Icon name={verdict.failKey === "offside" ? "flag" : verdict.failKey === "lane" || verdict.failKey === "blocked" ? "ban" : "alert"} />
              <div>
                <p className="pss-toast-title">{t.title}</p>
                {t.body && <p className="pss-toast-msg">{t.body}</p>}
              </div>
            </div>
            <div className="pss-bar">
              <button type="button" className="pss-btn pss-btn-main" data-pss="retry" onClick={resetTask} autoFocus>
                <Icon name="retry" />
                {tr(UI.tryAgain, lang)}
              </button>
            </div>
          </>
        );
      })()}

      {phase === "result" && verdict?.solved && isLast && (
        <div className="pss-modal pss-in" data-pss-text="victory" role="dialog" aria-modal="true">
          <div className="pss-card">
            <div className="pss-trophy" aria-hidden>
              {SPARKS.map((k, i) => (
                <i key={i} style={{ background: k.c, ["--x" as string]: `${k.x}px`, ["--y" as string]: `${k.y}px` }} />
              ))}
              <Icon name="trophy" />
            </div>
            <p className="pss-line">{almost ? tr(UI.almostTitle, lang) : tr(lesson.text.success, lang)}</p>
            <div className="pss-stats">
              <div className="pss-stat">
                <span>{tr(UI.time, lang)}</span>
                <b>{((Date.now() - lessonStart.current) / 1000).toFixed(1)}</b>
              </div>
              <div className="pss-stat pss-xp">
                <span>XP</span>
                <b>+{xpShown ?? lesson.rewards.xp}</b>
              </div>
            </div>
            <p className="pss-sub">{almost && lesson.text.almost ? tr(lesson.text.almost, lang) : tr(lesson.text.lessonLine, lang)}</p>
            <div className="pss-bar">
              <button type="button" className="pss-btn pss-btn-ghost" data-pss="replay" onClick={replay}>
                <Icon name="replay" />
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


/** The last hint level: the right movement plays as a ghost, over and over. */
function HintGhost({ answer, freeze, options }: { answer: Answer; freeze: SimState; options: readonly { id: string; at: P }[] }) {
  const sv = (p: P) => ({ x: p.x * 0.68, y: (100 - p.y) * 1.05 });
  switch (answer.type) {
    case "drag":
      return (
        <g pointerEvents="none" data-pss-ghost="">
          {Object.entries(answer.moves).map(([id, m]) => {
            const a = freeze.players[id]?.at;
            if (!a) return null;
            const A = sv(a);
            const B = sv(m.at);
            return (
              <g key={id}>
                <line x1={A.x} y1={A.y} x2={B.x} y2={B.y} stroke="#fff" strokeOpacity={0.6} strokeWidth={0.2} strokeDasharray="0.8 0.6" />
                <circle cx={A.x} cy={A.y} r={TOKEN_R_M} fill="#fff" fillOpacity={0.45} stroke="#fff" strokeWidth={0.15}>
                  <animate attributeName="cx" values={`${A.x};${B.x};${B.x}`} keyTimes="0;0.7;1" dur="1.8s" repeatCount="indefinite" />
                  <animate attributeName="cy" values={`${A.y};${B.y};${B.y}`} keyTimes="0;0.7;1" dur="1.8s" repeatCount="indefinite" />
                </circle>
              </g>
            );
          })}
        </g>
      );
    case "path": {
      const start = freeze.players[answer.who]?.at;
      return start ? (
        <g opacity={0.6} pointerEvents="none" data-pss-ghost="">
          <RunPath path={smoothPath([start, ...answer.path])} />
        </g>
      ) : null;
    }
    case "pass_sequence":
      return (
        <g className="pss-pulse" pointerEvents="none" data-pss-ghost="">
          {answer.sequence.slice(1).map((id, i) => {
            const a = freeze.players[answer.sequence[i]!]?.at;
            const b = freeze.players[id]?.at;
            return a && b ? <PassLine key={i} from={a} to={b} kind="arrow" /> : null;
          })}
        </g>
      );
    case "dribble": {
      const h = freeze.ball.holder ? freeze.players[freeze.ball.holder]?.at : undefined;
      if (!h) return null;
      const carry = smoothPath([h, ...answer.path.filter((q) => dist(q, h) > 0.05)]);
      const end = carry[carry.length - 1]!;
      const r = answer.release;
      const to = r === undefined ? undefined : typeof r === "string" ? freeze.players[r]?.at : r;
      return (
        <g className="pss-pulse" opacity={0.7} pointerEvents="none" data-pss-ghost="">
          {carry.length > 1 && <RunPath path={carry} ball />}
          {to && <AimLine from={end} to={to} ghost />}
        </g>
      );
    }
    case "pass_space": {
      const h = freeze.ball.holder ? freeze.players[freeze.ball.holder]?.at : undefined;
      return h ? (
        <g className="pss-pulse" pointerEvents="none" data-pss-ghost="">
          <AimLine from={h} to={answer.to} ghost />
        </g>
      ) : null;
    }
    case "choose":
    case "tap_target": {
      const pk = answer.pick;
      const at = typeof pk === "string" ? (options.find((o) => o.id === pk)?.at ?? freeze.players[pk]?.at) : pk;
      return at ? <circle className="pss-pulse" data-pss-ghost="" cx={at.x * 0.68} cy={(100 - at.y) * 1.05} r={2.4} fill="none" stroke="#fff" strokeWidth={0.35} pointerEvents="none" /> : null;
    }
  }
}


/** Victory sparks: colour and where they fly (px). */
const SPARKS = Array.from({ length: 14 }, (_, i) => {
  const a = (i / 14) * Math.PI * 2;
  const d = 64 + (i % 3) * 20;
  return { x: Math.round(Math.cos(a) * d), y: Math.round(Math.sin(a) * d), c: ["#facc15", "#22d3ee", "#34d399", "#f472b6"][i % 4]! };
});

/**
 * A fail message as a title and a line under it: the first sentence becomes the title when there are
 * two or more; a single sentence keeps a short generic title.
 */
export function feedbackParts(text: string, fallbackTitle: string): { title: string; body: string } {
  const m = /^(.+?[.!?])\s+(\S[\s\S]*)$/.exec(text.trim());
  if (m && m[1]!.length <= 60) return { title: m[1]!, body: m[2]! };
  return { title: fallbackTitle, body: text };
}

const AREA_NAMES: Array<[RegExp, string]> = [
  [/^coverShadow/, "COVER SHADOW"],
  [/^offsideLine/, "OFFSIDE LINE"],
  [/^betweenTheLines/, "BETWEEN THE LINES"],
  [/^spaceBehind/, "SPACE BEHIND"],
  [/^channelBetween/, "GAP"],
  [/^pocket/, "POCKET"],
  [/^zones\.(\d+)/, "ZONE $1"],
  [/halfSpace/i, "HALF-SPACE"],
];

/** Short caps name for a named area of the pitch (none for drawn rectangles). */
export function areaName(landmark: string | undefined): string | null {
  if (!landmark) return null;
  for (const [re, name] of AREA_NAMES) {
    const m = re.exec(landmark);
    if (m) return name.replace("$1", m[1] ?? "");
  }
  return null;
}

/** A named area on the pitch: a cyan zone with a marching outline, or a dark cover shadow. */
function AreaMark({ shape, landmark, variant }: { shape: Shape; landmark?: string; variant: "zone" | "shadow" | "line" }) {
  const name = variant === "line" ? null : areaName(landmark);
  const b = shapeBounds(shape);
  const label = name && b && (
    <text x={(b.x0 + b.x1) / 2} y={b.y0 - 0.7} textAnchor="middle" fontSize={1.5} fontWeight={800} letterSpacing={0.18} fill={variant === "shadow" ? "rgba(148,163,184,0.6)" : "#67e8f9"}>
      {name}
    </text>
  );
  if (variant === "shadow")
    return (
      <g pointerEvents="none">
        {shapeToSvg(shape, { fill: COLORS.navy, fillOpacity: 0.42 })}
        {label}
      </g>
    );
  if (variant === "line")
    return <g pointerEvents="none">{shapeToSvg(shape, { fill: "none", stroke: COLORS.ok, strokeWidth: 0.3, strokeDasharray: "1.4 1", filter: "url(#pss-glow)", className: "pss-march" })}</g>;
  return (
    <g pointerEvents="none">
      {shapeToSvg(shape, { fill: COLORS.flood, fillOpacity: 0.08 })}
      {shapeToSvg(shape, { fill: "none", stroke: COLORS.flood, strokeWidth: 0.3, strokeDasharray: "1.4 1", strokeOpacity: 0.9, filter: "url(#pss-glow)", className: "pss-march" })}
      {label}
    </g>
  );
}

/** Bounds of a shape in SVG metres (for labels). */
function shapeBounds(shape: Shape): { x0: number; x1: number; y0: number } | null {
  const pts: P[] =
    shape.kind === "rect"
      ? [{ x: shape.x0, y: shape.y0 }, { x: shape.x1, y: shape.y1 }]
      : shape.kind === "polygon"
        ? shape.pts
        : shape.kind === "circle"
          ? [{ x: shape.c.x - shape.rM / 0.68, y: shape.c.y + shape.rM / 1.05 }, { x: shape.c.x + shape.rM / 0.68, y: shape.c.y - shape.rM / 1.05 }]
          : shape.kind === "segment"
            ? [shape.a, shape.b]
            : [shape.p];
  if (!pts.length) return null;
  const xs = pts.map((p) => p.x * 0.68);
  const ys = pts.map((p) => (100 - p.y) * 1.05);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys) };
}

const ICONS: Record<string, string> = {
  check: "M20 6 9 17l-5-5",
  retry: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5",
  replay: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5",
  alert: "M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10zM12 8v4M12 16h.01",
  flag: "M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1zM4 22v-7",
  ban: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM4.9 4.9l14.2 14.2",
  bulb: "M9 18h6M10 22h4M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.3 1 2.3h6c0-1 .4-1.8 1-2.3A7 7 0 0 0 12 2z",
  move: "M5 9l-3 3 3 3M9 5l3-3 3 3M15 19l-3 3-3-3M19 9l3 3-3 3M2 12h20M12 2v20",
  trophy: "M6 9H4.5a2.5 2.5 0 0 1 0-5H6M18 9h1.5a2.5 2.5 0 0 0 0-5H18M4 22h16M10 14.7V17c0 .6-.5 1-1 1.2C7.8 18.8 7 20.2 7 22M14 14.7V17c0 .6.5 1 1 1.2 1.2.6 2 2 2 3.8M18 2H6v7a6 6 0 0 0 12 0V2z",
};

/** Line icons (Lucide shapes), drawn with the current text colour. */
function Icon({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  );
}

/** The pass the child is aiming: a dashed yellow line (an arc when lofted) and a cyan target ring. */
function AimLine({ from, to, lofted, ghost }: { from: P; to: P; lofted?: boolean; ghost?: boolean }) {
  const a = { x: from.x * 0.68, y: (100 - from.y) * 1.05 };
  const b = { x: to.x * 0.68, y: (100 - to.y) * 1.05 };
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  // Lofted: bow the line sideways a little so it reads as a ball in the air.
  const bow = lofted ? Math.min(6, len * 0.18) : 0;
  const c = { x: (a.x + b.x) / 2 - uy * bow, y: (a.y + b.y) / 2 + ux * bow };
  const d = lofted ? `M ${a.x} ${a.y} Q ${c.x} ${c.y} ${b.x} ${b.y}` : `M ${a.x} ${a.y} L ${b.x} ${b.y}`;
  const col = ghost ? "#ffffff" : COLORS.pass;
  return (
    <g pointerEvents="none" data-pss-aim="">
      <path d={d} fill="none" stroke={col} strokeWidth={0.42} strokeDasharray="1.1 0.8" strokeLinecap="round" className="pss-march" filter="url(#pss-glow)" />
      <circle cx={b.x} cy={b.y} r={1.5} fill={COLORS.flood} fillOpacity={0.18} stroke={COLORS.flood} strokeWidth={0.3} filter="url(#pss-glow)" />
      <circle cx={b.x} cy={b.y} r={0.35} fill={COLORS.flood} />
    </g>
  );
}
