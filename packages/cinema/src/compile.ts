/**
 * A shot list (cinematic.json) compiled into one reel program: when each beat starts, the camera,
 * every zone action, mark, player and ball with its reel times, the titles, captions, voice lines,
 * brand blocks, slow-motion windows and sounds. The program has no DOM: stage.ts draws it with the
 * scene, the check measures it, the HyperFrames entry lays out its clips from it.
 */
import type { CamPose, CineDrawing, Cinematic, CinematicBeat, Focus, PlayDef, Shot, VoiceMood } from "@pss/schema";
import { alongPath, autoOffside, drawColour, passPoints, unpinPoints } from "./drawings";
import { BRAND_BLOCKS, EDGES, PLAYS, spotOf, zoneRect } from "./library";
import { NEAR, PLAYER_H, V, camera as cameraAt, ease as builtinEase, frame, scr, spline, toCam, type CamKey, type EaseResolver, type Pose } from "./maths";
import { PAGE, accentOf, inkFor, inkOn, zoneDef, type Pt } from "./page";
import { actionClock, compilePlay, type CompiledPlay } from "./play";

export interface BeatTimes {
  id: string;
  index: number;
  start: number;
  end: number;
  beat: CinematicBeat;
}
export type ZoneOp =
  | { zone: string; op: "light"; t: number; d: number; o: { grow?: number; drawEdge?: number; fill?: number; edge?: number; halo?: number } }
  | { zone: string; op: "halo"; t: number; v: number; d: number }
  | { zone: string; op: "dim"; t: number; level: number; d: number }
  | { zone: string; op: "off"; t: number; d: number }
  | { zone: string; op: "breathe"; t: number; until: number; depth: number }
  /** a plate on the zone (hides when the zone goes off) */
  | { zone: string; op: "label"; t: number; text: string; raw: boolean; size?: number };
/** A free plate at a spot, in a colour, with its own hide time. */
export interface TagOp {
  beat: string; text: string; raw: boolean; colour: string; ink: string;
  spot: Pt;
  /** where it stands at reel time t, when it moves (a pinned space box's plate); spot is where it starts */
  follow?: (t: number) => Pt;
  size: number; t: number; d?: number; hide?: number;
  /** the strip across the pitch [mx from, mx to] the plate must stay inside (the rule frame: its lane); it shrinks to fit (fit.ts) */
  lane?: [number, number];
}
/** A mark on the grass: the red ring of a loss, or the green tick of the right way. */
export interface MarkOp { beat: string; kind: "ring" | "tick"; spot: Pt; size: number; t: number; hide: number }
export interface LineOp { beat: string; from: Pt | ((t: number) => Pt); to: Pt | ((t: number) => Pt); t: number; d: number; ease: string; hide?: number; colour: string; width: number; dash?: string }
export interface PaintOp { beat: string; text: string; spot: Pt; t: number; hide?: number; h?: number; colour?: string }
export interface PlayerOp {
  beat: string; id: string; kit: "home" | "away" | "keeper"; pos: (t: number) => Pt; show: number; hide: number;
  /** the play's own clock at reel time t (action seconds: slow motion runs it slower) */
  action?: (t: number) => number;
}
/** The glowing ring under one player, following him; label: a copy key on a small tag above him. */
export interface SpotlightOp {
  beat: string; player: string; pos: (t: number) => Pt; t: number; hide: number; r: number; label?: string;
  /** the label is the words themselves (a drawing's number tag), not a copy key */
  labelRaw?: boolean;
  /** a colour other than the reel's accent (a drawing's palette colour) */
  colour?: string;
}
/** The distance counter: metres (from + the player's path since t) and, with time, the play's seconds since t. */
export interface CounterOp {
  beat: string; player: string; t: number; hide: number;
  metres: (t: number) => number;
  seconds: ((t: number) => number) | null;
  /** the largest numbers it reaches (its plate is as wide as these, so it never jitters) */
  most: { metres: number; seconds: number | null };
  /** where its plate stands: the slot (COUNTER) its player never runs through, bottom first */
  place: "bottom" | "top";
}
/** The chip mark: a pill under the corner logo from t to hide (a new chip hides the one before it). */
export interface ChipOp { beat: string; text: string; t: number; hide: number; replaced: boolean }
/** The doubt mark: a "?" bubble over one player, following him. */
export interface DoubtOp { beat: string; player: string; pos: (t: number) => Pt; t: number; hide: number; colour?: string }
/** A take's drawing drawn as a path on the grass (reel director phase 3): a run arrow, a pass line, the offside line. */
export interface PathOp {
  beat: string; id: string; kind: "run" | "pass" | "offside"; colour: string;
  /** its points (page metres) at reel time t; none: nothing to draw now */
  points: (t: number) => Pt[];
  /** how much of it is drawn (0-1) at reel time t (a run arrow follows its runner); none: it draws on as it shows */
  progress?: (t: number) => number;
  t: number; hide: number;
  /** the player it is about (a beat's focus) */
  player?: string;
}
/** A take's space box (reel director phase 3): a glowing zone of its own, its shape at reel time t. */
export interface AreaOp { beat: string; id: string; colour: string; shape: (t: number) => Pt[]; t: number; hide: number }
/** How each drawing kind looks: px on the screen (the zone, line and arc styles of the scene). */
export const DRAW_LOOK = {
  /** lead: a recorded run's arrow runs this many action seconds ahead of its runner, so its head shows in front of him */
  run: { width: 8, glow: 22, head: 36, drawFor: 0.7, drawMax: 1.5, lead: 0.5 },
  pass: { width: 5, dash: "16 12", drawFor: 0.45 },
  offside: { width: 5, glow: 16, drawFor: 0.5 },
  box: { drawEdge: 0.6, halo: 1, fill: 0.8, depth: 0.35, label: 0.5 },
  label: { size: 40 },
} as const;
export interface BallOp { beat: string; pos: (t: number) => Pt; h: (t: number) => number; show: number; hide: number }
export interface TitleOp { beat: string; key: string; style: "card" | "zone"; start: number; end: number; first: boolean; bar?: string; ink: string }
export interface CaptionOp { beat: string; key: string; start: number; end: number }
export interface VoiceOp { beat: string; line: string; start: number; style: "calm" | "lively"; mood?: VoiceMood }
export interface SfxOp { src: string; start: number; d: number; volume: number; rate?: number }

