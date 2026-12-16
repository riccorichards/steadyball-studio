/**
 * The program drawn with the scene: every zone action, plate, line, word on the grass, player and
 * ball in place, the camera set. After this, scene.render(t) draws any moment of the reel.
 */
import { DRAW_LOOK, copyAt, type Program } from "./compile";
import { PAGE, inkOn } from "./page";
import { createScene, type SceneOptions } from "./scene";
import type { FaceMeasure } from "./brand";
import { DOUBT, MARK_CHIP, SPOT_TAG, chipBox, counterBox, doubtBox } from "./words";
import { counterText } from "./lang";
import { estimateWidth } from "./fit";

export interface StageOptions extends SceneOptions {
  /** text widths in the brand faces (the counter's plate): the browser passes a canvas measure; default an estimate */
  measure?: FaceMeasure;
}

/** The words of a copy key in one language (an array or object key yields nothing). */
export function words(copy: unknown, key: string): string {
  const v = copyAt(copy, key);
  return typeof v === "string" ? v : "";
}

export function buildStage(svg: SVGSVGElement, prog: Program, copy: unknown, opts: StageOptions = {}) {
  const map = createScene(svg, opts);
  map.cameraFn(prog.camera);
  for (const op of prog.zoneOps) {
    const z = map.zone(op.zone);
    if (!z) continue;
    if (op.op === "light") z.light(op.t, op.d, op.o);
    else if (op.op === "halo") z.halo(op.t, op.v, op.d);
    else if (op.op === "dim") z.dim(op.t, op.level, op.d);
    else if (op.op === "off") z.off(op.t, op.d);
    else if (op.op === "breathe") z.breathe(op.t, op.until, op.depth);
    else z.label(op.raw ? op.text : words(copy, op.text), op.t, { raw: op.raw, ...(op.size ? { size: op.size } : {}) });
  }
  for (const tg of prog.tags) {
    const it = map.tag(tg.raw ? tg.text : words(copy, tg.text), tg.colour, tg.follow ?? tg.spot, { size: tg.size, ink: tg.ink, raw: tg.raw, ...(tg.lane ? { lane: tg.lane } : {}) }).show(tg.t, tg.d);
    if (tg.hide != null) it.hide(tg.hide);
  }
  for (const l of prog.lines) {
    const it = map.line(l.from, l.to, { color: l.colour, width: l.width, ...(l.dash ? { dash: l.dash } : {}) }).draw(l.t, l.d, l.ease);
    if (l.hide != null) it.hide(l.hide);
  }
  for (const m of prog.marks) {
    if (m.kind === "ring") map.arc(m.spot, m.size, 0, 359, { color: PAGE.red, width: 7, head: 0.01 }).draw(m.t, 0.35).hide(m.hide, 0.2);
    else map.tick(m.spot, m.size).draw(m.t, 0.35).hide(m.hide, 0.2);
  }
  for (const p of prog.paints) {
    const it = map.paint(words(copy, p.text), p.spot, { ...(p.h ? { h: p.h } : {}), ...(p.colour ? { color: p.colour } : {}) }).show(p.t);
    if (p.hide != null) it.hide(p.hide);
  }
  // the spotlight's ring and tag, the counter's edge, the chip and the "?" bubble: the reel's accent (default cyan)
  for (const s of prog.spotlights) {
    const colour = s.colour ?? prog.accent, ink = s.colour ? inkOn(s.colour) : prog.accentInk;
    map.spotlight(s.pos, s.r, { color: colour }).show(s.t).hide(s.hide);
    if (s.label) map.tag(s.labelRaw ? s.label : words(copy, s.label), colour, s.pos, { size: SPOT_TAG.size, ink, lift: SPOT_TAG.lift, ...(s.labelRaw ? { raw: true } : {}) }).show(s.t + 0.15).hide(s.hide);
  }
  const lang = opts.lang ?? "en", measure: FaceMeasure = opts.measure ?? ((_f, s, px) => estimateWidth(s, px));
  for (const c of prog.counters)
    map.counter((t) => counterText(c.metres(t), c.seconds ? c.seconds(t) : null, lang), counterBox(c, lang, measure), { edge: prog.accent }).show(c.t).hide(c.hide);
  for (const c of prog.chips) {
    const box = chipBox(words(copy, c.text), lang, measure);
    map.chip(box.text, box, prog.accent, prog.accentInk, MARK_CHIP.pop).show(c.t).hide(c.hide, c.replaced ? 0.1 : 0.2);
  }
  for (const d of prog.doubts) map.doubt(d.pos, d.colour ?? prog.accent, d.colour ? inkOn(d.colour) : prog.accentInk, { ...DOUBT, box: doubtBox }).show(d.t).hide(d.hide);
  // the recorded takes' drawings (reel director phase 3): the space box is a zone of its own (its edge
  // draws in, it glows and breathes), the paths are the scene's lines with a glow and a head
  for (const a of prog.areas) {
    const B = DRAW_LOOK.box;
    map.area(`draw-${a.beat}-${a.id}`, a.shape, a.colour).light(a.t, 0.35, { drawEdge: B.drawEdge, fill: B.fill, halo: B.halo }).breathe(a.t + B.drawEdge, a.hide, B.depth).off(a.hide, 0.3);
  }
  for (const p of prog.paths) {
    const k = p.kind, R = DRAW_LOOK.run, P = DRAW_LOOK.pass, O = DRAW_LOOK.offside;
    const o = k === "run" ? { width: R.width, glow: R.glow, head: R.head, smooth: true } : k === "pass" ? { width: P.width, dash: P.dash } : { width: O.width, glow: O.glow };
    map.path(p.points, { color: p.colour, ...o, ...(p.progress ? { progress: p.progress } : {}) }).draw(p.t, p.progress ? 0.05 : k === "pass" ? P.drawFor : O.drawFor).hide(p.hide, 0.25);
  }
  // the order the original scene made them in: players, then the ball of each beat
  const beatsWithActors = [...new Set([...prog.players.map((p) => p.beat), ...prog.balls.map((b) => b.beat)])];
  for (const id of beatsWithActors) {
    for (const p of prog.players.filter((q) => q.beat === id)) map.player(p.pos, { kit: p.kit }).show(p.show).hide(p.hide);
    for (const b of prog.balls.filter((q) => q.beat === id)) map.ball(b.pos, b.h).show(b.show).hide(b.hide);
  }
  return map;
}
