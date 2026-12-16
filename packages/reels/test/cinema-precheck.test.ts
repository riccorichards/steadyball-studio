// Reel director phase 3: the test shot list with a recorded take's drawings (packages/cinema/test/
// fixtures/reel-director) passes check-cinematic in ka, en, ru and tr, and make-cinematic's pre-check
// gives the same result as check-cinematic (they disagreed on channels-01).
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { checkLoaded, loadCinematic, preCheck, root } from "../../../scripts/cinematic-io";

const io = loadCinematic(join(root, "packages/cinema/test/fixtures/reel-director/cinematic.json"));

describe("check-cinematic on a take's drawings", () => {
  it("loads the take from the shot list's own plays/ and passes in ka, en, ru and tr", () => {
    expect(io.playProblems).toEqual([]);
    expect(io.langs).toEqual(["ka", "en", "ru", "tr"]);
    expect(checkLoaded(io)).toEqual([]);
  });

  it("make-cinematic's pre-check finds exactly what check-cinematic finds, but the voice rule", () => {
    const raw = structuredClone(io.raw) as typeof io.raw & { beats: { shot: { dist: number } }[] };
    raw.beats[0]!.shot.dist = 20; // close in: the drawings leave the frame
    const broken = { ...io, raw };
    const all = checkLoaded(broken).filter((f) => f.rule !== "voice");
    expect(all.length).toBeGreaterThan(0);
    expect(preCheck(broken)).toEqual(all);
  });
});
