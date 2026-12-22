// Reel director phase 5 (docs/pm/specs/reel-director.md): draft-reel turns a director file into a
// first shot list and a placeholder copy.json. The full check with the real fonts and the render's
// safe areas is in packages/reels/test/draft-reel-check.test.ts.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseCinematic, parseDirectorFile, parsePlayFile, type Cinematic, type DirectorFile, type PlayFile } from "@pss/schema";
import { DRAFT, DRAFT_MADE_BY, carriedPlayers, compile, draftReel, draftTargets, resolvePlayRefs, twoLines } from "@pss/cinema";
import { resolveShotList } from "../../../scripts/play-io";

const SWEET_JSON = JSON.parse(readFileSync(new URL("../../../playbook/plays/half-space/sweet-spot.json", import.meta.url), "utf8")) as unknown;
const SWEET = (() => {
  const p = parsePlayFile(SWEET_JSON);
  if (!p.ok) throw new Error("schema");
  return p.value;
})() as PlayFile;
const fixture = () => {
  const p = parseDirectorFile(JSON.parse(readFileSync(new URL("./fixtures/reel-director/director.json", import.meta.url), "utf8")));
  if (!p.ok) throw new Error("schema");
  return p.value;
};
const parsed = (raw: unknown): Cinematic => {
  const r = parseCinematic(resolvePlays(raw));
  if (!r.ok) throw new Error(JSON.stringify(r.issues));
  return r.value;
};
// the take references inlined from the real play file (as cinematic-io loads them)
const resolvePlays = (raw: unknown) => {
  const { list, problems } = resolveShotList(raw);
  expect(problems).toEqual([]);
  return list;
};

describe("draft-reel: the default format", () => {
  const d = draftReel(fixture(), SWEET, "half-space-01-sweet-spot");
  const c = d.cinematic;
  const beat = (id: string) => c.beats.find((b) => b.id === id)!;

  it("is a valid shot list marked as a draft, with its own id and the default series", () => {
    expect(parseCinematic(c).ok).toBe(true);
    expect(c).toMatchObject({ _madeBy: DRAFT_MADE_BY, id: "half-space-01-sweet-spot-draft", series: "pitch-map", page: "playbook/pitch-map.md", copy: "copy.json" });
    expect(c.accent).toBeUndefined();
  });

  it("live open, one beat per take and per note in the vision's order, then rule, ask, end", () => {
    expect(c.beats.map((b) => b.id)).toEqual(["open", "wing", "half", "half-n2", "half-n3", "rule", "ask", "end"]);
    expect(beat("open")).toMatchObject({ brand: "live-open", d: DRAFT.open });
    expect(beat("end")).toMatchObject({ brand: "endcard", title: "end" });
    // the first take is already playing under the live open; the play stays on until the takes end
    const play = beat("open").play as { parts: { play: string; at: number; rewind?: { to?: number } }[]; hide: number };
    expect(play.parts.map((p) => p.play)).toEqual(["half-space/sweet-spot#wing", "half-space/sweet-spot#half"]);
    expect(play.parts[0]!.at).toBeLessThan(DRAFT.open);
    const takesEnd = c.beats.slice(0, 5).reduce((s, b) => s + b.d, 0);
    expect(play.hide).toBeCloseTo(takesEnd - 0.15, 2);
    // every note beat is long enough to read
    for (const b of c.beats.slice(1, 5)) expect(b.d).toBeGreaterThanOrEqual(DRAFT.minBeat - 1e-6);
  });

  it("a wrong take ends with the rewind into the next; the next part starts after it", () => {
    const [wing, half] = (beat("open").play as { parts: { at: number; rewind?: { at: number; for: number; to?: number } }[] }).parts;
    expect(wing!.rewind).toMatchObject({ for: DRAFT.rewind });
    expect(wing!.rewind!.to).toBeUndefined();
    expect(half!.at).toBeCloseTo(wing!.rewind!.at + DRAFT.rewind + DRAFT.gap, 2);
  });

  it("the camera and the time effects come from the tags", () => {
    // n1 (wing, wide view) is too close to the take's start for a beat of its own: it opens the take's beat
    expect(beat("wing").shot).toMatchObject({ type: "establish" });
    expect(beat("wing").caption).toMatchObject({ key: "notes.n1" });
    // n2: slow-mo and close-up on #10 = a push-in on his spot at 2.1 s, a slow motion from just before it
    const cp = compile(parsed(c));
    const ten = cp.players.find((p) => p.id === "10")!;
    const n2 = cp.beats.find((b) => b.id === "half-n2")!;
    expect(beat("half-n2").shot).toMatchObject({ type: "push-in", elev: DRAFT.closeup.elev, dist: DRAFT.closeup.dist });
    const spot = (beat("half-n2").shot as { on: [number, number] }).on;
    expect(Math.hypot(spot[0] - ten.pos(n2.start)[0], spot[1] - ten.pos(n2.start)[1])).toBeLessThan(0.3);
    expect(ten.action!(n2.start)).toBeCloseTo(2.1, 1);
    expect(cp.slowmo.some(([a, b]) => a < n2.start && b > n2.start)).toBe(true);
    // n3: rewind to here and follow #8 = a follow shot (on a beat whose play started earlier), and the replay
    expect(beat("half-n3").shot).toEqual({ type: "follow", player: "8" });
    const half = (beat("open").play as { parts: { rewind?: { to?: number } }[] }).parts[1]!;
    expect(half.rewind?.to).toBe(3);
    // no tag: a take starts on the play's camera
    expect(beat("half").shot).toEqual({ type: "hold", poses: [{ at: 0, ...SWEET.camera, hold: true }] });
  });

  it("the copy: en from the vision and the notes; ka, ru, tr copy it, marked _draft; no voices", () => {
    const en = d.copy.en as Record<string, any>;
    expect(en.open).toEqual({ l1: "The", l2: "sweet spot", sub: "Where would you run to get the ball?" });
    expect(en.notes.n2.screen).toBe("10 stops between their 5 and their 4: nobody knows who takes him.");
    expect(`${en.rule.l1} ${en.rule.l2}`).toBe(fixture().vision.learn);
    expect(`${en.ask.l1} ${en.ask.l2}`).toBe(fixture().vision.hook);
    for (const l of ["ka", "ru", "tr"]) expect(d.copy[l]).toEqual({ _draft: true, ...en });
    expect(d.copy._madeBy).toBe(DRAFT_MADE_BY);
    expect(c.beats.some((b) => "voice" in b)).toBe(false);
  });

  it("a vision's series and accent go in", () => {
    const dir: DirectorFile = { ...fixture(), vision: { ...fixture().vision, series: "half-space", accent: "gap" } };
    expect(parseDirectorFile(dir).ok).toBe(true);
    expect(draftReel(dir, SWEET, "x").cinematic).toMatchObject({ series: "half-space", page: "playbook/pitch-map.md", accent: "gap" });
  });

  it("a take's drawings come with it (the loader inlines them)", () => {
    const withDrawing = structuredClone(SWEET_JSON) as { takes: Record<string, { drawings?: unknown[] }> };
    withDrawing.takes.half!.drawings = [{ id: "label1", type: "label", at: [40, 80], text: "sweet spot", in: 1, out: 3 }];
    const p = parsePlayFile(withDrawing);
    if (!p.ok) throw new Error(JSON.stringify(p.issues));
    const dr = draftReel(fixture(), p.value, "x");
    expect((dr.copy.en as { labels: Record<string, string> }).labels).toEqual({ "sweet-spot": "sweet spot" });
    const { list, problems } = resolvePlayRefs(dr.cinematic, (n) => (n === "half-space/sweet-spot" ? withDrawing : undefined));
    expect(problems).toEqual([]);
    const parts = ((list as Cinematic).beats[0]!.play as { parts: { draw?: { id: string; text?: string }[] }[] }).parts;
    expect(parts[1]!.draw).toEqual([expect.objectContaining({ id: "label1", text: "labels.sweet-spot" })]);
  });

  it("twoLines cuts by words", () => {
    expect(twoLines("The sweet spot")).toEqual({ l1: "The", l2: "sweet spot" });
    expect(twoLines("Space")).toEqual({ l1: "", l2: "Space" });
  });
});

