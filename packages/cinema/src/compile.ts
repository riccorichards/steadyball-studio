/**
 * A shot list (cinematic.json) compiled into one reel program: when each beat starts, the camera,
 * every zone action, mark, player and ball with its reel times, the titles, captions, voice lines,
 * brand blocks, slow-motion windows and sounds. The program has no DOM: stage.ts draws it with the
 * scene, the check measures it, the HyperFrames entry lays out its clips from it.
 */
import type { CamPose, Cinematic, CinematicBeat, Focus, PlayDef, Shot } from "@pss/schema";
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
export interface TagOp {
  beat: string; text: string; raw: boolean; colour: string; ink: string; spot: Pt; size: number; t: number; d?: number; hide?: number;
  /** the strip across the pitch [mx from, mx to] the plate must stay inside (the rule frame: its lane); it shrinks to fit (fit.ts) */
  lane?: [number, number];
}
/** A mark on the grass: the red ring of a loss, or the green tick of the right way. */
export interface MarkOp { beat: string; kind: "ring" | "tick"; spot: Pt; size: number; t: number; hide: number }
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
  brand: {
    hook?: { start: number; d: number };
    /** the still brand card (the reel's first beat) */
    open?: { start: number; d: number };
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
  sfx: SfxOp[];
  /** marks of the "?": where and when (the check's key drawings) */
  mysteries: { beat: string; zone: string; t: number; size: number }[];
  /** what a beat is about at reel time t: the playing part's focus, else the beat's; undefined = every drawing */
  focus: (beat: string, t: number) => Focus | undefined;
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
    camera: buildCamera(beats),
    zoneOps: [], tags: [], lines: [], paints: [], players: [], balls: [], titles: [], captions: [], voices: [],
    brand: {}, slowmo: [], flashes: [], rewinds: [], marks: [], sfx: [], mysteries: [],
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
      const parts = (ref.parts ?? [{ id: ref.id, def: ref.def, at: ref.at, slowmo: ref.slowmo, freeze: ref.freeze, rewind: ref.rewind }])
        .map((pt) => ({ pt, def: pt.def ?? (pt.id ? PLAYS[pt.id] : undefined) }))
        .filter((x): x is { pt: typeof x.pt; def: PlayDef } => !!x.def)
        .map(({ pt, def }) => {
          const cp: CompiledPlay = compilePlay(def, E);
          const slow = listOf(pt.slowmo);
          return { def, cp, slow, start: at(pt.at), clock: actionClock(at(pt.at), cp.length, T0, slow, listOf(pt.freeze), pt.rewind), rewind: pt.rewind };
        });
      if (parts.length) {
        const show = at(ref.show, 0.2), hide = at(ref.hide, d - 0.15), linesHide = ref.linesHide != null ? at(ref.linesHide) : hide - 0.1;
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
          prog.players.push({ beat: beat.id, id, kit: me.kit, pos, show: show + (me.delay ?? 0), hide });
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
    if (beat.title && beat.brand !== "endcard" && beat.brand !== "next-part" && beat.brand !== "open") {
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
    if (beat.voice) prog.voices.push({ beat: beat.id, line: beat.voice.line, start: at(beat.voice.at, 0.15), style: beat.voice.style ?? "calm" });
  }
  // the pitch is drawn until the camera's last pose (the end card's sheet slides over it), at least
  // until the end card starts; the words until the last title or caption leaves
  // the corner logo: on by default after an open card, until the end card (or the reel's end)
  const open = prog.brand.open;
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
  prog.sfx.sort((a, b) => a.start - b.start);
  for (const s of prog.sfx) s.start = Math.max(0, +s.start.toFixed(3));
  return prog;
}

/** A copy key's value in one language: "halfspace", "ground.thirds.0". */
export function copyAt(copy: unknown, key: string): unknown {
  return key.split(".").reduce<unknown>((o, k) => (o && typeof o === "object" ? (o as Record<string, unknown>)[k] : undefined), copy);
}
