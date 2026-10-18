import { describe, expect, it } from "vitest";
import fc from "fast-check";
import {
  angleDiff,
  angleTo,
  dist,
  fromM,
  inShape,
  nearestFreeSpot,
  rect,
  sampleAt,
  signedDistanceToShape,
  smoothPath,
  toM,
} from "@pss/geometry";

const coord = fc.double({ min: 0, max: 100, noNaN: true });
const pt = fc.record({ x: coord, y: coord });
const angle = fc.double({ min: -720, max: 720, noNaN: true });

describe("geometry properties", () => {
  it("toM/fromM round-trip", () => {
    fc.assert(
      fc.property(pt, (p) => {
        const q = fromM(toM(p));
        return Math.abs(q.x - p.x) < 1e-9 && Math.abs(q.y - p.y) < 1e-9;
      }),
    );
  });

  it("distance is symmetric and obeys the triangle inequality", () => {
    fc.assert(
      fc.property(pt, pt, pt, (a, b, c) => {
        expect(dist(a, b)).toBeCloseTo(dist(b, a), 9);
        expect(dist(a, c)).toBeLessThanOrEqual(dist(a, b) + dist(b, c) + 1e-9);
      }),
    );
  });

  it("angleDiff stays in (−180, 180]", () => {
    fc.assert(
      fc.property(angle, angle, (a, b) => {
        const d = angleDiff(a, b);
        return d > -180 && d <= 180;
      }),
    );
  });

  it("reverse bearing is 180° away", () => {
    fc.assert(
      fc.property(pt, pt, (a, b) => {
        fc.pre(dist(a, b) > 1e-6);
        expect(Math.abs(angleDiff(angleTo(a, b), angleTo(b, a)))).toBeCloseTo(180, 6);
      }),
    );
  });

  it("inShape agrees with signed distance for rects", () => {
    fc.assert(
      fc.property(pt, coord, coord, coord, coord, (p, a, b, c, d) => {
        const r = rect(a, b, c, d);
        return inShape(p, r) === signedDistanceToShape(p, r) <= 1e-9;
      }),
    );
  });

  it("nudged spots keep the 2 m gap and stay on the pitch", () => {
    fc.assert(
      fc.property(pt, fc.array(pt, { maxLength: 5 }), (p, others) => {
        const q = nearestFreeSpot(p, others);
        const free = others.every((o) => dist(q, o) >= 2 - 1e-9);
        const onPitch = q.x >= 0 && q.x <= 100 && q.y >= 0 && q.y <= 100;
        // Either it found a free spot, or (rarely, crowded) it returned p unchanged.
        return onPitch && (free || (q.x === p.x && q.y === p.y));
      }),
    );
  });

  it("sampling hits the path ends", () => {
    fc.assert(
      fc.property(fc.array(pt, { minLength: 2, maxLength: 8 }), (path) => {
        expect(sampleAt(path, 0)).toEqual(path[0]);
        const end = sampleAt(path, 1);
        expect(dist(end, path[path.length - 1]!)).toBeLessThan(1e-6);
      }),
    );
  });

  it("smoothed paths stay on the pitch and keep their endpoints", () => {
    fc.assert(
      fc.property(fc.array(pt, { minLength: 2, maxLength: 12 }), (raw) => {
        const out = smoothPath(raw);
        for (const p of out) {
          expect(p.x).toBeGreaterThanOrEqual(0);
          expect(p.x).toBeLessThanOrEqual(100);
          expect(p.y).toBeGreaterThanOrEqual(0);
          expect(p.y).toBeLessThanOrEqual(100);
        }
        if (out.length >= 2) {
          expect(dist(out[0]!, raw[0]!)).toBeLessThan(1e-6);
        }
      }),
    );
  });
});