export interface Program {
  id: string;
  series: string;
  total: number;
  /** the reel's accent colour (the file's accent; default cyan) and the ink on it */
  accent: string;
  accentInk: string;
  /** the pitch is drawn until here (the end card's sheet slides over it) */
  stageEnd: number;
  /** the titles and captions layer ends here */
  wordsEnd: number;
  beats: BeatTimes[];
  camera: (t: number) => Pose;
  zoneOps: ZoneOp[];
  tags: TagOp[];
  lines: LineOp[];
  paints: PaintOp[];
  players: PlayerOp[];
  balls: BallOp[];
  titles: TitleOp[];
  captions: CaptionOp[];
  voices: VoiceOp[];
  brand: {
    hook?: { start: number; d: number };
    /** the still brand card (the reel's first beat) */
    open?: { start: number; d: number };
    /** the brand over moving play (the reel's first beat; docs/pm/specs/live-open.md) */
    liveOpen?: { start: number; d: number };
    /** the corner logo: from the end of the open card to the start of the end card */
    corner?: { start: number; end: number };
    endcard?: { start: number; d: number; title?: string };
  };
  slowmo: [number, number][];
  /** the red flash over the picture (a loss): its start */
  flashes: number[];
  /** the rewind look: [start, end] */
  rewinds: [number, number][];
  marks: MarkOp[];
  spotlights: SpotlightOp[];
  counters: CounterOp[];
  chips: ChipOp[];
  doubts: DoubtOp[];
  /** the recorded takes' drawings (reel director phase 3): run arrows, pass lines, offside lines; and the space boxes */
  paths: PathOp[];
  areas: AreaOp[];
  /** the goal moments: the white flash, the camera's shake (in camera) and the crowd */
  goals: number[];
  sfx: SfxOp[];
  /** marks of the "?": where and when (the check's key drawings) */
  mysteries: { beat: string; zone: string; t: number; size: number }[];
  /** what a beat is about at reel time t: the playing part's focus, else the beat's; undefined = every drawing */
  focus: (beat: string, t: number) => Focus | undefined;
}

export const THIRDS_BAR = `linear-gradient(90deg,${PAGE.colour.buildup} 0 33.3%,${PAGE.colour.middle} 33.3% 66.6%,${PAGE.colour.finishing} 66.6%)`;
const DEFAULT_POSE: Pose = [34, 52.5, 0, 60, 130];

/** The close follow camera's defaults: players about 57 px tall on the 1080 x 1920 frame (v1's wide shots: ~15 px). */
export const FOLLOW = { dist: 40, elev: 45, yaw: 0, step: 0.25, smooth: 0.3 } as const;

/**
 * A shot's poses: its own, or the ones its type gives. Beat seconds. `follow` (beat seconds -> the
 * followed player's spot) gives a follow shot its poses; without it, one pose on the shot's spot.
 */
