// Reel director phase 5 (docs/pm/specs/reel-director.md): the draft from the phase 4 fixture director
// file (half-space/sweet-spot) passes check-cinematic with the real fonts and the platforms' safe
// areas, in every language its copy carries, with no voices; a draft isn't held to its series' length.
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { parseDirectorFile, parsePlayFile } from "@pss/schema";
import { draftReel } from "../../cinema/src/draft";
import { checkLoaded, loadCinematic, root } from "../../../scripts/cinematic-io";

const dir = parseDirectorFile(JSON.parse(readFileSync(join(root, "packages/cinema/test/fixtures/reel-director/director.json"), "utf8")));
const play = parsePlayFile(JSON.parse(readFileSync(join(root, "playbook/plays/half-space/sweet-spot.json"), "utf8")));
if (!dir.ok || !play.ok) throw new Error("fixture");
const tmp = mkdtempSync(join(tmpdir(), "draft-reel-"));
afterAll(() => rmSync(tmp, { recursive: true, force: true }));
const write = (draft: ReturnType<typeof draftReel>, name: string) => {
  writeFileSync(join(tmp, "copy.json"), JSON.stringify(draft.copy));
  writeFileSync(join(tmp, name), JSON.stringify(draft.cinematic));
  return loadCinematic(join(tmp, name));
};

describe("check-cinematic on a draft", () => {
  it("the fixture's draft passes in ka, en, ru and tr, with no voice files", () => {
    const io = write(draftReel(dir.value, play.value, "half-space-01-sweet-spot"), "cinematic.json");
    expect(io.playProblems).toEqual([]);
    expect(io.langs).toEqual(["ka", "en", "ru", "tr"]);
    expect(checkLoaded(io)).toEqual([]);
  });

  it("a draft isn't held to its series' length; taken over by hand (no _madeBy), it is", () => {
    const draft = draftReel({ ...dir.value, vision: { ...dir.value.vision, series: "half-space" } }, play.value, "x");
    expect(checkLoaded(write(draft, "a.json")).filter((f) => f.rule === "length")).toEqual([]);
    const { _madeBy: _drop, ...byHand } = draft.cinematic;
    const found = checkLoaded(write({ ...draft, cinematic: byHand as typeof draft.cinematic }, "b.json")).filter((f) => f.rule === "length");
    expect(found.map((f) => f.message)).toEqual([expect.stringMatching(/the half-space series allows 40-50 s/)]);
  });
});
