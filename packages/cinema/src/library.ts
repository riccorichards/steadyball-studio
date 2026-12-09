/**
 * The library's named things a shot list may use: spots, edges, plays, brand blocks. Each comes
 * from the approved page (page.ts = playbook/pitch-map.md), never invented per reel.
 */
import type { PlayDef } from "@pss/schema";
import { PAGE, ZONE_IDS, zoneCentre, zoneDef, type Pt } from "./page";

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
  // Zone 7: cut-back from our 7 to our 9, one-touch side-foot finish low, 1 m inside the left post.
  "pitch-map/golden": {
    players: [
      { id: "7", kit: "home", at: MV.golden.our7 },
      { id: "9", kit: "home", at: MV.golden.our9From, runs: [{ to: plus(MV.golden.meet, [0.4, -0.7]), at: 0, d: MV.golden.passSeconds, ease: "power1.inOut" }] },
    ],
    ball: [
      { type: "pass", from: "7", to: MV.golden.meet, at: 0, d: MV.golden.passSeconds, ease: "power1.out", foot: [-0.5, -0.3] },
      { type: "shot", from: "9", to: MV.golden.shotTo, at: MV.golden.passSeconds, d: MV.golden.shotSeconds, lift: 0.25, net: 1.4 },
    ],
  },
};

/** Brand blocks: their own length on screen. `next-part` is in the spec's table but not built yet (stage 2). */
export const BRAND_BLOCKS: Record<string, { seconds?: number; built: boolean }> = {
  hook: { seconds: 2.4, built: true },
  endcard: { built: true },
  "next-part": { built: false },
};

export { ZONE_IDS };