export function shotPoses(shot: Shot, d: number, follow?: (s: number) => Pt): CamPose[] {
  if (shot.poses) return shot.poses;
  const on = shot.on;
  switch (shot.type) {
    case "follow": {
      const pose = (at: number, spot: CamPose["on"]): CamPose => ({ at, on: spot, yaw: shot.yaw ?? FOLLOW.yaw, elev: shot.elev ?? FOLLOW.elev, dist: shot.dist ?? FOLLOW.dist });
      if (!follow) return [{ ...pose(0, on ?? "middle"), hold: true }];
      // the player's spot, smoothed over a short window so the camera glides instead of jerking with every step
      const k = FOLLOW.smooth, at = (s: number): Pt => {
        const a = follow(s - k), b = follow(s), c = follow(s + k);
        return [(a[0] + 2 * b[0] + c[0]) / 4, (a[1] + 2 * b[1] + c[1]) / 4];
      };
      const n = Math.max(1, Math.ceil(d / FOLLOW.step));
      return Array.from({ length: n + 1 }, (_, i) => pose((d * i) / n, at((d * i) / n)));
    }
    case "establish":
      return [{ at: 0, on: on ?? "middle", yaw: shot.yaw ?? 0, elev: shot.elev ?? 60, dist: shot.dist ?? 130, hold: true }];
    case "hold":
      return [{ at: 0, on: on ?? "middle", yaw: shot.yaw ?? 0, elev: shot.elev ?? 55, dist: shot.dist ?? 90, hold: true }];
    case "sweep":
      return [
        { at: 0, on: shot.from ?? "our-goal", yaw: shot.yaw ?? -28, elev: shot.elev ?? 40, dist: shot.dist ?? 82 },
        { at: d, on: shot.to ?? "their-goal", yaw: (shot.yaw ?? -28) + 6, elev: (shot.elev ?? 40) + 4, dist: (shot.dist ?? 82) + 10 },
      ];
    case "push-in":
      return typeof on === "string" && zoneDef(on)
        ? [{ at: Math.min(1.1, d * 0.35), frame: on, yaw: shot.yaw ?? 0, elev: shot.elev ?? 56, fill: 0.55, hold: true }, { at: d, frame: on, yaw: shot.yaw ?? 0, elev: shot.elev ?? 56, fill: 0.55, zoom: 0.96 }]
        : [{ at: Math.min(1.1, d * 0.35), on: on ?? "middle", yaw: shot.yaw ?? 0, elev: shot.elev ?? 30, dist: shot.dist ?? 35, hold: true }];
    case "low-angle":
      return [
        { at: 0, on: on ?? "their-box", yaw: shot.yaw ?? 180, elev: shot.elev ?? 16, dist: shot.dist ?? 22 },
        { at: d, on: on ?? "their-box", yaw: (shot.yaw ?? 180) - 8, elev: (shot.elev ?? 16) - 3, dist: (shot.dist ?? 22) * 0.82 },
      ];
    case "top-down":
      return [{ at: 0, on: on ?? "middle", yaw: shot.yaw ?? 0, elev: shot.elev ?? 85, dist: shot.dist ?? 150, hold: true }];
    case "orbit":
      return [
        { at: 0, on: on ?? "middle", yaw: shot.yaw ?? -30, elev: shot.elev ?? 35, dist: shot.dist ?? 60 },
        { at: d, on: on ?? "middle", yaw: shot.toYaw ?? (shot.yaw ?? -30) + 60, elev: shot.elev ?? 35, dist: shot.dist ?? 60 },
      ];
    case "pull-back":
      return [{ at: d, on: on ?? "middle", yaw: shot.yaw ?? 0, elev: shot.elev ?? 54, dist: shot.dist ?? 140 }];
  }
}

/** A pose in the camera's numbers: [target mx, my, yaw, elev, dist]. */
export function resolvePose(p: CamPose, shot: Shot | undefined): Pose {
  const yaw = p.yaw ?? shot?.yaw ?? 0;
  if (p.frame) {
    const rect = zoneRect(p.frame);
    if (!rect) throw new Error(`No zone "${p.frame}" to frame`);
    const f = frame(rect, { shift: p.shift, yaw, elev: p.elev ?? shot?.elev ?? 55, fill: p.fill });
    return [f[0], f[1], f[2], f[3], (p.dist ?? f[4]) * (p.zoom ?? 1)];
  }
  const target = p.on ?? shot?.on ?? "middle";
  const s = spotOf(target);
  if (!s) throw new Error(`No spot or zone "${String(target)}" to look at`);
  return [s[0], s[1] + (p.shift ?? 0), yaw, p.elev ?? shot?.elev ?? 55, (p.dist ?? shot?.dist ?? 90) * (p.zoom ?? 1)];
}

/**
 * The camera over the whole reel. Each beat's camera is one spline through its own poses; where
 * the beat's poses do not reach its start (or end), the previous (next) beat's last (first) two
 * poses carry the move in (out), so a run of beats moves as one camera, and a beat whose poses lead
 * in from outside it cuts in already moving. A beat with no shot keeps the previous beat's camera.
 */
function buildCamera(beats: BeatTimes[], follow: (b: BeatTimes) => ((s: number) => Pt) | undefined = () => undefined): (t: number) => Pose {
  const own: CamKey[][] = beats.map((b) =>
    b.beat.shot ? shotPoses(b.beat.shot, b.end - b.start, follow(b)).map((p): CamKey => [b.start + p.at, resolvePose(p, b.beat.shot), !!p.hold]).sort((x, y) => x[0] - y[0]) : [],
  );
  const fns: ((t: number) => Pose)[] = [];
  for (let i = 0; i < beats.length; i++) {
    const keys = own[i]!;
    if (!keys.length) {
      fns.push(i ? fns[i - 1]! : () => DEFAULT_POSE);
      continue;
    }
    const b = beats[i]!;
    let all = [...keys];
    if (all[0]![0] > b.start) {
      const prev = own.slice(0, i).reverse().find((k) => k.length);
      if (prev) all = [...prev.filter((k) => k[0] < all[0]![0]).slice(-2), ...all];
    }
    if (all[all.length - 1]![0] < b.end) {
      const next = own.slice(i + 1).find((k) => k.length);
      if (next) all = [...all, ...next.filter((k) => k[0] > all[all.length - 1]![0]).slice(0, 2)];
    }
    fns.push(spline(all));
  }
  return (t) => {
    let i = beats.findIndex((b) => t < b.end);
    if (i < 0) i = beats.length - 1;
    return fns[i]!(t);
  };
}

const listOf = <T>(s: T | T[] | undefined): T[] => (s ? (Array.isArray(s) ? s : [s]) : []);

export interface CompileOptions {
  ease?: EaseResolver;
  /** the copy of one language, to decide a title's style when the shot list does not say */
  copy?: Record<string, unknown>;
}

