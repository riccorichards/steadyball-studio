// Every zone of the Pitch Map series, copied from playbook/pitch-map.md (Status: approved).
// That page is the only source: change a number there first, then here. Never draw a zone by eye.
//
// Units are the page's metres: mx 0-68 across from the left touchline, my 0-105 along from OUR goal
// line. Our team attacks up (towards my = 105); left and right are our team's, attacking up.
// A rectangle is [mx0, mx1, my0, my1].
window.PM_PAGE = {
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
  labelInk: "#1B1446", // text on a label plate (the zone's colour)
  fill: 0.35, // "fill at about 35% opacity, edge line 100%"

  // Zone 1: the 3 thirds, 35 m each (build-up at the bottom: our goal). One strong colour each,
  // all filled at the same strength.
  thirds: [
    { id: "third-buildup", rect: [0, 68, 0, 35], colour: "buildup" },
    { id: "third-middle", rect: [0, 68, 35, 70], colour: "middle" },
    { id: "third-finishing", rect: [0, 68, 70, 105], colour: "finishing" },
  ],
  thirdLines: [35, 70],

  // Zone 2: the 5 lanes, edges = box and six-yard box side lines, goal line to goal line.
  // "every second lane filled" = lanes 2 and 4; when the half-spaces are named they take violet.
  laneEdges: [13.84, 24.84, 43.16, 54.16],
  lanes: [
    { id: "lane-left-wing", rect: [0, 13.84, 0, 105], second: false },
    { id: "lane-left-half", rect: [13.84, 24.84, 0, 105], second: true },
    { id: "lane-centre", rect: [24.84, 43.16, 0, 105], second: false },
    { id: "lane-right-half", rect: [43.16, 54.16, 0, 105], second: true },
    { id: "lane-right-wing", rect: [54.16, 68, 0, 105], second: false },
  ],

  // Zone 3: the half-space = lanes 2 and 4, violet. Reels show it in their half.
  halfSpaces: [
    { id: "half-left", rect: [13.84, 24.84, 0, 105] },
    { id: "half-right", rect: [43.16, 54.16, 0, 105] },
  ],

  // Zone 4: Zone 14, the grid cell (3 columns x 6 rows, numbered from our goal line).
  zone14: { id: "zone14", rect: [22.67, 45.33, 70, 87.5] },

  // Zone 7: the golden zone, their box, six-yard line to the penalty spot, six-yard box wide.
  golden: { id: "golden", rect: [24.84, 43.16, 94, 99.5] },

  // Zones 5 and 6 move with their players; these are the page's worked examples.
  examples: {
    their6: [27.2, 60.9],
    their8: [40.8, 60.9],
    theirCBLeft: [27.2, 77.7], // their centre-back on our left
    theirCBRight: [40.8, 77.7],
    theirFBLeft: [14.96, 77.7], // their right-back, on our left side
  },

  // The one short movement per zone (Ricco's override, 9 Dec 2026). Page metres; "ours" attack up.
  movements: {
    // Zone 3: diagonal pass from the half-space into the box; the 9 sets off as the 8 strikes.
    half: { passer8: [19, 80], ballTo: [40, 93], runner9From: [37, 84], passSeconds: 1.6 },
    // Zone 5: our 6 passes to our 10, who receives half-turned and touches forwards, ending facing goal.
    pocket: { our6: [30, 50], our10: [34, 69.3], touchTo: [35, 71], facingStart: -80, facingEnd: 0, passSeconds: 1.4 },
    // Zone 6: our 8 runs through the gap (no ball), sprinting about 7 m/s; CB and FB stay put.
    gap: { from: [24, 70], to: [20, 85], crosses: [21.95, 77.7], seconds: 2.2 },
    // Zone 1, the thirds reel only (pitch-map-02-thirds). Their players face our goal.
    thirds: {
      // (a) build-up WRONG way: our 4 dribbles inside and loses it to their pressing 9 (red flash)
      // (b) build-up RIGHT way: same start, our 4 passes at once to the free 3; their 9 stops after ~2 m
      buildup: { our4: [24, 20], dribbleTo: [27.5, 22.5], our3: [6, 30], their9: [31, 28], pressTo: [28.3, 23.4], winTo: [28, 22], pressStop: 2 },
      // (c) middle: 5 -> 6 (half-turned), touch forwards, pass between their 6 and 8 to the free 10
      middle: { our5: [40, 40], our6: [30, 50], touchTo: [30.4, 51.4], our10: [34, 69.3], their6: [27.2, 60.9], their8: [40.8, 60.9] },
      // (d) finishing: our 9 takes on their 4 and shoots low across goal; their goalkeeper dives, too late
      finishing: { our9: [36, 79], at4: [36, 82], cutTo: [40, 88], shootFrom: [40, 90], shotTo: [31.3, 105], their4: [34, 87], their4Out: [35, 84.5], their4Chase: [36.5, 87], keeper: [35.5, 102.5] },
    },
    // Zone 7: cut-back from our 7 to our 9, one-touch side-foot finish low, 1 m inside the left post.
    golden: { our7: [48, 102], meet: [32, 95.5], our9From: [35, 90], shotTo: [31.3, 105], passSeconds: 1.2, shotSeconds: 0.45 },
  },
};

/** Zone 5, the pocket: a rectangle from two neighbouring midfielders and the two nearest defenders. */
window.PM_PAGE.pocket = function (M1, M2, D1, D2) {
  const x0 = Math.min(M1[0], M2[0]), x1 = Math.max(M1[0], M2[0]);
  const y0 = (M1[1] + M2[1]) / 2 + 1, y1 = (D1[1] + D2[1]) / 2 - 1;
  const open = x1 - x0 >= 4 && y1 - y0 >= 4; // under 4 x 4 m it is closed
  return { rect: [x0, x1, y0, y1], open };
};

/** Zone 6, the gap: the CB-FB segment, 1 m in from each player, widened 5 m to each side. */
window.PM_PAGE.gap = function (CB, FB) {
  const dx = FB[0] - CB[0], dy = FB[1] - CB[1], len = Math.hypot(dx, dy);
  const u = [dx / len, dy / len], n = [-u[1], u[0]];
  const a = [CB[0] + u[0], CB[1] + u[1]], b = [FB[0] - u[0], FB[1] - u[1]];
  const poly = [
    [a[0] + n[0] * 5, a[1] + n[1] * 5], [b[0] + n[0] * 5, b[1] + n[1] * 5],
    [b[0] - n[0] * 5, b[1] - n[1] * 5], [a[0] - n[0] * 5, a[1] - n[1] * 5],
  ];
  return { poly, width: len };
};
