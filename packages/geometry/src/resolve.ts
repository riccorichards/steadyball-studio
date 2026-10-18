import {
  betweenTheLines,
  channelBetween,
  compactness,
  coverShadow,
  GeometryError,
  offsideLine,
  passingLane,
  pocket,
  spaceBehind,
  visionCone,
} from "./areas";
import { STATIC_LANDMARKS } from "./landmarks";
import type { SceneSnapshot, Shape, Team } from "./types";

/**
 * Dynamic area ids. Team-scoped ones name the DEFENDING team:
 *   offsideLine.away · betweenTheLines.away · spaceBehind.away · compactness.away
 * Player-scoped ones take ids:
 *   coverShadow(a6) · coverShadow(a6, 12) · passingLane(h4, h8) · channelBetween(a4, a5)
 *   pocket(a4, a5, a6) · visionCone(h8)
 */
export const DYNAMIC_AREAS = [
  { id: "offsideLine.<team>", label: "Offside line (team = defenders)" },
  { id: "betweenTheLines.<team>", label: "Between the lines" },
  { id: "spaceBehind.<team>", label: "Space behind the line" },
  { id: "compactness.<team>", label: "Team shape (convex hull)" },
  { id: "coverShadow(<presser>[, lengthM])", label: "Cover shadow behind a presser" },
  { id: "passingLane(<from>, <to>)", label: "Passing lane between teammates" },
  { id: "channelBetween(<defA>, <defB>)", label: "Gap between two defenders" },
  { id: "pocket(<defA>, <defB>, <mid>)", label: "Pocket behind a midfielder" },
  { id: "visionCone(<player>)", label: "What a player can see" },
] as const;

const TEAM_RE = /^(offsideLine|betweenTheLines|spaceBehind|compactness)\.(home|away)$/;
const CALL_RE = /^(coverShadow|passingLane|channelBetween|pocket|visionCone)\(([^)]*)\)$/;

export function isDynamicLandmark(id: string): boolean {
  return TEAM_RE.test(id) || CALL_RE.test(id.replace(/\s+/g, ""));
}

export function isKnownLandmark(id: string): boolean {
  return STATIC_LANDMARKS.has(id) || isDynamicLandmark(id);
}

/** Resolve a landmark or dynamic-area id to a shape. Throws GeometryError. */
export function resolveLandmark(id: string, scene?: SceneSnapshot): Shape {
  const stat = STATIC_LANDMARKS.get(id);
  if (stat) return stat.shape;

  const need = (): SceneSnapshot => {
    if (!scene) throw new GeometryError("needs_scene", `"${id}" depends on player positions; pass a scene`);
    return scene;
  };

  const t = TEAM_RE.exec(id);
  if (t) {
    const s = need();
    const team = t[2] as Team;
    switch (t[1]) {
      case "offsideLine":
        return offsideLine(s, team).shape;
      case "betweenTheLines": {
        const r = betweenTheLines(s, team);
        if (!r) throw new GeometryError("not_computable", `No gap between the lines for ${team}`);
        return r;
      }
      case "spaceBehind": {
        const r = spaceBehind(s, team);
        if (!r) throw new GeometryError("not_computable", `No space behind ${team}'s line`);
        return r;
      }
      case "compactness":
        return compactness(s, team).hull;
    }
  }

  const c = CALL_RE.exec(id.replace(/\s+/g, ""));
  if (c) {
    const s = need();
    const args = c[2]!.split(",").filter(Boolean);
    const want = (n: number) => {
      if (args.length < n) throw new GeometryError("bad_args", `"${id}" needs ${n} argument(s)`);
    };
    switch (c[1]) {
      case "coverShadow": {
        want(1);
        const len = args[1] === undefined ? undefined : Number(args[1]);
        if (len !== undefined && !Number.isFinite(len)) throw new GeometryError("bad_args", `Bad length in "${id}"`);
        return coverShadow(s, args[0]!, len === undefined ? {} : { lengthM: len });
      }
      case "passingLane":
        want(2);
        return passingLane(s, args[0]!, args[1]!).shape;
      case "channelBetween":
        want(2);
        return channelBetween(s, args[0]!, args[1]!).shape;
      case "pocket":
        want(3);
        return pocket(s, args[0]!, args[1]!, args[2]!);
      case "visionCone":
        want(1);
        return visionCone(s, args[0]!);
    }
  }

  throw new GeometryError("unknown_landmark", `Unknown landmark "${id}"`);
}