export function compile(list: Cinematic, opts: CompileOptions = {}): Program {
  const E = opts.ease ?? builtinEase;
  const beats: BeatTimes[] = [];
  let t = 0;
  list.beats.forEach((beat, index) => {
    beats.push({ id: beat.id, index, start: t, end: t + beat.d, beat });
    t += beat.d;
  });
  const total = t;
  const endBeat = beats.find((b) => b.beat.brand === "endcard" || b.beat.brand === "next-part");
  const stageEnd = endBeat ? Math.min(total, endBeat.start + 0.2) : total;
  const wordsEnd = endBeat ? endBeat.start : total;

  const prog: Program = {
    id: list.id, series: list.series, total, stageEnd, wordsEnd, beats,
    accent: accentOf(list.accent), accentInk: inkFor(accentOf(list.accent)),
    camera: () => DEFAULT_POSE,
    zoneOps: [], tags: [], lines: [], paints: [], players: [], balls: [], titles: [], captions: [], voices: [],
    brand: {}, slowmo: [], flashes: [], rewinds: [], marks: [], spotlights: [], counters: [], chips: [], doubts: [], paths: [], areas: [], goals: [], sfx: [], mysteries: [],
    focus: (id, t) => {
      const b = beats.find((x) => x.id === id);
      if (!b) return undefined;
      const parts = b.beat.play?.parts ?? [];
      let k = -1;
      for (let i = 0; i < parts.length; i++) if (i === 0 || t >= b.start + parts[i]!.at) k = i;
      return (k >= 0 ? parts[k]!.focus : undefined) ?? b.beat.focus;
    },
  };
  const swoosh = "assets/sfx/swoosh.mp3", kick = "assets/sfx/kick.mp3", ding = "assets/sfx/ding.mp3";

  for (const b of beats) {
    const { beat } = b, T0 = b.start, d = beat.d;
    const at = (s: number | undefined, def = 0) => T0 + (s ?? def);

    // the camera's move in: a swoosh as each new shot starts
    if (beat.shot && b.index > 0) prog.sfx.push({ src: swoosh, start: T0 - 0.2, d: 0.5, volume: 0.4 });

    // brand blocks
    if (beat.brand === "hook") prog.brand.hook = { start: T0, d: Math.min(d, BRAND_BLOCKS.hook!.seconds!) };
    if (beat.brand === "open" && !prog.brand.open) prog.brand.open = { start: T0, d };
    if (beat.brand === "live-open" && !prog.brand.liveOpen) {
      prog.brand.liveOpen = { start: T0, d };
      // the whoosh under the topic's slam
      prog.sfx.push({ src: swoosh, start: T0 + 0.02, d: 0.5, volume: 0.5 });
    }
    if (beat.brand === "endcard" || beat.brand === "next-part") {
      const title = typeof beat.title === "string" ? beat.title : beat.title?.key;
      prog.brand.endcard = { start: T0, d, ...(title ? { title } : {}) };
      prog.sfx.push({ src: swoosh, start: T0 - 0.05, d: 0.39, volume: 0.55, rate: 1.15 }, { src: kick, start: T0 + 1.98, d: 0.261, volume: 0.5 });
    }

    // zones
    for (const z of beat.zones ?? []) {
      const zt = at(z.at);
      switch (z.do) {
        case "light":
        case "outline":
          prog.zoneOps.push({ zone: z.id, op: "light", t: zt, d: z.for ?? 0.35, o: { grow: z.grow, drawEdge: z.drawEdge, fill: z.do === "outline" ? 0 : z.fill, edge: z.edge, halo: z.halo } });
          break;
        case "halo":
          prog.zoneOps.push({ zone: z.id, op: "halo", t: zt, v: z.halo ?? 1, d: z.for ?? 0.5 });
          break;
        case "dim":
          prog.zoneOps.push({ zone: z.id, op: "dim", t: zt, level: z.level ?? 0.3, d: z.for ?? 0.35 });
          break;
        case "off":
          prog.zoneOps.push({ zone: z.id, op: "off", t: zt, d: z.for ?? 0.3 });
          break;
        case "breathe":
          prog.zoneOps.push({ zone: z.id, op: "breathe", t: zt, until: z.until != null ? at(z.until) : stageEnd, depth: z.depth ?? 0.35 });
          break;
        case "label": {
          const colour = z.colour ?? PAGE.colour[zoneDef(z.id)?.colour ?? "lanes"];
          if (z.spot || z.until != null || z.colour)
            prog.tags.push({ beat: beat.id, text: z.text ?? "", raw: false, colour, ink: inkOn(colour), spot: (z.spot as Pt) ?? (spotOf(z.id) as Pt), size: z.size ?? 40, t: zt, ...(z.for ? { d: z.for } : {}), ...(z.until != null ? { hide: at(z.until) } : {}) });
          else prog.zoneOps.push({ zone: z.id, op: "label", t: zt, text: z.text ?? "", raw: false, size: z.size });
          break;
        }
      }
    }

    // marks (a spotlight or a counter follows a player of the play: made once the play is)
    const onPlayers: Extract<NonNullable<CinematicBeat["marks"]>[number], { player: string }>[] = [];
    for (const m of beat.marks ?? []) {
      if (m.mark === "spotlight" || m.mark === "counter" || m.mark === "doubt") {
        onPlayers.push(m);
        continue;
      }
      if (m.mark === "chip") {
        prog.chips.push({ beat: beat.id, text: m.text, t: at(m.at), hide: at(m.until, d), replaced: false });
        prog.sfx.push({ src: ding, start: at(m.at) - 0.02, d: 1.045, volume: 0.45 });
        continue;
      }
      if (m.mark === "goal") {
        prog.goals.push(at(m.at));
        prog.sfx.push({ src: "assets/sfx/cheer.mp3", start: at(m.at) + 0.02, d: 2.246, volume: 0.8 });
        continue;
      }
      if (m.mark === "line") {
        const [a, bb] = m.edge ? EDGES[m.edge] ?? [[0, 0], [0, 0]] : [m.from as Pt, m.to as Pt];
        prog.lines.push({ beat: beat.id, from: a, to: bb, t: at(m.at), d: m.for ?? 0.7, ease: m.ease ?? "power3.inOut", ...(m.until != null ? { hide: at(m.until) } : {}), colour: m.colour ?? "#FFFFFF", width: m.width ?? 4, ...(m.dash ? { dash: m.dash } : {}) });
      } else if (m.mark === "?") {
        const size = m.size ?? 96;
        prog.zoneOps.push({ zone: m.zone, op: "label", t: at(m.at), text: "?", raw: true, size });
        prog.mysteries.push({ beat: beat.id, zone: m.zone, t: at(m.at), size });
        prog.sfx.push({ src: ding, start: at(m.at) - 0.02, d: 1.045, volume: 0.6 });
      } else if (m.mark === "ring") {
        prog.marks.push({ beat: beat.id, kind: "ring", spot: m.spot as Pt, size: m.r ?? 2.2, t: at(m.at), hide: at(m.until, m.at + 0.8) });
        if (m.flash !== false) prog.flashes.push(at(m.at) + 0.15);
        prog.sfx.push({ src: "assets/sfx/miss.mp3", start: at(m.at) + 0.13, d: 0.548, volume: 0.7 });
      } else if (m.mark === "tick") {
        prog.marks.push({ beat: beat.id, kind: "tick", spot: m.spot as Pt, size: m.size ?? 2.4, t: at(m.at), hide: at(m.until, m.at + 1.2) });
        prog.sfx.push({ src: ding, start: at(m.at), d: 0.95, volume: 0.45 });
      } else {
        prog.paints.push({ beat: beat.id, text: m.text, spot: m.spot as Pt, t: at(m.at), ...(m.until != null ? { hide: at(m.until) } : {}), ...(m.h ? { h: m.h } : {}), ...(m.colour ? { colour: m.colour } : {}) });
      }
    }

    // the play: one part, or several parts on one clock each (the same player ids are the same players)
    if (beat.play) {
      const ref = beat.play;
      const parts = (ref.parts ?? [{ id: ref.id, def: ref.def, at: ref.at, slowmo: ref.slowmo, freeze: ref.freeze, rewind: ref.rewind, draw: ref.draw }])
        .map((pt) => ({ pt, def: pt.def ?? (pt.id ? PLAYS[pt.id] : undefined) }))
        .filter((x): x is { pt: typeof x.pt; def: PlayDef } => !!x.def)
        .map(({ pt, def }) => {
          const cp: CompiledPlay = compilePlay(def, E);
          const slow = listOf(pt.slowmo);
          return { def, cp, slow, start: at(pt.at), clock: actionClock(at(pt.at), cp.length, T0, slow, listOf(pt.freeze), pt.rewind), rewind: pt.rewind, draw: pt.draw ?? [] };
        });
      if (parts.length) {
        // the live open's players are on the pitch from frame 1 (their 0.3 s fade-in done by then)
        const show = at(ref.show, beat.brand === "live-open" ? -0.3 : 0.2), hide = at(ref.hide, d - 0.15), linesHide = ref.linesHide != null ? at(ref.linesHide) : hide - 0.1;
        const zoneColour = ref.zone ? PAGE.colour[zoneDef(ref.zone)?.colour ?? "lanes"] : "#FFFFFF";
        /** the part playing at reel time t */
        const active = (t: number) => {
          let k = 0;
          for (let i = 1; i < parts.length; i++) if (t >= parts[i]!.start) k = i;
          return k;
        };
        const ids = [...new Set(parts.flatMap((p) => p.def.players.map((q) => q.id)))];
        for (const id of ids) {
          const first = parts.find((p) => p.def.players.some((q) => q.id === id))!;
          const me = first.def.players.find((q) => q.id === id)!;
          const pos = (tt: number): Pt => {
            const k = active(tt);
            for (let i = k; i >= 0; i--) if (parts[i]!.cp.pos[id]) return parts[i]!.cp.pos[id]!(parts[i]!.clock.at(tt));
            return first.cp.pos[id]!(0);
          };
          prog.players.push({ beat: beat.id, id, kit: me.kit, pos, show: show + (me.delay ?? 0), hide, action: (tt) => parts[active(tt)]!.clock.at(tt) });
        }
        for (const p of parts) {
          for (const tr of p.cp.trails)
            prog.lines.push({ beat: beat.id, from: tr.from, to: (tt) => p.cp.pos[tr.id]!(p.clock.at(tt)), t: p.clock.reelAt(tr.at), d: 0.01, ease: "power3.inOut", hide: linesHide, colour: "#FFFFFF", width: 4, dash: "14 10" });
          for (const l of p.cp.lines) {
            const zoneLine = l.kind === "zone" && ref.zone;
            prog.lines.push({ beat: beat.id, from: l.from, to: (tt) => l.head(p.clock.at(tt)), t: p.clock.reelAt(l.at), d: 0.01, ease: "power3.inOut", hide: linesHide, colour: zoneLine ? zoneColour : "#FFFFFF", width: l.width ?? (zoneLine ? 6 : 4), dash: "14 10" });
          }
          const lastShot = p.def.ball?.some((e) => e.type === "shot");
          p.cp.kicks.forEach((k, i) => prog.sfx.push({ src: kick, start: p.clock.reelAt(k), d: 0.261, volume: i === p.cp.kicks.length - 1 && lastShot ? 0.9 : 0.7 }));
          for (const s of p.slow.filter((w) => w.speed < 1)) {
            prog.slowmo.push([T0 + s.at, T0 + s.at + s.for]);
            prog.sfx.push({ src: swoosh, start: T0 + s.at - 0.2, d: 0.82, volume: 0.45, rate: 0.6 });
          }
          if (p.rewind) {
            prog.rewinds.push([T0 + p.rewind.at, T0 + p.rewind.at + p.rewind.for]);
            prog.sfx.push({ src: "assets/sfx/rewind.mp3", start: T0 + p.rewind.at, d: 0.94, volume: 0.8 });
          }
        }
        // the takes' drawings, on each part's own clock (reel director phase 3)
        parts.forEach((p, i) => {
          if (!p.draw.length) return;
          const from = Math.max(show, i ? p.start : -Infinity), to = Math.min(hide, i + 1 < parts.length ? parts[i + 1]!.start : Infinity);
          addDrawings(prog, beat.id, p, from, to, E);
        });
        const withBall = parts.filter((p) => p.cp.ball);
        if (withBall.length) {
          const ballAt = (tt: number) => {
            const k = active(tt);
            for (let i = k; i >= 0; i--) if (parts[i]!.cp.ball) return parts[i]!;
            return withBall[0]!;
          };
          prog.balls.push({
            beat: beat.id,
            pos: (tt) => { const p = ballAt(tt); return p.cp.ball!.pos(p.clock.at(tt)); },
            h: (tt) => { const p = ballAt(tt); return p.cp.ball!.h(p.clock.at(tt)); },
            show: show + (withBall[0]!.def.ballDelay ?? 0),
            hide,
          });
        }
      }
    }

    for (const m of onPlayers) {
      const p = prog.players.find((q) => q.beat === beat.id && q.id === m.player);
      if (!p) continue; // the check names it
      const t0 = at(m.at), t1 = Math.min(at(m.until, d), p.hide);
      if (m.mark === "doubt") prog.doubts.push({ beat: beat.id, player: m.player, pos: p.pos, t: t0, hide: t1 });
      else if (m.mark === "spotlight") prog.spotlights.push({ beat: beat.id, player: m.player, pos: p.pos, t: t0, hide: t1, r: m.r ?? 1.4, ...(m.label ? { label: m.label } : {}) });
      else {
        // the metres along his real path, sampled 30 times a second
        const step = 1 / 30, cum: number[] = [0];
        let last = p.pos(t0);
        for (let tt = t0 + step; tt <= t1 + step / 2; tt += step) {
          const q = p.pos(tt);
          cum.push(cum[cum.length - 1]! + Math.hypot(q[0] - last[0], q[1] - last[1]));
          last = q;
        }
        const from = m.from ?? 0;
        const metres = (tt: number) => {
          if (tt <= t0) return from;
          const k = Math.min(cum.length - 1, (tt - t0) / step), i = Math.floor(k);
          return from + cum[i]! + (cum[Math.min(i + 1, cum.length - 1)]! - cum[i]!) * (k - i);
        };
        const act = p.action ?? ((tt: number) => tt);
        const seconds = m.time ? (tt: number) => Math.max(0, act(Math.min(tt, t1)) - act(t0)) : null;
        prog.counters.push({ beat: beat.id, player: m.player, t: t0, hide: t1, metres, seconds, most: { metres: metres(t1), seconds: seconds ? seconds(t1) : null }, place: "bottom" });
      }
    }

    // the rule frame: the zones lit one after another, one word of the list on each
    if (beat.rule) {
      const r = beat.rule;
      r.zones.forEach((id, i) => {
        prog.zoneOps.push({ zone: id, op: "light", t: at(r.at) + i * 0.1, d: 0.4, o: { fill: r.fill ?? 0.9 } });
        const colour = PAGE.colour[zoneDef(id)?.colour ?? "lanes"];
        const rect = zoneRect(id);
        prog.tags.push({ beat: beat.id, text: `${r.words}.${i}`, raw: false, colour, ink: inkOn(colour), spot: (spotOf(id) as Pt) ?? [34, 52.5], size: r.size ?? 78, t: at(r.at) + 0.4 + i * (r.step ?? 0.7), d: 0.45, ...(rect ? { lane: [rect[0], rect[1]] as [number, number] } : {}) });
        prog.sfx.push({ src: ding, start: at(r.at) + 0.35 + i * (r.step ?? 0.7), d: 0.95, volume: 0.45 });
      });
    }

    // words
    // the open card draws its own words (copy key "open"); the end cards theirs
    if (beat.title && beat.brand !== "endcard" && beat.brand !== "next-part" && beat.brand !== "open" && beat.brand !== "live-open") {
      const tt = typeof beat.title === "string" ? { key: beat.title } : beat.title;
      const c = opts.copy?.[tt.key] as Record<string, unknown> | undefined;
      const style = tt.style ?? (c && "l1" in c ? "card" : "zone");
      let bar: string | undefined, ink: string = PAGE.labelInk;
      if (tt.zone === "thirds") bar = THIRDS_BAR;
      else if (tt.zone) {
        const z = zoneDef(tt.zone);
        if (z) (bar = PAGE.colour[z.colour]), (ink = inkOn(bar));
      }
      const start = at(tt.at);
      prog.titles.push({ beat: beat.id, key: tt.key, style, start, end: at(tt.until, d - 0.05), first: beat.brand === "hook" && start === T0, ...(bar ? { bar } : {}), ink });
    }
    if (beat.caption) {
      const c = typeof beat.caption === "string" ? { key: beat.caption } : beat.caption;
      prog.captions.push({ beat: beat.id, key: c.key, start: at(c.at, 0.5), end: at(c.until, d - 0.5) });
    }
    if (beat.voice) prog.voices.push({ beat: beat.id, line: beat.voice.line, start: at(beat.voice.at, 0.15), style: beat.voice.style ?? "lively", ...(beat.voice.mood ? { mood: beat.voice.mood } : {}) });
  }
  // the camera, now the players are known (a follow shot stays on one), with each goal's shake
  const cam = buildCamera(beats, (b) => {
    const id = b.beat.shot?.type === "follow" ? b.beat.shot.player : undefined;
    // this beat's player, else (a beat with no play of its own) the one still on the pitch from an earlier beat's play
    const p = id == null ? undefined : (prog.players.find((q) => q.beat === b.id && q.id === id) ?? (b.beat.play ? undefined : [...prog.players].reverse().find((q) => q.id === id && q.show <= b.start + 1e-6 && q.hide > b.start + 1e-6)));
    return p ? (s: number) => p.pos(b.start + s) : undefined;
  });
  prog.camera = prog.goals.length ? shaken(cam, prog.goals) : cam;
  for (const c of prog.counters) c.place = counterPlace(prog, c);
  // the pitch is drawn until the camera's last pose (the end card's sheet slides over it), at least
  // until the end card starts; the words until the last title or caption leaves
  // the corner logo: on by default after an open card, until the end card (or the reel's end)
  const open = prog.brand.open ?? prog.brand.liveOpen;
  if (open && list.cornerLogo !== false) {
    const start = open.start + open.d, end = endBeat ? endBeat.start : total;
    if (end > start) prog.brand.corner = { start, end };
  }
  if (endBeat) {
    const lastPose = Math.max(...beats.filter((b) => b.beat.shot).map((b) => Math.max(...shotPoses(b.beat.shot!, b.beat.d).map((p) => b.start + p.at))), 0);
    prog.stageEnd = Math.min(total, Math.max(endBeat.start + 0.2, lastPose));
    prog.wordsEnd = Math.max(endBeat.start, ...prog.titles.map((t) => t.end), ...prog.captions.map((c) => c.end));
    for (const op of prog.zoneOps) if (op.op === "breathe" && op.until === stageEnd) op.until = prog.stageEnd;
  }
  // one chip on screen at a time: a new chip replaces the one before it; none over the end card
  prog.chips.sort((a, b) => a.t - b.t);
  prog.chips.forEach((c, i) => {
    const next = prog.chips[i + 1];
    if (next && next.t < c.hide) (c.hide = next.t), (c.replaced = true);
    if (endBeat) c.hide = Math.min(c.hide, endBeat.start);
  });
  prog.sfx.sort((a, b) => a.start - b.start);
  for (const s of prog.sfx) s.start = Math.max(0, +s.start.toFixed(3));
  return prog;
}

