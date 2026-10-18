import { describe, expect, it } from "vitest";
import {
  angleDiff,
  angleTo,
  betweenTheLines,
  channelBetween,
  compactness,
  dist,
  fromSvg,
  GeometryError,
  inShape,
  isKnownLandmark,
  listStaticLandmarks,
  nearestFreeSpot,
  offsideLineY,
  onsideMarginM,
  overload,
  passingLane,
  pathLengthM,
  pitchControl,
  pointAtDistanceM,
  pointSegment,
  resolveLandmark,
  sampleAt,
  secondLastDefenderY,
  sees,
  segmentClearance,
  shadowCone,
  signedDistanceToShape,
  smoothPath,
  spaceBehind,
  STATIC_LANDMARKS,
  toM,
  toSvg,
  type GeoPlayer,
  type SceneSnapshot,
  type Shape,
} from "@pss/geometry";

const rectOf = (id: string) => {
  const s = STATIC_LANDMARKS.get(id)!.shape;
  if (s.kind !== "rect") throw new Error(`${id} is not a rect`);
  return s;
};
const pl = (id: string, team: "home" | "away", x: number, y: number, extra: Partial<GeoPlayer> = {}): GeoPlayer => ({
  id,
  team,
  at: { x, y },
  ...extra,
});

describe("metre conversion (x and y units differ)", () => {
  it("converts to metres", () => {
    expect(toM({ x: 50, y: 50 })).toEqual({ mx: 34, my: 52.5 });
  });
  it("measures full width and length", () => {
    expect(dist({ x: 0, y: 0 }, { x: 100, y: 0 })).toBeCloseTo(68, 9);
    expect(dist({ x: 0, y: 0 }, { x: 0, y: 100 })).toBeCloseTo(105, 9);
  });
  it("a normalized 'diagonal' is not 45°", () => {
    // 10 units each way = 6.8 m across, 10.5 m along.
    expect(dist({ x: 0, y: 0 }, { x: 10, y: 10 })).toBeCloseTo(Math.hypot(6.8, 10.5), 9);
    expect(angleTo({ x: 0, y: 0 }, { x: 10, y: 10 })).toBeCloseTo(32.93, 1);
  });
  it("draws the SVG in metres with the opponent goal at the top", () => {
    expect(toSvg({ x: 0, y: 100 })).toEqual({ sx: 0, sy: 0 });
    const s = toSvg({ x: 100, y: 0 });
    expect(s.sx).toBeCloseTo(68, 9);
    expect(s.sy).toBeCloseTo(105, 9);
    const back = fromSvg(toSvg({ x: 37, y: 61 }));
    expect(back.x).toBeCloseTo(37, 9);
    expect(back.y).toBeCloseTo(61, 9);
  });
});

describe("angles", () => {
  const o = { x: 50, y: 50 };
  it("0° is towards the opponent goal, clockwise positive", () => {
    expect(angleTo(o, { x: 50, y: 60 })).toBeCloseTo(0, 9);
    expect(angleTo(o, { x: 60, y: 50 })).toBeCloseTo(90, 9);
    expect(angleTo(o, { x: 40, y: 50 })).toBeCloseTo(-90, 9);
    expect(angleTo(o, { x: 50, y: 40 })).toBeCloseTo(180, 9);
  });
  it("signed difference wraps", () => {
    expect(angleDiff(170, -170)).toBeCloseTo(20, 9);
    expect(angleDiff(-170, 170)).toBeCloseTo(-20, 9);
    expect(angleDiff(0, 180)).toBe(180);
  });
  it("vision uses the half-angle", () => {
    const p = { at: o, facing: 0 };
    expect(sees(p, { x: 50, y: 90 })).toBe(true);
    expect(sees(p, { x: 90, y: 50 })).toBe(true); // 90° < 95°
    expect(sees(p, { x: 50, y: 10 })).toBe(false); // behind
    expect(sees(p, { x: 90, y: 50 }, 60)).toBe(false);
  });
});

