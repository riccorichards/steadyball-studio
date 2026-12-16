import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { SERIES } from "../../cinema/src/page";
import { loadCinematic, projectOf, root } from "../../../scripts/cinematic-io";

// A series renders in its `project` folder, not in a folder named after the series.
describe("series project folder", () => {
  it("half-space renders through the pitch-map project", () => {
    expect(projectOf("half-space")).toBe(join(root, "cinematic", "pitch-map"));
    const io = loadCinematic(join(root, "reels/half-space-01-sweet-spot/cinematic.json"));
    expect(io.project).toBe(projectOf("pitch-map"));
    expect(io.voiceDir).toBe(join(root, "cinematic/pitch-map/assets/voice/half-space-01-sweet-spot"));
  });
  it("every series' project folder exists", () => {
    for (const s of Object.values(SERIES)) expect(existsSync(join(root, "cinematic", s.project, "build-copy.mjs"))).toBe(true);
  });
});