/** The goal's shake: SHAKE.seconds of a small, fading, jittering move of the camera's target and yaw. */
export const SHAKE = { seconds: 0.45, metres: 0.35, yaw: 0.5 } as const;
function shaken(cam: (t: number) => Pose, goals: number[]): (t: number) => Pose {
  return (t) => {
    const p = cam(t);
    const g = goals.find((x) => t >= x && t < x + SHAKE.seconds);
    if (g == null) return p;
    const s = t - g, a = (1 - s / SHAKE.seconds) ** 2, k = p[4] / 30; // as strong on the screen at any distance
    return [p[0] + SHAKE.metres * k * a * Math.sin(2 * Math.PI * 17 * s), p[1] + SHAKE.metres * k * a * Math.cos(2 * Math.PI * 13 * s), p[2] + SHAKE.yaw * a * Math.sin(2 * Math.PI * 11 * s), p[3], p[4]];
  };
}

/** The counter's two slots, centred on x 510 (y: the plate's centre): above the captions, or under the titles. */
export const COUNTER = { size: 64, cy: { bottom: 1240, top: 660 }, h: 64 * 1.45 } as const;
/** The slot whose band (the full safe width) the counted player crosses least while it shows. */
function counterPlace(prog: Program, c: CounterOp): "bottom" | "top" {
  const p = prog.players.find((q) => q.beat === c.beat && q.id === c.player)!;
  const hits = { bottom: 0, top: 0 };
  for (let t = c.t; t < c.hide; t += 0.1) {
    const cam = cameraAt(prog.camera(t)), at = p.pos(t);
    const f = toCam(cam, V(at)), h = toCam(cam, V([at[0], at[1], PLAYER_H]));
    if (f[2] < NEAR || h[2] < NEAR) continue;
    const foot = scr(cam, f), top = scr(cam, h);
    for (const k of ["bottom", "top"] as const) {
      const y0 = COUNTER.cy[k] - COUNTER.h / 2 - 20, y1 = COUNTER.cy[k] + COUNTER.h / 2 + 20;
      if (foot[0] > 40 && foot[0] < 980 && top[1] < y1 && foot[1] > y0) hits[k]++;
    }
  }
  return hits.top < hits.bottom ? "top" : "bottom";
}

