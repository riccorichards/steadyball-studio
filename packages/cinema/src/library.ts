/**
 * The library's named things a shot list may use: spots, edges, plays, brand blocks. Each comes
 * from the approved page (page.ts = playbook/pitch-map.md), never invented per reel.
 */
import type { PlayDef } from "@pss/schema";
import { PAGE, ZONE_IDS, zoneCentre, zoneDef, type Pt } from "./page";
import { LIVE, OPEN } from "./brand";

/** Named spots (page metres). A zone id is a spot too: its centre. */
export const SPOTS: Record<string, Pt> = {
  "our-goal": [34, 0],
  "their-goal": [34, 105],
  middle: [34, 52.5],
  "our-box": [34, 11],
  "their-box": [34, 94],
};
export function spotOf(target: string | readonly number[]): Pt | undefined {
  if (typeof target !== "string") return [target[0]!, target[1]!];
  return SPOTS[target] ?? zoneCentre(target);
}
export const isTarget = (t: string | readonly number[]) => !!spotOf(t);

/** The page rectangle of a zone (a polygon zone: its bounds). */
export function zoneRect(id: string): [number, number, number, number] | undefined {
  const z = zoneDef(id);
  if (!z) return undefined;
  if (z.rect) return [...z.rect];
  const xs = z.poly!.map((p) => p[0]), ys = z.poly!.map((p) => p[1]);
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
}

/** Named edges of the page, as lines on the grass. */
export const EDGES: Record<string, [Pt, Pt]> = {
  ...Object.fromEntries(PAGE.thirdLines.map((my, i) => [`third-line-${i + 1}`, [[0, my], [68, my]] as [Pt, Pt]])),
  ...Object.fromEntries(PAGE.laneEdges.map((mx, i) => [`lane-edge-${i + 1}`, [[mx, 0], [mx, 105]] as [Pt, Pt]])),
  halfway: [[0, 52.5], [68, 52.5]],
};

const MV = PAGE.movements, X = PAGE.examples;
const plus = (p: Pt, d: Pt): Pt => [p[0] + d[0], p[1] + d[1]];
const B = MV.thirds.buildup, M = MV.thirds.middle, Fi = MV.thirds.finishing;
/** their 9 presses the right way only pressStop metres, along the line he pressed the wrong way */
const press = (() => {
  const d: Pt = [B.pressTo[0] - B.their9[0], B.pressTo[1] - B.their9[1]], l = Math.hypot(d[0], d[1]);
  return plus(B.their9, [(d[0] / l) * B.pressStop, (d[1] / l) * B.pressStop]);
})();