describe("draft-reel never overwrites a hand-made file", () => {
  it("no file, or its own draft: cinematic.json and copy.json; a hand-made one: .draft.json next to it", () => {
    expect(draftTargets({})).toEqual({ cinematic: "cinematic.json", copy: "copy.json" });
    expect(draftTargets({ cinematic: { _madeBy: "draft-reel" }, copy: { _madeBy: "draft-reel" } })).toEqual({ cinematic: "cinematic.json", copy: "copy.json" });
    expect(draftTargets({ cinematic: { kind: "cinematic" }, copy: { en: {} } })).toEqual({ cinematic: "cinematic.draft.json", copy: "copy.draft.json" });
    expect(draftTargets({ cinematic: { _madeBy: "draft-reel" }, copy: { en: {} } })).toEqual({ cinematic: "cinematic.json", copy: "copy.draft.json" });
  });
  it("the shot list then names the copy it was written with", () => {
    expect(draftReel(fixture(), SWEET, "x", "copy.draft.json").cinematic.copy).toBe("copy.draft.json");
  });
});

describe("a follow shot on a beat with no play of its own follows the play still on the pitch", () => {
  const c = parsed(draftReel(fixture(), SWEET, "x").cinematic);
  const i = c.beats.findIndex((b) => b.id === "half-n3");
  it("the check knows the earlier beat's players; none once that play has left", () => {
    expect(carriedPlayers(c, i)?.has("8")).toBe(true);
    expect(carriedPlayers(c, c.beats.findIndex((b) => b.id === "ask"))).toBeUndefined();
  });
  it("the camera stays on him", () => {
    const prog = compile(c);
    const b = prog.beats.find((x) => x.id === "half-n3")!;
    const eight = prog.players.find((p) => p.id === "8")!;
    for (const t of [b.start + 1, b.start + 3]) {
      const cam = prog.camera(t), at = eight.pos(t);
      expect(Math.hypot(cam[0] - at[0], cam[1] - at[1])).toBeLessThan(3);
    }
  });
});