/** A copy key's value in one language: "halfspace", "ground.thirds.0". */
export function copyAt(copy: unknown, key: string): unknown {
  return key.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), copy);
}

// ---------------------------------------------------------------- drawings (reel director phase 3)

/** One part of a play, as compile builds it. */
interface DrawPart { def: PlayDef; cp: CompiledPlay; clock: { at: (t: number) => number }; draw: CineDrawing[] }
/** the step the drawings' windows are found at, reel seconds */
const WIN_STEP = 1 / 60;

/**
 * When a drawing shows, in reel time: while its play's clock is inside [in, out] (action seconds),
 * between `from` and `to` (the part on the pitch). A drawing that lasts to the play's end stays while
 * the play holds there. Slow motion stretches a window, a freeze holds it, a rewind can open it again.
 */
export function drawWindows(clock: { at: (t: number) => number }, length: number, a0: number, a1: number, from: number, to: number): [number, number][] {
  const out: [number, number][] = [];
  if (!(to > from)) return out;
  const toEnd = a1 >= length - 1e-6;
  let open: number | null = null;
  const n = Math.ceil((to - from) / WIN_STEP);
  for (let i = 0; i <= n; i++) {
    const t = Math.min(to, from + i * WIN_STEP), m = clock.at(t);
    const on = m >= a0 - 1e-6 && (m < a1 - 1e-6 || (toEnd && m >= length - 1e-6));
    if (on && open == null) open = t;
    if (!on && open != null) out.push([open, t]), (open = null);
  }
  if (open != null) out.push([open, to]);
  return out.filter(([a, b]) => b - a >= 0.05).map(([a, b]) => [+a.toFixed(3), +b.toFixed(3)]);
}