/** Named plays: the one short movement per zone on the page (playbook/pitch-map.md, "movements"). */
export const PLAYS: Record<string, PlayDef> = {
  // Zone 3: diagonal pass from the half-space into the box; the 9 sets off as the 8 strikes.
  "pitch-map/half-space": {
    players: [
      { id: "8", kit: "home", at: MV.half.passer8 },
      { id: "9", kit: "home", at: MV.half.runner9From, delay: 0.05, runs: [{ to: plus(MV.half.ballTo, [0.3, 0.5]), at: 0, d: MV.half.passSeconds, ease: "power1.inOut" }] },
    ],
    ball: [{ type: "pass", from: "8", to: MV.half.ballTo, at: 0, d: MV.half.passSeconds, ease: "power1.out", foot: [0.6, 0.4] }],
    ballDelay: 0.05,
  },
  // Zone 5: our 6 passes to our 10, who receives half-turned and touches forwards.
  "pitch-map/pocket": {
    players: [
      { id: "their6", kit: "away", at: X.their6 },
      { id: "their8", kit: "away", at: X.their8, delay: 0.05 },
      { id: "their-cb-left", kit: "away", at: X.theirCBLeft, delay: 0.1 },
      { id: "their-cb-right", kit: "away", at: X.theirCBRight, delay: 0.15 },
      { id: "6", kit: "home", at: MV.pocket.our6, delay: 0.05 },
      { id: "10", kit: "home", at: MV.pocket.our10, delay: 0.05, runs: [{ to: [MV.pocket.touchTo[0], MV.pocket.touchTo[1] - 0.4], at: MV.pocket.passSeconds + 0.1, d: 2.0 - MV.pocket.passSeconds - 0.1, ease: "power2.out" }] },
    ],
    ball: [
      { type: "pass", from: "6", to: plus(MV.pocket.our10, [-0.4, -0.6]), at: 0, d: MV.pocket.passSeconds, ease: "power1.out", foot: [0.5, 0.6] },
      { type: "touch", by: "10", to: [MV.pocket.touchTo[0], MV.pocket.touchTo[1] + 0.5], at: MV.pocket.passSeconds, d: 2.0 - MV.pocket.passSeconds, ease: "power2.out" },
    ],
    ballDelay: 0.05,
  },
  // Zone 6: our 8 runs through the gap (no ball); their CB and FB stay put.
  "pitch-map/gap": {
    players: [
      { id: "their-cb-left", kit: "away", at: X.theirCBLeft },
      { id: "their-fb-left", kit: "away", at: X.theirFBLeft },
      { id: "8", kit: "home", at: MV.gap.from, delay: 0.05, trail: true, runs: [{ to: MV.gap.to, at: 0, d: MV.gap.seconds, ease: "power1.inOut" }] },
    ],
  },
  // Zone 1 (a), the build-up's wrong way: our 4 dribbles inside and loses it to their pressing 9.
  "pitch-map/buildup-wrong": {
    players: [
      { id: "4", kit: "home", at: B.our4, runs: [{ to: B.dribbleTo, at: 0, d: 1.15, ease: "power1.in" }] },
      { id: "3", kit: "home", at: B.our3 },
      { id: "their9", kit: "away", at: B.their9, runs: [{ to: B.pressTo, at: 0, d: 1.15, ease: "power1.out" }, { to: B.winTo, at: 1.25, d: 0.55, ease: "power1.inOut" }] },
    ],
    ball: [
      { type: "dribble", by: "4", to: plus(B.dribbleTo, [0.4, 0.4]), at: 0, d: 1.15, ease: "power1.in", foot: [0.5, 0.45] },
      { type: "touch", by: "their9", to: plus(B.winTo, [-0.1, -0.7]), at: 1.2, d: 0.6, ease: "power1.inOut" },
    ],
  },
  // Zone 1 (b), the build-up's right way: same start, our 4 passes at once to the free 3; their 9 stops after about 2 m.
  "pitch-map/buildup-right": {
    players: [
      { id: "4", kit: "home", at: B.our4 },
      { id: "3", kit: "home", at: B.our3 },
      { id: "their9", kit: "away", at: B.their9, runs: [{ to: press, at: 0, d: 0.6, ease: "power2.out" }] },
    ],
    ball: [{ type: "pass", from: "4", to: plus(B.our3, [0.5, -0.2]), at: 0, d: 1.45, ease: "power1.out", foot: [-0.5, 0.3] }],
  },
  // Zone 1 (c), the middle: 5 -> 6 (half-turned), a touch forwards, the pass between their 6 and 8 to the free 10.
  "pitch-map/middle": {
    players: [
      { id: "5", kit: "home", at: M.our5 },
      { id: "6", kit: "home", at: M.our6, runs: [{ to: M.touchTo, at: 1.0, d: 0.5, ease: "power1.out" }] },
      { id: "10", kit: "home", at: M.our10 },
      { id: "their6", kit: "away", at: M.their6 },
      { id: "their8", kit: "away", at: M.their8 },
    ],
    ball: [
      { type: "pass", from: "5", to: plus(M.our6, [0.3, -0.5]), at: 0, d: 1.0, ease: "power1.out", foot: [-0.5, 0.4] },
      { type: "touch", by: "6", to: plus(M.touchTo, [0.1, 0.6]), at: 1.0, d: 0.5, ease: "power1.out" },
      { type: "pass", from: "6", to: plus(M.our10, [-0.3, -0.6]), at: 1.6, d: 1.3, ease: "power1.out", line: "zone" },
    ],
  },
  // Zone 1 (d), finishing: our 9 takes on their 4 and shoots low across goal; their keeper dives, too late.
  "pitch-map/finishing": {
    players: [
      { id: "9", kit: "home", at: Fi.our9, runs: [{ to: Fi.at4, at: 0.2, d: 0.8, ease: "power1.inOut" }, { to: Fi.cutTo, at: 1.0, d: 1.2, ease: "power1.inOut" }, { to: Fi.shootFrom, at: 2.2, d: 0.4, ease: "power1.out" }] },
      { id: "their4", kit: "away", at: Fi.their4, runs: [{ to: Fi.their4Out, at: 0, d: 0.6, ease: "power2.out" }, { to: Fi.their4Chase, at: 1.3, d: 1.1, ease: "power1.in" }] },
      { id: "keeper", kit: "keeper", at: Fi.keeper, runs: [{ to: plus(Fi.keeper, [-1.3, 0.4]), at: 2.65, d: 0.55, ease: "power2.out" }] },
    ],
    ball: [
      { type: "dribble", by: "9", at: 0, d: 2.6, foot: [0.15, 0.55], lead: 0.12 },
      { type: "shot", from: "9", to: Fi.shotTo, at: 2.6, d: 0.75, lift: 0.2, net: 1.3, netFor: 0.25 },
    ],
  },
  // Zone 7: cut-back from our 7 to our 9, one-touch side-foot finish low, 1 m inside the left post.
  "pitch-map/golden": {
    players: [
      { id: "7", kit: "home", at: MV.golden.our7 },
      { id: "9", kit: "home", at: MV.golden.our9From, runs: [{ to: plus(MV.golden.meet, [0.4, -0.7]), at: 0, d: MV.golden.passSeconds, ease: "power1.inOut" }] },
    ],
    ball: [
      { type: "pass", from: "7", to: MV.golden.meet, at: 0, d: MV.golden.passSeconds, ease: "power1.out", foot: [-0.5, -0.3] },
      { type: "shot", from: "9", to: MV.golden.shotTo, at: MV.golden.passSeconds, d: MV.golden.shotSeconds, lift: 0.25, net: 1.4, lineWidth: 5 },
    ],
  },
};

/** Brand blocks: their own length on screen (`open`, `live-open`: the beat's d, from min to max). */
export const BRAND_BLOCKS: Record<string, { seconds?: number; min?: number; max?: number; built: boolean }> = {
  /** the brand over moving play, the reel's first beat: the one new reels use (docs/pm/specs/live-open.md; brand.ts LIVE) */
  "live-open": { seconds: LIVE.seconds, min: LIVE.min, max: LIVE.max, built: true },
  /** the still brand card, the reel's first beat (docs/pm/specs/brand-open.md; brand.ts) */
  open: { seconds: OPEN.seconds, min: OPEN.min, max: OPEN.max, built: true },
  hook: { seconds: 2.4, built: true },
  endcard: { built: true },
  /** the end card whose payoff teases the next part (a copy key with l1, l2 and sub, no label) */
  "next-part": { built: true },
};

export { ZONE_IDS };
