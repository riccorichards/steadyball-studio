// Measure a lesson's story, beat by beat, with the app's own playback (docs/reel-team.md: the Tactics
// designer and reviewer measure the play instead of guessing):
//
//   pnpm measure-story <lesson.json> [--step 100]
//
// For every beat: where each player starts and ends (pitch units and metres), the ball, the passes
// played and how clear their lanes were, each run's length and how far it bends from a straight
// line, and, sampled through the beat, which opponents are in each of our players' cover shadow
// (the app's shadow: 15 m, 20° each side) and when that changes. Prints plain text.
import { readFileSync } from "node:fs";
import { playStory } from "../vendor/steadyball/packages/playback/src/index.ts";
import {
  angleTo,
  angleDiff,
  pathLengthM,
  pointSegmentM,
  shadowCone,
  signedDistanceToShape,
  toM,
  type P,
} from "../vendor/steadyball/packages/geometry/src/index.ts";

const args = process.argv.slice(2);
const file = args.find((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
const stepMs = Number(args[args.indexOf("--step") + 1] || 100) || 100;
if (!file) {
  console.error("Usage: pnpm measure-story <lesson.json> [--step 100]");
  process.exit(2);
}

type Pos = { x: number; y: number; facing?: number };
const lesson = JSON.parse(readFileSync(file, "utf8"));
const anim = lesson.steps?.find((s: { kind: string }) => s.kind === "animation");
if (!anim?.story) {
  console.error("No animation step with a story in this lesson.");
  process.exit(1);
}
const scene = anim.scene;
const team: Record<string, "home" | "away"> = Object.fromEntries(
  scene.players.map((p: { id: string; team: "home" | "away" }) => [p.id, p.team]),
);
const ids = Object.keys(team).sort();
const home = ids.filter((id) => team[id] === "home");
const away = ids.filter((id) => team[id] === "away");

const m = (a: P, b: P) => {
  const A = toM(a);
  const B = toM(b);
  return Math.hypot(A.mx - B.mx, A.my - B.my);
};
const f1 = (n: number) => n.toFixed(1);
const pt = (p: Pos) => `(${f1(p.x)}, ${f1(p.y)})`;
const en = (t: unknown) => (t && typeof t === "object" ? ((t as Record<string, string>).en ?? "") : "");

/** Is `target` in `presser`'s shadow with the ball at `ball`? Negative = inside, in metres. */
const shadowDepth = (presser: P, ball: P, target: P) =>
  signedDistanceToShape(target, shadowCone(presser, ball));

/** Who is hidden from the ball, as "h10>a8" pairs. The ball holder is never "hidden". */
function hiddenPairs(players: Record<string, Pos>, ball: P, holder: string | null): string[] {
  const out: string[] = [];
  for (const h of home)
    for (const a of away) {
      if (a === holder || !players[h] || !players[a]) continue;
      if (m(players[h], ball) < 0.3) continue;
      if (shadowDepth(players[h], ball, players[a]) < 0) out.push(`${h}>${a}`);
    }
  return out;
}

/** Closest player of the other team to the line from `from` to `to`, in metres. */
function laneClearance(players: Record<string, Pos>, from: string, to: P): string {
  const own = team[from];
  let best = Infinity;
  let who = "";
  for (const id of ids) {
    if (team[id] === own || !players[id]) continue;
    const d = pointSegmentM(toM(players[id]), toM(players[from]), toM(to)).d;
    if (d < best) [best, who] = [d, id];
  }
  return who ? `${f1(best)} m (${who})` : "no opponent";
}

const played = playStory(scene, anim.story, "measure");
console.log(`${lesson.id}: ${played.length} beats, ${home.length} ours (${home.join(", ")}), ` +
  `${away.length} theirs (${away.join(", ")}). Units: pitch x 0–100 = 68 m, y 0–100 = 105 m.`);

played.forEach((pb, i) => {
  const beat = anim.story[i];
  const tag = beat.predict ? "call" : (beat.tag ?? "situation");
  console.log(`\n── Beat ${i + 1} [${tag}]${beat.reset ? " reset" : ""}${beat.rewind ? " rewind" : ""}: ${en(beat.say)}`);
  if (beat.predict) {
    console.log(`  question: ${en(beat.predict.question)}`);
    for (const o of beat.predict.options) console.log(`   ${o.right ? "✓" : "✗"} ${en(o.text)}`);
  }

  const frames =
    pb.clip.kind === "play"
      ? pb.clip.sim.frames
      : [{ t: 0, players: pb.clip.state.players as unknown as Record<string, Pos>, ball: { ...pb.clip.state.ball.at, holder: pb.clip.state.ball.holder } }];
  const first = frames[0];
  const last = frames[frames.length - 1];
  const posOf = (f: typeof first, id: string): Pos =>
    "at" in (f.players[id] as object) ? (f.players[id] as unknown as { at: Pos; facing?: number }).at : (f.players[id] as Pos);
  const playersAt = (f: typeof first) => Object.fromEntries(ids.map((id) => [id, { ...posOf(f, id), facing: (f.players[id] as Pos).facing }]));
  const startP = playersAt(first);
  const endP = playersAt(last);
  const ballAt = (f: typeof first): P => ("at" in (f.ball as object) ? (f.ball as unknown as { at: P }).at : f.ball);

  if (pb.clip.kind === "play") console.log(`  plays ${f1(pb.clip.sim.durationMs / 1000)} s`);
  for (const id of ids) {
    const s = startP[id];
    const e = endP[id];
    const moved = m(s, e);
    const face = e.facing !== undefined ? `, facing ${Math.round(e.facing)}°` : "";
    console.log(`  ${id}: ${moved > 0.05 ? `${pt(s)} → ${pt(e)}, ${f1(moved)} m` : pt(e)}${face}`);
  }
  const holder = last.ball.holder;
  console.log(`  ball: ${holder ? `with ${holder}` : "loose"} at ${pt(ballAt(last))}`);

  // Distances from each of our players to the ball, at the end.
  for (const h of home) {
    const b = ballAt(last);
    const towardBall = endP[h].facing !== undefined ? Math.abs(angleDiff(endP[h].facing!, angleTo(endP[h], b))) : NaN;
    console.log(`  ${h} → ball ${f1(m(endP[h], b))} m${Number.isNaN(towardBall) ? "" : `, ${Math.round(towardBall)}° off facing the ball`}`);
  }

  // Runs and passes in the script.
  for (const st of beat.script ?? []) walk(st);
  function walk(st: { kind: string; [k: string]: unknown }): void {
    if (st.kind === "group") return (st.script as { steps: typeof st[] }).steps.forEach(walk);
    if (st.kind === "run_path") {
      const path = st.path as P[];
      const a = path[0];
      const z = path[path.length - 1];
      let bend = 0;
      for (const p of path) bend = Math.max(bend, pointSegmentM(toM(p), toM(a), toM(z)).d);
      console.log(`  run ${st.who}: ${f1(pathLengthM(path))} m along the path, ${f1(m(a, z))} m straight, bends up to ${f1(bend)} m off the straight line, ${st.ms} ms`);
    }
    if (st.kind === "move") console.log(`  move ${st.who} → ${pt(st.to as Pos)} (straight), ${st.ms} ms`);
    if (st.kind === "pass") {
      const to = typeof st.to === "string" ? startP[st.to] : (st.to as P);
      console.log(`  pass ${st.from} → ${typeof st.to === "string" ? st.to : pt(to)}${st.interceptedBy ? ` (cut out by ${st.interceptedBy})` : ""}; lane at the beat's start: closest opponent ${laneClearance(startP, st.from as string, to)}`);
    }
  }
  if (pb.clip.kind === "play")
    for (const ev of pb.clip.sim.events)
      if (ev.kind === "pass" || ev.kind === "received" || ev.kind === "tackle" || ev.kind === "shot")
        console.log(`  at ${f1(ev.t / 1000)} s: ${JSON.stringify(ev).replace(/"t":[\d.]+,?/, "")}`);

  // Shadows through the beat.
  let prev = "";
  let lastT = -Infinity;
  for (const f of frames) {
    if (f.t - lastT < stepMs && f !== last) continue;
    lastT = f.t;
    const now = hiddenPairs(playersAt(f), ballAt(f), f.ball.holder).join(" ");
    if (now !== prev || f === first) console.log(`  shadow at ${f1(f.t / 1000)} s: ${now || "nobody hidden"}`);
    prev = now;
  }
  // How deep inside (or how far outside) each opponent is, at the end.
  for (const h of home)
    for (const a of away) {
      if (a === holder) continue;
      const d = shadowDepth(endP[h], ballAt(last), endP[a]);
      console.log(`  end: ${a} ${d < 0 ? `inside ${h}'s shadow by ${f1(-d)} m` : `${f1(d)} m outside ${h}'s shadow`}`);
    }
});
