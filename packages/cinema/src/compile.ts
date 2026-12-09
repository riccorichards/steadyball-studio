/**
 * A shot list (cinematic.json) compiled into one reel program: when each beat starts, the camera,
 * every zone action, mark, player and ball with its reel times, the titles, captions, voice lines,
 * brand blocks, slow-motion windows and sounds. The program has no DOM: stage.ts draws it with the
 * scene, the check measures it, the HyperFrames entry lays out its clips from it.
 */
import type { CamPose, Cinematic, CinematicBeat, Shot, Slowmo } from "@pss/schema";
import { BRAND_BLOCKS, EDGES, PLAYS, spotOf, zoneRect } from "./library";
import { ease as builtinEase, frame, spline, type CamKey, type EaseResolver, type Pose } from "./maths";
import { PAGE, inkOn, zoneDef, type Pt } from "./page";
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
export interface TagOp { beat: string; text: string; raw: boolean; colour: string; ink: string; spot: Pt; size: number; t: number; hide?: number }
export interface LineOp { beat: string; from: Pt | ((t: number) => Pt); to: Pt | ((t: number) => Pt); t: number; d: number; ease: string; hide?: number; colour: string; width: number; dash?: string }
export interface PaintOp { beat: string; text: string; spot: Pt; t: number; hide?: number; h?: number; colour?: string }
export interface PlayerOp { beat: string; id: string; kit: "home" | "away" | "keeper"; pos: (t: number) => Pt; show: number; hide: number }
export interface BallOp { beat: string; pos: (t: number) => Pt; h: (t: number) => number; show: number; hide: number }
export interface TitleOp { beat: string; key: string; style: "card" | "zone"; start: number; end: number; first: boolean; bar?: string; ink: string }
export interface CaptionOp { beat: string; key: string; start: number; end: number }
export interface VoiceOp { beat: string; line: string; start: number; style: "calm" | "lively" }
export interface SfxOp { src: string; start: number; d: number; volume: number; rate?: number }

export interface Program {
  id: string;
  series: string;
  total: number;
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
  brand: { hook?: { start: number; d: number }; endcard?: { start: number; d: number; title?: string } };
  slowmo: [number, number][];
  sfx: SfxOp[];
  /** marks of the "?": where and when (the check's key drawings) */
  mysteries: { beat: string; zone: string; t: number; size: number }[];
}

export const THIRDS_BAR = `linear-gradient(90deg,${PAGE.colour.buildup} 0 33.3%,${PAGE.colour.middle} 33.3% 66.6%,${PAGE.colour.finishing} 66.6%)`;
const DEFAULT_POSE: Pose = [34, 52.5, 0, 60, 130];

