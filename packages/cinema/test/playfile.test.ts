import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseCinematic, parsePlayFile, type PlayFile } from "@pss/schema";
import { checkCinematic, checkPlay, compilePlay, evaluateRules, resolvePlayRefs, takeToPlayDef } from "@pss/cinema";
import { resolveShotList } from "../../../scripts/play-io";

// Recorded plays (docs/pm/specs/playbook-recorder.md, stage 1): the play file, take references, check-play.
const root = fileURLToPath(new URL("../../../", import.meta.url));
const read = (rel: string) => JSON.parse(readFileSync(join(root, rel), "utf8"));
const sweet = read("playbook/plays/half-space/sweet-spot.json");

/** a small two-take play: our 8 passes to our 10; wrong: their 6 stands in the lane; right: he doesn't */
const tiny = (): PlayFile => ({
  kind: "play",
  start: {
    players: [
      { id: "8", team: "home", number: 8, at: [34, 50] },
      { id: "10", team: "home", number: 10, at: [34, 66] },
      { id: "t6", team: "away", number: 6, at: [40, 58] },
    ],
  },
  takes: {
    wrong: { runs: { t6: [{ to: [34.3, 58], at: 0, d: 1.4 }] }, ball: [{ type: "pass", from: "8", to: "10", at: 0.5, d: 1.5 }] },
    right: { ball: [{ type: "pass", from: "8", to: "10", at: 0.5, d: 1.5 }] },
  },
  rules: [{ type: "lane_open", from: "8", to: "10", at: 1.5 }],
});

describe("play files", () => {
  it("the sweet-spot play file matches the schema", () => {
    const p = parsePlayFile(sweet);
    expect(p.ok ? [] : p.issues).toEqual([]);
  });

  it("half-space reel 1's W/C/H load as plain plays (each part gets its take as a def)", () => {
    const raw = read("reels/half-space-01-sweet-spot/cinematic.json");
    const parts = raw.beats.find((b: { id: string }) => b.id === "wing").play.parts;
    expect(parts.map((p: { play?: string }) => p.play)).toEqual(["half-space/sweet-spot#wing", "half-space/sweet-spot#centre", "half-space/sweet-spot#half"]);
    const { list, problems } = resolveShotList(raw);
    expect(problems).toEqual([]);
    const now = (list as typeof raw).beats.find((b: { id: string }) => b.id === "wing").play.parts;
    const file = parsePlayFile(sweet);
    if (!file.ok) throw new Error("schema");
    for (const [i, take] of ["wing", "centre", "half"].entries()) {
      expect(now[i].play).toBeUndefined();
      expect(now[i].def).toEqual(takeToPlayDef(file.value, take));
    }
    // the wing take as the reel played it before: 9 runs from [36, 73] to [38, 89] from 2.8 s for 3.2 s
    expect(now[0].def.players.find((p: { id: string }) => p.id === "9")).toEqual({ id: "9", kit: "home", at: [36, 73], runs: [{ to: [38, 89], at: 2.8, d: 3.2, ease: "linear" }] });
    expect(parseCinematic(list).ok).toBe(true);
  });

  it("a beat may name a take as a string; the check names a reference that wasn't loaded", () => {
    const list = { kind: "cinematic", id: "x", series: "half-space", page: "p", excerpt: true, beats: [{ id: "a", d: 4, play: "half-space/sweet-spot#half" }] };
    const p = parseCinematic(list);
    expect(p.ok && p.value.beats[0]!.play).toMatchObject({ play: "half-space/sweet-spot#half" });
    const f = checkCinematic(list, { copy: {}, voiceSeconds: () => undefined, profiles: {}, langs: ["en"] });
    expect(f.map((x) => x.message).join()).toMatch(/no recorded take "half-space\/sweet-spot#half"/);
    const r = resolvePlayRefs(list, () => sweet);
    expect((r.list.beats[0]!.play as unknown as { def: unknown }).def).toBeTruthy();
    expect(resolvePlayRefs(list, () => undefined).problems).toEqual(["no play file playbook/plays/half-space/sweet-spot.json"]);
    expect(resolvePlayRefs({ ...list, beats: [{ id: "a", d: 4, play: "half-space/sweet-spot#nope" }] }, () => sweet).problems[0]).toMatch(/no take "nope"/);
  });

  it("a take's focus is its part's (or single play's beat's) focus, unless the shot list sets its own", () => {
    const f = { ...sweet, takes: { ...sweet.takes, half: { ...sweet.takes.half, focus: { players: ["10"] } } } };
    const list = {
      kind: "cinematic", id: "x", series: "half-space", page: "p", excerpt: true,
      beats: [
        { id: "a", d: 4, play: { parts: [{ play: "half-space/sweet-spot#half" }, { play: "half-space/sweet-spot#half", at: 2, focus: { ball: true } }] } },
        { id: "b", d: 4, play: "half-space/sweet-spot#half" },
        { id: "c", d: 4, play: "half-space/sweet-spot#half", focus: { marks: true } },
      ],
    };
    const r = resolvePlayRefs(list, () => f).list as unknown as { beats: { focus?: unknown; play: { parts?: { focus?: unknown }[]; focus?: unknown } }[] };
    expect(r.beats[0]!.play.parts!.map((p) => p.focus)).toEqual([{ players: ["10"] }, { ball: true }]);
    expect(r.beats[1]!.focus).toEqual({ players: ["10"] });
    expect(r.beats[1]!.play.focus).toBeUndefined();
    expect(r.beats[2]!.focus).toEqual({ marks: true });
    expect(parseCinematic(r).ok).toBe(true);
  });

  it("#start stands everyone on the start spots; a take's speed divides its times", () => {
    const f = tiny();
    expect(takeToPlayDef(f, "start").players.every((p) => !p.runs)).toBe(true);
    const fast = takeToPlayDef({ ...f, takes: { ...f.takes, wrong: { ...f.takes.wrong!, speed: 2 } } }, "wrong");
    expect(fast.players.find((p) => p.id === "t6")!.runs).toEqual([{ to: [34.3, 58], at: 0, d: 0.7 }]);
    expect(fast.ball![0]).toMatchObject({ at: 0.25, d: 0.75 });
  });
});