describe("static landmarks use real dimensions", () => {
  it("penalty box is 40.32 × 16.5 m", () => {
    const b = rectOf("box.opp");
    expect((b.x1 - b.x0) * 0.68).toBeCloseTo(40.32, 9);
    expect((b.y1 - b.y0) * 1.05).toBeCloseTo(16.5, 9);
    expect(b.x0).toBeCloseTo(20.353, 3);
    expect(b.y0).toBeCloseTo(84.286, 3);
  });
  it("goal is 7.32 m wide and the spot is 11 m out", () => {
    const g = STATIC_LANDMARKS.get("goal.opp")!.shape as Extract<Shape, { kind: "segment" }>;
    expect(dist(g.a, g.b)).toBeCloseTo(7.32, 9);
    const spot = STATIC_LANDMARKS.get("penaltySpot.opp")!.shape as Extract<Shape, { kind: "point" }>;
    expect(dist(spot.p, { x: 50, y: 100 })).toBeCloseTo(11, 9);
  });
  it("own twins are mirrored", () => {
    const own = rectOf("box.own");
    expect(own.y0).toBe(0);
    expect(own.y1).toBeCloseTo(100 - 84.286, 3);
  });
  it("zones.14 is the centre of the fifth row", () => {
    const z = rectOf("zones.14");
    expect(z.x0).toBeCloseTo(33.333, 3);
    expect(z.x1).toBeCloseTo(66.667, 3);
    expect(z.y0).toBeCloseTo(66.667, 3);
    expect(z.y1).toBeCloseTo(83.333, 3);
  });
  it("right half-space matches the brief", () => {
    const h = rectOf("channels.rightHalfSpace");
    expect([h.x0, h.x1]).toEqual([64, 80]);
  });
  it("every id is unique and known", () => {
    const ids = listStaticLandmarks().map((d) => d.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(isKnownLandmark(id)).toBe(true);
  });
});

describe("shapes", () => {
  it("signed distance is negative inside, in metres", () => {
    const box = rectOf("box.opp");
    const centre = { x: 50, y: (box.y0 + box.y1) / 2 };
    expect(signedDistanceToShape(centre, box)).toBeCloseTo(-8.25, 6);
    // 2 m outside the box edge, straight out.
    expect(signedDistanceToShape({ x: 50, y: box.y0 - 2 / 1.05 }, box)).toBeCloseTo(2, 6);
  });
  it("circle radius is in metres", () => {
    const c = STATIC_LANDMARKS.get("centreCircle")!.shape;
    expect(inShape({ x: 50 + 9 / 0.68, y: 50 }, c)).toBe(true);
    expect(inShape({ x: 50 + 9.3 / 0.68, y: 50 }, c)).toBe(false);
    expect(inShape({ x: 50, y: 50 + 9 / 1.05 }, c)).toBe(true);
  });
});

describe("passing lanes and clearance (fixture values)", () => {
  it("third-man: away #6 sits on the A→C line", () => {
    const r = segmentClearance({ x: 44, y: 35 }, { x: 49, y: 58 }, [{ x: 47.3, y: 50, id: "a6" }]);
    expect(r.min).toBeLessThan(0.1);
    expect(r.blocker).toBe("a6");
  });
  it("third-man: A→B and B→C are open", () => {
    expect(segmentClearance({ x: 44, y: 35 }, { x: 60, y: 50 }, [{ x: 47.3, y: 50 }]).min).toBeCloseTo(7.11, 1);
    expect(segmentClearance({ x: 60, y: 50 }, { x: 49, y: 58 }, [{ x: 47.3, y: 50 }]).min).toBeGreaterThan(6);
  });
  it("cut-back: #7 → #9 clears every defender by ≥ 2.5 m (D4, D6)", () => {
    const scene: SceneSnapshot = {
      ball: { x: 85, y: 97 },
      players: [
        pl("h7", "home", 85, 97),
        pl("h9", "home", 50, 88.5),
        pl("a1", "away", 54, 98.5, { isGK: true }),
        pl("a5", "away", 47.5, 97),
        pl("a4", "away", 58, 96),
        pl("a3", "away", 42, 95.5),
        pl("a2", "away", 83, 99.5),
      ],
    };
    const lane = passingLane(scene, "h7", "h9");
    expect(lane.clearanceM).toBeGreaterThan(2.5);
    expect(lane.blockers).toEqual([]);
    for (const d of ["a1", "a2", "a3", "a4", "a5"]) {
      expect(dist({ x: 50, y: 88.5 }, scene.players.find((p) => p.id === d)!.at)).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("cover shadow (D2)", () => {
  const ball = { x: 42, y: 20 };
  const a6 = { x: 50, y: 48 };
  const cone = shadowCone(a6, ball);
  it("half-turn: #8's start is hidden, the solution is not", () => {
    expect(inShape({ x: 52, y: 56 }, cone)).toBe(true);
    expect(inShape({ x: 72, y: 47 }, cone)).toBe(false);
  });
  it("is 2 m wide at the presser and widens by 20° each side over 15 m", () => {
    expect(cone.pts).toHaveLength(4);
    expect(dist(cone.pts[0]!, cone.pts[3]!)).toBeCloseTo(2, 6);
    expect(dist(cone.pts[1]!, cone.pts[2]!)).toBeCloseTo(2 + 2 * 15 * Math.tan((20 * Math.PI) / 180), 6);
  });
  it("is empty when ball and presser coincide", () => {
    expect(shadowCone(a6, a6).pts).toEqual([]);
  });
});

describe("offside (D5)", () => {
  const backLine = [pl("a2", "away", 25, 68), pl("a4", "away", 42, 68), pl("a5", "away", 58, 68), pl("a3", "away", 75, 68)];
  it("curved-run line is the back line at y 68", () => {
    expect(offsideLineY(backLine, { x: 50, y: 45 }, "away")).toBe(68);
    const withGK = [...backLine, pl("a1", "away", 50, 99, { isGK: true })];
    expect(secondLastDefenderY(withGK, "away")).toBe(68);
  });
  it("never inside the attackers' own half", () => {
    const deep = [pl("a1", "away", 50, 45), pl("a2", "away", 50, 40)];
    expect(offsideLineY(deep, { x: 50, y: 30 }, "away")).toBe(50);
  });
  it("ball nearer the goal line sets the line", () => {
    expect(offsideLineY(backLine, { x: 50, y: 80 }, "away")).toBe(80);
  });
  it("mirrors when home defends", () => {
    const home = [pl("h1", "home", 50, 1, { isGK: true }), pl("h4", "home", 40, 20), pl("h5", "home", 60, 30)];
    expect(offsideLineY(home, { x: 50, y: 25 }, "home")).toBe(20);
  });
  it("a missing defender stands on the goal line", () => {
    expect(secondLastDefenderY([pl("a1", "away", 50, 80)], "away")).toBe(80);
    expect(secondLastDefenderY([], "away")).toBe(100);
  });
  it("level (≤ 0.5 m beyond) is onside", () => {
    expect(onsideMarginM({ x: 30, y: 68.4 }, 68, "away")).toBeGreaterThanOrEqual(0);
    expect(onsideMarginM({ x: 30, y: 69 }, 68, "away")).toBeLessThan(0);
  });
  it("curved-run: straight sprint is offside at 12 m, the bent run is onside", () => {
    const straight = [{ x: 22, y: 62 }, { x: 32, y: 79 }];
    const bent = [{ x: 22, y: 62 }, { x: 28, y: 67 }, { x: 36, y: 67 }, { x: 34, y: 79 }];
    expect(onsideMarginM(pointAtDistanceM(straight, 12), 68, "away")).toBeLessThan(-4);
    expect(onsideMarginM(pointAtDistanceM(bent, 12), 68, "away")).toBeGreaterThan(1);
  });
});

describe("paths", () => {
  it("length and sampling are in metres", () => {
    const path = [{ x: 0, y: 0 }, { x: 0, y: 100 }];
    expect(pathLengthM(path)).toBeCloseTo(105, 9);
    expect(sampleAt(path, 0.5)).toEqual({ x: 0, y: 50 });
  });
  it("smoothing removes finger wobble and keeps the ends", () => {
    const raw = Array.from({ length: 41 }, (_, i) => ({ x: 20 + (i % 2 ? 0.3 : -0.3) / 0.68, y: 20 + i * 0.5 }));
    const out = smoothPath(raw);
    expect(out[0]).toEqual(raw[0]);
    expect(out[out.length - 1]).toEqual(raw[raw.length - 1]);
    const a = raw[0]!;
    const b = raw[raw.length - 1]!;
    for (const p of out) expect(pointSegment(p, a, b).d).toBeLessThan(0.7);
  });
  it("keeps real bends", () => {
    const raw = [{ x: 20, y: 60 }, { x: 30, y: 60 }, { x: 30, y: 75 }];
    const out = smoothPath(raw);
    expect(out.some((p) => dist(p, { x: 30, y: 60 }) < 0.5)).toBe(true);
  });
  it("can resample to an exact count", () => {
    expect(smoothPath([{ x: 10, y: 10 }, { x: 20, y: 30 }, { x: 40, y: 35 }], { samples: 16 })).toHaveLength(16);
  });
});

describe("overlap nudge", () => {
  it("leaves free spots alone", () => {
    expect(nearestFreeSpot({ x: 50, y: 50 }, [{ x: 50, y: 60 }])).toEqual({ x: 50, y: 50 });
  });
  it("moves at least 2 m away, away from the player it overlaps", () => {
    const other = { x: 50, y: 50.5 };
    const q = nearestFreeSpot({ x: 50, y: 50 }, [other]);
    expect(dist(q, other)).toBeGreaterThanOrEqual(2 - 1e-9);
    expect(q.y).toBeLessThan(50);
    expect(dist(q, { x: 50, y: 50 })).toBeLessThan(2);
  });
  it("stays on the pitch", () => {
    const q = nearestFreeSpot({ x: 0, y: 0 }, [{ x: 0.5, y: 0.5 }]);
    expect(q.x).toBeGreaterThanOrEqual(0);
    expect(q.y).toBeGreaterThanOrEqual(0);
  });
});

describe("dynamic areas", () => {
  const scene: SceneSnapshot = {
    ball: { x: 50, y: 45 },
    players: [
      pl("h10", "home", 50, 45),
      pl("h11", "home", 22, 62, { facing: 0 }),
      pl("a2", "away", 25, 70),
      pl("a4", "away", 42, 70),
      pl("a5", "away", 58, 70),
      pl("a3", "away", 75, 70),
      pl("a6", "away", 45, 55),
      pl("a8", "away", 60, 56),
      pl("a1", "away", 50, 98, { isGK: true }),
    ],
  };
  it("between the lines spans the gap between back line and midfield", () => {
    const r = betweenTheLines(scene, "away")!;
    expect(r.kind).toBe("rect");
    if (r.kind !== "rect") return;
    expect(r.y0).toBe(56);
    expect(r.y1).toBe(70);
    expect([r.x0, r.x1]).toEqual([25, 75]);
  });
  it("channel width subtracts both bodies", () => {
    const c = channelBetween(scene, "a4", "a5");
    expect(c.widthM).toBeCloseTo(16 * 0.68 - 2, 9);
    expect(inShape({ x: 50, y: 70 }, c.shape)).toBe(true);
  });
  it("space behind runs from the line to the keeper", () => {
    const s = spaceBehind(scene, "away")!;
    expect(s.kind === "rect" && [s.y0, s.y1]).toEqual([70, 98]);
  });
  it("compactness and overload", () => {
    const c = compactness(scene, "away");
    expect(c.widthM).toBeCloseTo(50 * 0.68, 9);
    const o = overload(scene, resolveLandmark("thirds.middle"), "home");
    expect(o).toEqual({ attackers: 2, defenders: 2, diff: 0 });
  });
  it("pitch control picks the nearer team", () => {
    expect(pitchControl(scene, { x: 22, y: 64 }).team).toBe("home");
    expect(pitchControl(scene, { x: 50, y: 96 }).team).toBe("away");
  });
  it("resolves dynamic ids by name", () => {
    expect(resolveLandmark("offsideLine.away", scene)).toEqual({ kind: "segment", a: { x: 0, y: 70 }, b: { x: 100, y: 70 } });
    expect(resolveLandmark("coverShadow(a6)", scene).kind).toBe("polygon");
    expect(resolveLandmark("coverShadow(a6, 10)", scene).kind).toBe("polygon");
    expect(resolveLandmark("passingLane(h10,h11)", scene).kind).toBe("polygon");
    expect(resolveLandmark("pocket(a4,a5,a6)", scene).kind).toBe("polygon");
    expect(resolveLandmark("visionCone(h11)", scene).kind).toBe("polygon");
    expect(isKnownLandmark("channelBetween(a4, a5)")).toBe(true);
  });
  it("fails with a clear code", () => {
    const code = (fn: () => unknown) => {
      try {
        fn();
      } catch (e) {
        return e instanceof GeometryError ? e.code : "other";
      }
      return "none";
    };
    expect(code(() => resolveLandmark("nowhere"))).toBe("unknown_landmark");
    expect(code(() => resolveLandmark("offsideLine.away"))).toBe("needs_scene");
    expect(code(() => resolveLandmark("coverShadow(zz)", scene))).toBe("unknown_player");
    expect(code(() => resolveLandmark("pocket(a4)", scene))).toBe("bad_args");
  });
});
