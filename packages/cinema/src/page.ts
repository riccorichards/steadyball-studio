/**
 * Every zone of the Pitch Map series, moved from cinematic/pitch-map/assets/zones.js, which copies
 * playbook/pitch-map.md (Status: approved). The page is the only source: change a number there
 * first, then here. Never draw a zone by eye.
 *
 * Units are the page's metres: mx 0-68 across from the left touchline, my 0-105 along from OUR goal
 * line. Our team attacks up (towards my = 105); left and right are our team's, attacking up.
 * A rectangle is [mx0, mx1, my0, my1].
 */
export type Pt = [number, number];
export type Rect4 = [number, number, number, number];

export const PAGE = {
  pitch: { w: 68, l: 105 },

  // "Colour roles (whole series)", Ricco's override of 9 Dec 2026: every zone its own strong colour.
  // Close pairs never share a frame: middle third (lavender) / half-space (violet), finishing third
  // (yellow) / golden zone (gold). Red (#FF4D6D) is never a zone colour.
  colour: {
    buildup: "#2F6BFF", // blue
    middle: "#B8AEE8", // lavender
    finishing: "#FDE047", // yellow
    lanes: "#FFFFFF", // the 5 lanes (wings, centre)
    half: "#A855F7", // half-space, violet
    zone14: "#FF9A3C", // orange
    pocket: "#45D6FF", // cyan
    gap: "#FF7AC6", // pink
    golden: "#FFC81E", // gold
  },
  /** the colour that is never a zone colour (the loss, the wrong way) */
  red: "#FF4D6D",
  /** the right way's mark (never a zone colour either) */
  green: "#22C55E",
  labelInk: "#1B1446", // text on a label plate (the zone's colour)
  fill: 0.35, // "fill at about 35% opacity, edge line 100%"

  // Zone 1: the 3 thirds, 35 m each (build-up at the bottom: our goal).
  thirds: [
    { id: "third-buildup", rect: [0, 68, 0, 35] as Rect4, colour: "buildup" as const },
    { id: "third-middle", rect: [0, 68, 35, 70] as Rect4, colour: "middle" as const },
    { id: "third-finishing", rect: [0, 68, 70, 105] as Rect4, colour: "finishing" as const },
  ],
  thirdLines: [35, 70],

  // Zone 2: the 5 lanes, edges = box and six-yard box side lines, goal line to goal line.
  laneEdges: [13.84, 24.84, 43.16, 54.16],
  lanes: [
    { id: "lane-left-wing", rect: [0, 13.84, 0, 105] as Rect4, second: false },
    { id: "lane-left-half", rect: [13.84, 24.84, 0, 105] as Rect4, second: true },
    { id: "lane-centre", rect: [24.84, 43.16, 0, 105] as Rect4, second: false },
    { id: "lane-right-half", rect: [43.16, 54.16, 0, 105] as Rect4, second: true },
    { id: "lane-right-wing", rect: [54.16, 68, 0, 105] as Rect4, second: false },
  ],

  // Zone 3: the half-space = lanes 2 and 4, violet.
  halfSpaces: [
    { id: "half-left", rect: [13.84, 24.84, 0, 105] as Rect4 },
    { id: "half-right", rect: [43.16, 54.16, 0, 105] as Rect4 },
  ],

  // Zone 4: Zone 14, the grid cell (3 columns x 6 rows, numbered from our goal line).
  zone14: { id: "zone14", rect: [22.67, 45.33, 70, 87.5] as Rect4 },

  // Zone 7: the golden zone, their box, six-yard line to the penalty spot, six-yard box wide.
  golden: { id: "golden", rect: [24.84, 43.16, 94, 99.5] as Rect4 },

  // Zones 5 and 6 move with their players; these are the page's worked examples.
  examples: {
    their6: [27.2, 60.9] as Pt,
    their8: [40.8, 60.9] as Pt,
    theirCBLeft: [27.2, 77.7] as Pt, // their centre-back on our left
    theirCBRight: [40.8, 77.7] as Pt,
    theirFBLeft: [14.96, 77.7] as Pt, // their right-back, on our left side
  },

  // The one short movement per zone (Ricco's override, 9 Dec 2026). Page metres; "ours" attack up.
  movements: {
    // Zone 3: diagonal pass from the half-space into the box; the 9 sets off as the 8 strikes.
    half: { passer8: [19, 80] as Pt, ballTo: [40, 93] as Pt, runner9From: [37, 84] as Pt, passSeconds: 1.6 },
    // Zone 5: our 6 passes to our 10, who receives half-turned and touches forwards, ending facing goal.
    pocket: { our6: [30, 50] as Pt, our10: [34, 69.3] as Pt, touchTo: [35, 71] as Pt, facingStart: -80, facingEnd: 0, passSeconds: 1.4 },
    // Zone 6: our 8 runs through the gap (no ball), sprinting about 7 m/s; CB and FB stay put.
    gap: { from: [24, 70] as Pt, to: [20, 85] as Pt, crosses: [21.95, 77.7] as Pt, seconds: 2.2 },
    // Zone 1, the thirds reel (pitch-map-02-thirds). Their players face our goal.
    thirds: {
      // (a) build-up WRONG way: our 4 dribbles inside and loses it to their pressing 9 (red flash)
      // (b) build-up RIGHT way: same start, our 4 passes at once to the free 3; their 9 stops after ~2 m
      buildup: { our4: [24, 20] as Pt, dribbleTo: [27.5, 22.5] as Pt, our3: [6, 30] as Pt, their9: [31, 28] as Pt, pressTo: [28.3, 23.4] as Pt, winTo: [28, 22] as Pt, pressStop: 2 },
      // (c) middle: 5 -> 6 (half-turned), touch forwards, pass between their 6 and 8 to the free 10
      middle: { our5: [40, 40] as Pt, our6: [30, 50] as Pt, touchTo: [30.4, 51.4] as Pt, our10: [34, 69.3] as Pt, their6: [27.2, 60.9] as Pt, their8: [40.8, 60.9] as Pt },
      // (d) finishing: our 9 takes on their 4 and shoots low across goal; their goalkeeper dives, too late
      finishing: { our9: [36, 79] as Pt, at4: [36, 82] as Pt, cutTo: [40, 88] as Pt, shootFrom: [40, 90] as Pt, shotTo: [31.3, 105] as Pt, their4: [34, 87] as Pt, their4Out: [35, 84.5] as Pt, their4Chase: [36.5, 87] as Pt, keeper: [35.5, 102.5] as Pt },
    },
    // Zone 7: cut-back from our 7 to our 9, one-touch side-foot finish low, 1 m inside the left post.
    golden: { our7: [48, 102] as Pt, meet: [32, 95.5] as Pt, our9From: [35, 90] as Pt, shotTo: [31.3, 105] as Pt, passSeconds: 1.2, shotSeconds: 0.45 },
  },
} as const;