describe("check-play", () => {
  it("the right take keeps the rules, the wrong take breaks one: no findings", () => {
    const f = tiny();
    expect(evaluateRules(f, compilePlay(takeToPlayDef(f, "wrong")))[0]!.ok).toBe(false);
    expect(evaluateRules(f, compilePlay(takeToPlayDef(f, "right")))[0]!.ok).toBe(true);
    expect(checkPlay(f)).toEqual([]);
  });

  it("fails a wrong take that keeps every rule, and a right take that breaks one", () => {
    const f = tiny();
    const swapped = { ...f, takes: { wrong: f.takes.right!, right: f.takes.wrong! } };
    const out = checkPlay(swapped).filter((x) => x.rule === "rules");
    expect(out.map((x) => x.take).sort()).toEqual(["right", "wrong"]);
    expect(out.find((x) => x.take === "right")!.message).toMatch(/t6 within 1.5 m/);
  });

  it("each rule type measures what it says", () => {
    const f = tiny();
    const cp = compilePlay(takeToPlayDef(f, "right"));
    const rules: PlayFile["rules"] = [
      { type: "count_in_zone", zone: "lane-centre", team: "home", min: 2, at: 0 },
      { type: "count_in_zone", zone: "lane-centre", team: "away", max: 0, at: 0 },
      { type: "in_shadow", player: "10", by: "t6", from: "8", at: 0 },
      { type: "gap_width", between: ["8", "10"], min: 15, max: 17, at: "end" },
      { type: "min_distance", a: "8", b: "t6", m: 9, at: 0 },
      { type: "max_distance", a: "ball", b: "10", m: 1, at: "end" },
    ];
    expect(evaluateRules({ ...f, rules }, cp).map((r) => r.ok)).toEqual([true, false, false, true, true, true]);
  });

  it("warns on runs and passes too fast for kids; fails a player on a lane edge at a key moment", () => {
    const f = tiny();
    f.takes.right = { runs: { "10": [{ to: [43.0, 80], at: 0, d: 1 }] }, ball: [{ type: "pass", from: "8", to: [34, 66], at: 0.5, d: 0.5 }] };
    const out = checkPlay(f);
    expect(out.filter((x) => x.warning).map((x) => x.rule).sort()).toEqual(["pass", "speed"]);
    const edge = out.filter((x) => x.rule === "lane-edge");
    expect(edge).toHaveLength(1);
    expect(edge[0]).toMatchObject({ take: "right", element: "player 10" });
  });

  it("checks the safe area from the suggested camera with check-cinematic's check", () => {
    const f = { ...tiny(), camera: { on: [34, 58] as [number, number], yaw: 0, elev: 60, dist: 40 } };
    const profiles = { test: { name: "Test", covers: [{ name: "everything", x: 0, y: 0, w: 1080, h: 1920 }] } };
    const out = checkPlay(f, { safe: { profiles } });
    expect(out.some((x) => x.rule === "safe" && x.element === "player 8")).toBe(true);
    expect(checkPlay(f, { safe: { profiles: { test: { name: "Test", covers: [] } } } })).toEqual([]);
  });

  it("a take's focus: only its players count for the lane edge and the safe area", () => {
    const f = tiny();
    f.takes.right = { runs: { "10": [{ to: [43.0, 80], at: 0, d: 3 }] }, ball: [{ type: "pass", from: "8", to: "10", at: 0.5, d: 1.5 }] };
    expect(checkPlay(f).filter((x) => x.rule === "lane-edge")).toHaveLength(1);
    f.takes.right.focus = { players: ["8"], ball: true };
    expect(checkPlay(f).filter((x) => x.rule === "lane-edge")).toEqual([]);
    const cam = { ...f, camera: { on: [34, 58] as [number, number], yaw: 0, elev: 60, dist: 40 } };
    const profiles = { test: { name: "Test", covers: [{ name: "everything", x: 0, y: 0, w: 1080, h: 1920 }] } };
    const safe = checkPlay(cam, { safe: { profiles } }).filter((x) => x.rule === "safe" && x.take === "right");
    expect(safe.map((x) => x.element).sort()).toEqual(["ball", "player 8"]);
  });

  it("reports a broken file as schema findings", () => {
    expect(checkPlay({ kind: "play", start: { players: [] }, takes: {} })[0]).toMatchObject({ rule: "schema" });
  });
});