/** A shot's poses: its own, or the ones its type gives. Beat seconds. */
export function shotPoses(shot: Shot, d: number): CamPose[] {
  if (shot.poses) return shot.poses;
  const on = shot.on;
  switch (shot.type) {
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
function buildCamera(beats: BeatTimes[]): (t: number) => Pose {
  const own: CamKey[][] = beats.map((b) =>
    b.beat.shot ? shotPoses(b.beat.shot, b.end - b.start).map((p): CamKey => [b.start + p.at, resolvePose(p, b.beat.shot), !!p.hold]).sort((x, y) => x[0] - y[0]) : [],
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

const slowmoList = (s: Slowmo | Slowmo[] | undefined): Slowmo[] => (s ? (Array.isArray(s) ? s : [s]) : []);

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
  const endBeat = beats.find((b) => b.beat.brand === "endcard");
  const stageEnd = endBeat ? Math.min(total, endBeat.start + 0.2) : total;
  const wordsEnd = endBeat ? endBeat.start : total;

  const prog: Program = {
    id: list.id, series: list.series, total, stageEnd, wordsEnd, beats,
    camera: buildCamera(beats),
    zoneOps: [], tags: [], lines: [], paints: [], players: [], balls: [], titles: [], captions: [], voices: [],
    brand: {}, slowmo: [], sfx: [], mysteries: [],
  };
  const swoosh = "assets/sfx/swoosh.mp3", kick = "assets/sfx/kick.mp3", ding = "assets/sfx/ding.mp3";

  for (const b of beats) {
    const { beat } = b, T0 = b.start, d = beat.d;
    const at = (s: number | undefined, def = 0) => T0 + (s ?? def);

    // the camera's move in: a swoosh as each new shot starts
    if (beat.shot && b.index > 0) prog.sfx.push({ src: swoosh, start: T0 - 0.2, d: 0.5, volume: 0.4 });

    // brand blocks
    if (beat.brand === "hook") prog.brand.hook = { start: T0, d: Math.min(d, BRAND_BLOCKS.hook!.seconds!) };
    if (beat.brand === "endcard") {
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
            prog.tags.push({ beat: beat.id, text: z.text ?? "", raw: false, colour, ink: inkOn(colour), spot: (z.spot as Pt) ?? (spotOf(z.id) as Pt), size: z.size ?? 40, t: zt, ...(z.until != null ? { hide: at(z.until) } : {}) });
          else prog.zoneOps.push({ zone: z.id, op: "label", t: zt, text: z.text ?? "", raw: false, size: z.size });
          break;
        }
      }
    }

    // marks
    for (const m of beat.marks ?? []) {
      if (m.mark === "line") {
        const [a, bb] = m.edge ? EDGES[m.edge] ?? [[0, 0], [0, 0]] : [m.from as Pt, m.to as Pt];
        prog.lines.push({ beat: beat.id, from: a, to: bb, t: at(m.at), d: m.for ?? 0.7, ease: m.ease ?? "power3.inOut", ...(m.until != null ? { hide: at(m.until) } : {}), colour: m.colour ?? "#FFFFFF", width: m.width ?? 4, ...(m.dash ? { dash: m.dash } : {}) });
      } else if (m.mark === "?") {
        const size = m.size ?? 96;
        prog.zoneOps.push({ zone: m.zone, op: "label", t: at(m.at), text: "?", raw: true, size });
        prog.mysteries.push({ beat: beat.id, zone: m.zone, t: at(m.at), size });
        prog.sfx.push({ src: ding, start: at(m.at) - 0.02, d: 1.045, volume: 0.6 });
      } else {
        prog.paints.push({ beat: beat.id, text: m.text, spot: m.spot as Pt, t: at(m.at), ...(m.until != null ? { hide: at(m.until) } : {}), ...(m.h ? { h: m.h } : {}), ...(m.colour ? { colour: m.colour } : {}) });
      }
    }

    // the play
    if (beat.play) {
      const def = beat.play.def ?? (beat.play.id ? PLAYS[beat.play.id] : undefined);
      if (def) {
        const cp: CompiledPlay = compilePlay(def, E);
        const slow = slowmoList(beat.play.slowmo);
        const clock = actionClock(at(beat.play.at), cp.length, T0, slow);
        const show = at(beat.play.show, 0.2), hide = at(beat.play.hide, d - 0.15);
        const zoneColour = beat.play.zone ? PAGE.colour[zoneDef(beat.play.zone)?.colour ?? "lanes"] : "#FFFFFF";
        for (const p of def.players)
          prog.players.push({ beat: beat.id, id: p.id, kit: p.kit, pos: (tt) => cp.pos[p.id]!(clock.at(tt)), show: show + (p.delay ?? 0), hide });
        for (const tr of cp.trails)
          prog.lines.push({ beat: beat.id, from: tr.from, to: (tt) => cp.pos[tr.id]!(clock.at(tt)), t: clock.reelAt(tr.at), d: 0.01, ease: "power3.inOut", hide: hide - 0.1, colour: "#FFFFFF", width: 4, dash: "14 10" });
        for (const l of cp.lines) {
          const zoneLine = l.kind === "zone" && beat.play.zone;
          prog.lines.push({ beat: beat.id, from: l.from, to: (tt) => l.head(clock.at(tt)), t: clock.reelAt(l.at), d: 0.01, ease: "power3.inOut", hide: hide - 0.1, colour: zoneLine ? zoneColour : "#FFFFFF", width: zoneLine ? 5 : 4, dash: "14 10" });
        }
        if (cp.ball) {
          const ball = cp.ball;
          prog.balls.push({ beat: beat.id, pos: (tt) => ball.pos(clock.at(tt)), h: (tt) => ball.h(clock.at(tt)), show: show + (def.ballDelay ?? 0), hide });
        }
        cp.kicks.forEach((k, i) => prog.sfx.push({ src: kick, start: clock.reelAt(k), d: 0.261, volume: i === cp.kicks.length - 1 && def.ball?.some((e) => e.type === "shot") ? 0.9 : 0.7 }));
        for (const s of slow) {
          prog.slowmo.push([T0 + s.at, T0 + s.at + s.for]);
          prog.sfx.push({ src: swoosh, start: T0 + s.at - 0.2, d: 0.82, volume: 0.45, rate: 0.6 });
        }
      }
    }

    // words
    if (beat.title && beat.brand !== "endcard") {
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
      prog.titles.push({ beat: beat.id, key: tt.key, style, start, end: at(tt.until, d - 0.05), first: start === 0, ...(bar ? { bar } : {}), ink });
    }
    if (beat.caption) {
      const c = typeof beat.caption === "string" ? { key: beat.caption } : beat.caption;
      prog.captions.push({ beat: beat.id, key: c.key, start: at(c.at, 0.5), end: at(c.until, d - 0.5) });
    }
    if (beat.voice) prog.voices.push({ beat: beat.id, line: beat.voice.line, start: at(beat.voice.at, 0.15), style: beat.voice.style ?? "calm" });
  }
  prog.sfx.sort((a, b) => a.start - b.start);
  for (const s of prog.sfx) s.start = Math.max(0, +s.start.toFixed(3));
  return prog;
}

/** A copy key's value in one language: "halfspace", "ground.thirds.0". */
export function copyAt(copy: unknown, key: string): unknown {
  return key.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), copy);
}