export type ColourRole = keyof typeof PAGE.colour;

/** Zone 5, the pocket: a rectangle from two neighbouring midfielders and the two nearest defenders. */
export function pocket(M1: Pt, M2: Pt, D1: Pt, D2: Pt): { rect: Rect4; open: boolean } {
  const x0 = Math.min(M1[0], M2[0]), x1 = Math.max(M1[0], M2[0]);
  const y0 = (M1[1] + M2[1]) / 2 + 1, y1 = (D1[1] + D2[1]) / 2 - 1;
  const open = x1 - x0 >= 4 && y1 - y0 >= 4; // under 4 x 4 m it is closed
  return { rect: [x0, x1, y0, y1], open };
}

/** Zone 6, the gap: the CB-FB segment, 1 m in from each player, widened 5 m to each side. */
export function gap(CB: Pt, FB: Pt): { poly: Pt[]; width: number } {
  const dx = FB[0] - CB[0], dy = FB[1] - CB[1], len = Math.hypot(dx, dy);
  const u = [dx / len, dy / len] as Pt, n = [-u[1], u[0]] as Pt;
  const a: Pt = [CB[0] + u[0], CB[1] + u[1]], b: Pt = [FB[0] - u[0], FB[1] - u[1]];
  const poly: Pt[] = [
    [a[0] + n[0] * 5, a[1] + n[1] * 5], [b[0] + n[0] * 5, b[1] + n[1] * 5],
    [b[0] - n[0] * 5, b[1] - n[1] * 5], [a[0] - n[0] * 5, a[1] - n[1] * 5],
  ];
  return { poly, width: len };
}

/** One zone of the library: its id, colour role, edge width and page shape (rectangle or polygon). */
export interface ZoneDef {
  id: string;
  colour: ColourRole;
  edgeWidth?: number;
  rect?: Rect4;
  poly?: Pt[];
  /** the thirds: none may be drawn under Zone 14 or the golden zone (the page's rule) */
  third?: boolean;
}