/** The centre of a shape (the mean of its points): where a space box's plate stands. */
const centreOf = (pts: readonly Pt[]): Pt => (pts.length ? [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length] : [34, 52.5]);

/** A part's drawings as the program's ops: paths, areas, plates, spotlights and "?" bubbles, in the reel's accent or the drawing's colour. */
function addDrawings(prog: Program, beat: string, p: DrawPart, from: number, to: number, E: EaseResolver) {
  const where = (id: string, t: number): Pt | undefined => p.cp.pos[id]?.(p.clock.at(t));
  const who = (id: string) => prog.players.find((q) => q.beat === beat && q.id === id);
  const kits = p.def.players.map((q) => ({ id: q.id, team: (q.kit === "home" ? "home" : "away") as "home" | "away", kit: q.kit }));
  const inOut = E("power1.inOut");
  for (const d of p.draw) {
    const colour = drawColour(d.colour, prog.accent);
    for (const [a, b] of drawWindows(p.clock, p.cp.length, d.in, d.out, from, to)) {
      switch (d.type) {
        case "box": {
          const pts = d.points as Pt[];
          const shape = (t: number): Pt[] => {
            if (!d.pin) return pts;
            const A = where(d.pin[0], t), B = where(d.pin[1], t);
            return A && B ? unpinPoints(pts, A, B) : [];
          };
          prog.areas.push({ beat, id: d.id, colour, shape, t: a, hide: b });
          if (d.label) prog.tags.push({ beat, text: d.label, raw: false, colour, ink: inkOn(colour), spot: centreOf(shape(a)), ...(d.pin ? { follow: (t: number) => centreOf(shape(t)) } : {}), size: DRAW_LOOK.label.size, t: a + DRAW_LOOK.box.label, hide: b });
          break;
        }
        case "offside":
          prog.paths.push({
            beat, id: d.id, kind: "offside", colour, t: a, hide: b,
            points: (t) => {
              const my = d.my ?? autoOffside(kits, Object.fromEntries(p.def.players.map((q) => [q.id, where(q.id, t)!])));
              return my == null ? [] : [[0, my], [PAGE.pitch.w, my]];
            },
          });
          break;
        case "run": {
          const pts = d.points as Pt[], times = d.times;
          const recorded = d.player && times && times.length === pts.length;
          const span = Math.min(DRAW_LOOK.run.drawMax, Math.max(0.1, (d.out - d.in) * DRAW_LOOK.run.drawFor));
          const progress = (t: number) => {
            const m0 = p.clock.at(t);
            if (!recorded) return inOut(Math.max(0, Math.min(1, (m0 - d.in) / span)));
            if (m0 <= times[0]!) return 0;
            const m = m0 + DRAW_LOOK.run.lead;
            if (m >= times[times.length - 1]!) return 1;
            let i = 0;
            while (i < times.length - 2 && m >= times[i + 1]!) i++;
            const f = p.cp.pos[d.player!];
            return f ? alongPath(pts, i, f(m)) : 0;
          };
          prog.paths.push({ beat, id: d.id, kind: "run", colour, points: () => pts, progress, t: a, hide: b, ...(d.player ? { player: d.player } : {}) });
          break;
        }
        case "pass":
          prog.paths.push({ beat, id: d.id, kind: "pass", colour, t: a, hide: b, player: d.from, points: (t) => {
            const A = where(d.from, t);
            return A ? passPoints(A, d.to as Pt, d.curve) : [];
          } });
          break;
        case "spotlight": {
          const pl = who(d.player);
          if (pl) prog.spotlights.push({ beat, player: d.player, pos: pl.pos, t: a, hide: b, r: 1.4, ...(d.tag ? { label: d.tag, labelRaw: true } : {}), ...(d.colour ? { colour } : {}) });
          break;
        }
        case "question": {
          const pl = who(d.player);
          if (pl) prog.doubts.push({ beat, player: d.player, pos: pl.pos, t: a, hide: b, ...(d.colour ? { colour } : {}) });
          break;
        }
        case "label":
          prog.tags.push({ beat, text: d.text, raw: false, colour, ink: inkOn(colour), spot: d.at as Pt, size: DRAW_LOOK.label.size, t: a, hide: b });
          break;
      }
    }
  }
}