const X = PAGE.examples;
/** Every zone of the page, ready to light (in the order the scene draws them). */
export const ZONES: ZoneDef[] = [
  ...PAGE.thirds.map((z) => ({ id: z.id, colour: z.colour, edgeWidth: 6, rect: z.rect, third: true })),
  ...PAGE.lanes.map((z) => ({ id: z.id, colour: "lanes" as const, edgeWidth: 3, rect: z.rect })),
  ...PAGE.halfSpaces.map((z) => ({ id: z.id, colour: "half" as const, rect: z.rect })),
  { id: "zone14", colour: "zone14", edgeWidth: 7, rect: PAGE.zone14.rect },
  { id: "golden", colour: "golden", rect: PAGE.golden.rect },
  { id: "pocket", colour: "pocket", rect: pocket(X.their6, X.their8, X.theirCBLeft, X.theirCBRight).rect },
  { id: "gap", colour: "gap", poly: gap(X.theirCBLeft, X.theirFBLeft).poly },
];
export const ZONE_IDS = ZONES.map((z) => z.id);
export const zoneDef = (id: string) => ZONES.find((z) => z.id === id);
/** Zones no third may be drawn under (playbook/pitch-map.md). */
export const NO_THIRDS_UNDER = ["zone14", "golden"];

/** A zone's centre in page metres (rectangle centre, or polygon vertex mean). */
export function zoneCentre(id: string): Pt | undefined {
  const z = zoneDef(id);
  if (!z) return undefined;
  if (z.rect) return [(z.rect[0] + z.rect[1]) / 2, (z.rect[2] + z.rect[3]) / 2];
  const p = z.poly!;
  return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
}

/** The ink on a plate or bar in a colour: white on the dark ones (build-up blue, half-space violet). */
export function inkOn(colour: string): string {
  const c = colour.toUpperCase();
  return c === PAGE.colour.buildup || c === PAGE.colour.half ? "#FFFFFF" : PAGE.labelInk;
}

/** The reel's accent colour (docs/pm/specs/live-open.md 2): the file's `accent`, a colour role of the
 *  page or a hex; default today's cyan. Zone colours never change with it. */
export const ACCENT_DEFAULT: string = PAGE.colour.pocket;
/** The accent's hex: a role's colour, the hex itself, the default when there is none; undefined when unknown. */
export function accentColour(accent: string | undefined): string | undefined {
  if (accent == null) return ACCENT_DEFAULT;
  if (/^#[0-9a-fA-F]{6}$/.test(accent)) return accent.toUpperCase();
  return (PAGE.colour as Record<string, string>)[accent];
}
/** The accent's hex, falling back to the default (an unknown accent is the check's finding). */
export const accentOf = (accent: string | undefined): string => accentColour(accent) ?? ACCENT_DEFAULT;
/** WCAG relative luminance of a hex colour. */
export function luminance(hex: string): number {
  const n = parseInt(hex.slice(1), 16);
  const ch = (v: number) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * ch(n >> 16) + 0.7152 * ch((n >> 8) & 255) + 0.0722 * ch(n & 255);
}
const contrast = (a: string, b: string) => {
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
};
/** The text on an accent plate: the label ink on a light accent, white on a dark one (the higher contrast). */
export function inkFor(colour: string): string {
  return contrast(colour, PAGE.labelInk) >= contrast(colour, "#FFFFFF") ? PAGE.labelInk : "#FFFFFF";
}

/** Each series: its page, the HyperFrames project folder under cinematic/ it renders in, and how long a reel may be. */
export const SERIES: Record<string, { page: string; project: string; minSeconds: number; maxSeconds: number }> = {
  "pitch-map": { page: "playbook/pitch-map.md", project: "pitch-map", minSeconds: 35, maxSeconds: 45 },
  "half-space": { page: "playbook/pitch-map.md", project: "pitch-map", minSeconds: 40, maxSeconds: 50 },
  // the box-to-box midfielder (playbook/box-to-box.md): drawn on the Pitch Map's pitch and zones; 40-50 s, Ricco's rule for new reels
  "box-to-box": { page: "playbook/box-to-box.md", project: "pitch-map", minSeconds: 40, maxSeconds: 50 },
  // the channels, CB-FB gaps (playbook/channels.md, movements CH and CH-W): the Pitch Map's zones, the channel is zone `gap`; 40-45 s
  channels: { page: "playbook/channels.md", project: "pitch-map", minSeconds: 40, maxSeconds: 45 },
};
