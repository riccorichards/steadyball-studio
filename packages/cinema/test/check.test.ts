import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { parseCinematic } from "@pss/schema";
import { SERIES, checkCinematic, compile, isRed, type CineFinding, type CineRule } from "@pss/cinema";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const read = (rel: string) => readFileSync(`${root}${rel}`, "utf8");
const trailer = JSON.parse(read("reels/pitch-map-01-trailer/cinematic.json"));
const copy = JSON.parse(read("reels/pitch-map-01-trailer/copy.json"));
const platforms = JSON.parse(read("docs/pm/data/platforms.json"));
const profiles = Object.fromEntries(platforms.groups.social.map((id: string) => [id, platforms.profiles[id]]));
const clone = <T>(v: T): T => structuredClone(v);

/** Voice lengths as measured from assets/voice/pitch-map-01-trailer (ffprobe), so the test needs no files. */
const VOICE: Record<string, number> = {
  "hook.en": 3.301, "hook.ka": 3.592, "hook.ru": 4.191,
  "thirds.en": 3.621, "thirds.ka": 3.722, "thirds.ru": 4.041,
  "halfspace.en": 3.921, "halfspace.ka": 3.882, "halfspace.ru": 4.04,
  "zone14.en": 3.341, "zone14.ka": 3.072, "zone14.ru": 3.461,
  "outro.en": 2.911, "outro.ka": 3.502, "outro.ru": 3.261,
};
const voiceSeconds = (line: string, lang: string) => VOICE[`${line}.${lang}`];
const check = (list: unknown, o: Partial<Parameters<typeof checkCinematic>[1]> = {}) =>
  checkCinematic(list, { copy, voiceSeconds, profiles, stepMs: 100, ...o });
const rules = (fs: CineFinding[]) => [...new Set(fs.map((f) => f.rule))].sort();

/** A small valid reel: the hook and the stop, long enough for the series. */
function small() {
  const l = clone(trailer);
  l.excerpt = false;
  l.beats = [l.beats[0], l.beats[3], l.beats[4]];
  l.beats[1].d = 26.15; // 3.45 + 26.15 + 5.4 = 35 s
  l.beats[1].title.until = 26.15;
  l.beats[1].voice.at = 1.0; // after the hook's line (ru 4.19 s from 0.15 s)
  return l;
}

describe("the shot-list schema", () => {
  it("accepts the trailer's shot list and fills its defaults", () => {
    const r = parseCinematic(trailer);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.value.beats[1]!.zones![0]!.at).toBe(0.35);
  });
  it.each([
    ["a wrong kind", (l: any) => (l.kind = "lesson"), "kind"],
    ["an unknown field", (l: any) => (l.beats[0].colour = "red"), "beats[0]"],
    ["a beat with no length", (l: any) => (l.beats[0].d = 0), "beats[0].d"],
    ["an unknown zone action", (l: any) => (l.beats[1].zones[0].do = "flash"), "beats[1].zones[0].do"],
    ["a play with both an id and a def", (l: any) => (l.beats[2].play.def = { players: [{ id: "8", kit: "home", at: [0, 0] }] }), "beats[2].play"],
    ["a ball event of no known type", (l: any) => (l.beats[2].play = { def: { players: [{ id: "8", kit: "home", at: [0, 0] }], ball: [{ type: "volley", from: "8", to: [1, 1], at: 0, d: 1 }] } }), "beats[2].play.def.ball[0]"],
    ["words in the shot list instead of a copy key", (l: any) => (l.beats[1].caption = "New third, new job"), "beats[1].caption"],
    ["a play's clock faster than 4x", (l: any) => (l.beats[2].play.slowmo.speed = 5), "beats[2].play.slowmo"],
  ])("rejects %s", (_name, edit, path) => {
    const l = clone(trailer);
    edit(l);
    const r = parseCinematic(l);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues.some((i) => i.path.startsWith(path))).toBe(true);
  });
});

describe("pnpm check-cinematic", () => {
  it("passes a valid reel", () => {
    expect(check(small())).toEqual([]);
  });

  it("schema: the file doesn't match the schema", () => {
    const l = small();
    delete l.series;
    const fs = check(l);
    expect(rules(fs)).toEqual(["schema"]);
    expect(fs[0]!.element).toBe("series");
  });

  describe("library: a name that doesn't exist", () => {
    it.each<[string, (l: any) => void, RegExp]>([
      ["a zone", (l) => (l.beats[1].zones[0].id = "zone15"), /no zone "zone15"/],
      ["a play", (l) => (l.beats[1].play = { id: "pitch-map/rondo" }), /no play "pitch-map\/rondo"/],
      ["a shot's target", (l) => (l.beats[0].shot = { type: "push-in", on: "their-corner" }), /no zone or spot "their-corner"/],
      ["an edge", (l) => (l.beats[1].marks = [{ mark: "line", edge: "third-line-3" }]), /no edge "third-line-3"/],
      ["a copy key", (l) => (l.beats[1].caption = "zone15"), /copy key "zone15"/],
      ["a next part's tease with nothing to tease", (l) => ((l.beats[2].brand = "next-part"), delete l.beats[2].title), /needs a title key/],
      ["a voice file", (l) => (l.beats[1].voice.line = "golden"), /no voice file/],
    ])("%s", (_n, edit, msg) => {
      const l = small();
      edit(l);
      const fs = check(l);
      expect(rules(fs)).toEqual(["library"]);
      expect(fs.some((f) => msg.test(f.message))).toBe(true);
      expect(fs[0]!.where).toMatch(/^beat \d \(/);
    });
    it("a copy key missing in one language only names that language", () => {
      const c = clone(copy);
      delete c.ru.zone14.l2;
      const fs = check(small(), { copy: c });
      expect(fs).toHaveLength(1);
      expect(fs[0]).toMatchObject({ rule: "library", where: "beat 2 (stop)", element: "title", langs: ["ru"] });
    });
  });

  it("voice: a line runs past the next one", () => {
    const l = small();
    l.beats[0].d = 2.5; // the hook voice (ru 4.19 s from 0.15 s) now runs into the stop's line
    l.beats[1].d = 27.1;
    l.beats[1].voice.at = 0.7;
    const fs = check(l);
    expect(rules(fs)).toEqual(["voice"]);
    expect(fs[0]).toMatchObject({ where: "beat 1 (hook)", element: 'voice "hook"' });
    expect(fs[0]!.langs).toEqual(["en", "ka", "ru"]);
  });

  it("safe: a plate under the platforms' buttons names the beat, the time and the element", () => {
    const l = small();
    l.beats[1].zones.push({ id: "zone14", do: "label", text: "ground.zones.zone14", spot: [34, 58], at: 1.5, until: 4 });
    const fs = check(l);
    expect(rules(fs)).toEqual(["safe"]);
    expect(fs[0]!.where).toBe("beat 2 (stop)");
    expect(fs[0]!.element).toBe('plate "?"');
    expect(fs[0]!.from).toBeGreaterThanOrEqual(3.45 + 1.5);
    expect(fs[0]!.message).toMatch(/bottom/);
  });

  describe("page: the page's rules", () => {
    it("red is never a zone colour", () => {
      const l = small();
      l.beats[1].zones.push({ id: "zone14", do: "label", text: "ground.zones.zone14", colour: "#FF4D6D", at: 1 });
      const fs = check(l);
      expect(rules(fs)).toContain("page");
      expect(fs.find((f) => f.rule === "page")!.message).toMatch(/red/);
    });
    it("no third under Zone 14", () => {
      const l = small();
      l.beats[1].zones.push({ id: "third-finishing", do: "light", at: 2 });
      const fs = check(l);
      expect(rules(fs)).toEqual(["page"]);
      expect(fs[0]).toMatchObject({ where: "beat 2 (stop)", element: "third-finishing under zone14" });
    });
    it("knows red when it sees it", () => {
      expect(isRed("#FF4D6D")).toBe(true);
      expect(isRed("#E11D48")).toBe(true);
      expect(isRed("#FF9A3C")).toBe(false); // Zone 14 orange
      expect(isRed("#FF7AC6")).toBe(false); // the gap's pink
    });
  });

  it("length: longer than the series allows (Pitch Map 35-45 s)", () => {
    const l = small();
    l.beats[1].d = 40;
    const fs = check(l);
    expect(rules(fs)).toEqual(["length"]);
    expect(fs[0]!.message).toMatch(/35-45 s/);
  });

  it("the box-to-box series: its own page, the pitch-map project, 40-50 s, the same page rules", () => {
    expect(SERIES["box-to-box"]).toEqual({ page: "playbook/box-to-box.md", project: "pitch-map", minSeconds: 40, maxSeconds: 50 });
    const l = { ...small(), series: "box-to-box", page: "playbook/box-to-box.md" };
    const short = check(l); // 35 s: fine for Pitch Map, short for Box-to-Box
    expect(rules(short)).toEqual(["length"]);
    expect(short[0]!.message).toMatch(/box-to-box series allows 40-50 s/);
    l.beats[1].d = 36.15; // 45 s
    expect(check(l)).toEqual([]);
    expect(parseCinematic({ ...l, series: "box-2-box" }).ok).toBe(false);
  });

  it("the channels series: its own page, the pitch-map project, 40-45 s, the channel is zone gap", () => {
    expect(SERIES.channels).toEqual({ page: "playbook/channels.md", project: "pitch-map", minSeconds: 40, maxSeconds: 45 });
    const l = { ...small(), series: "channels", page: "playbook/channels.md" };
    l.beats[1].zones.push({ id: "gap", do: "light", at: 1 });
    const short = check(l); // 35 s: short for Channels
    expect(rules(short)).toEqual(["length"]);
    expect(short[0]!.message).toMatch(/channels series allows 40-45 s/);
    l.beats[1].d = 31.15; // 40 s
    expect(check(l)).toEqual([]);
    l.beats[1].d = 37.15; // 46 s: fine for Box-to-Box, long for Channels
    expect(check(l)[0]!.message).toMatch(/channels series allows 40-45 s/);
    expect(parseCinematic({ ...l, series: "channel" }).ok).toBe(false);
  });

  it("the trailer's key moments: only the build-up plate, as in the approved render (under the buttons, and under the caption)", () => {
    const fs = check(trailer);
    expect(rules(fs)).toEqual(["overlap", "safe"]);
    expect(new Set(fs.map((f) => f.where))).toEqual(new Set(["beat 2 (thirds)"]));
    expect(fs.filter((f) => f.rule === "overlap").every((f) => /^caption "thirds" and plate /.test(f.element))).toBe(true);
  });
});

describe("the camera", () => {
  it("cuts in already moving where a beat's poses lead in from outside it, and holds after the last", () => {
    const r = parseCinematic(trailer);
    if (!r.ok) throw new Error("bad fixture");
    const p = compile(r.value);
    const half = p.beats[2]!;
    const justAfter = p.camera(half.start + 0.001), before = p.camera(half.start - 0.001);
    expect(Math.abs(justAfter[4] - before[4])).toBeGreaterThan(5); // a cut, not a glide
    const a = p.camera(half.start + 0.1), b = p.camera(half.start + 0.2);
    expect(a.some((v, i) => Math.abs(v - b[i]!) > 0.01)).toBe(true); // moving
    expect(p.camera(p.total + 5)).toEqual(p.camera(p.stageEnd + 0.5));
  });
});

describe("stage 2: reel 2's shot list and its blocks", () => {
  const reel2 = JSON.parse(read("reels/pitch-map-02-thirds/cinematic.json"));
  const copy2 = JSON.parse(read("reels/pitch-map-02-thirds/copy.json"));
  const V2: Record<string, number> = { buildup: 8.763, finishing: 6.083, rule: 5.421, ask: 3.792 };
  const check2 = (l: unknown) => checkCinematic(l, { copy: copy2, voiceSeconds: (line) => V2[line], profiles, stepMs: 100 });

  it("parses: a play in parts, a ring, the rule frame, the next part's tease", () => {
    const r = parseCinematic(reel2);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const p = compile(r.value, { copy: copy2.en });
    expect(p.rewinds).toEqual([[3.8, 4.8]]);
    expect(p.flashes).toHaveLength(1);
    expect(p.flashes[0]).toBeCloseTo(3.1, 9);
    expect(p.slowmo.map((w) => w.map((x) => +x.toFixed(3)))).toEqual([[1.4, 2.9], [13, 15.3]]); // the catch-up window has no vignette
    expect(p.brand.endcard).toEqual({ start: 24.8, d: 4, title: "ask.next" });
    expect(p.stageEnd).toBeCloseTo(25.4, 9); // the rule's last pose: the pitch stays under the end card's sheet
    expect(p.wordsEnd).toBeCloseTo(25.0, 9); // the ask card until 2.2 s into its 2 s beat
    expect(p.players.map((q) => q.id)).toEqual(["4", "3", "their9", "9", "their4", "keeper"]);
  });
  it("only the safe-area findings the approved reel has (players near the right buttons, the keeper low)", () => {
    expect(rules(check2(reel2))).toEqual(["safe"]);
  });
  it.each<[string, (l: any) => void, RegExp]>([
    ["a part's play", (l) => (l.beats[0].play.parts[1].id = "pitch-map/buildup-maybe"), /no play "pitch-map\/buildup-maybe"/],
    ["a rule frame's zone", (l) => (l.beats[2].rule.zones[2] = "third-attack"), /no zone "third-attack"/],
    ["a rule frame with too few words", (l) => l.beats[2].rule.zones.push("zone14"), /one word per zone/],
    ["a next-part tease with no title", (l) => delete l.beats[4].title, /needs a title key/],
  ])("library: %s", (_n, edit, msg) => {
    const l = structuredClone(reel2);
    edit(l);
    const fs = check2(l);
    expect(fs.some((f) => f.rule === "library" && msg.test(f.message))).toBe(true);
  });
  describe("safe: a beat's focus (library request #14)", () => {
    const safeOf = (l: unknown) => check2(l).filter((f) => f.rule === "safe" && f.where === "beat 1 (buildup)");
    const who = (fs: CineFinding[]) => [...new Set(fs.map((f) => f.element))].sort();
    it("no focus: every player and the ball count, as before", () => {
      expect(who(safeOf(reel2))).toEqual(["player 3", "player 4", "player their9"]);
    });
    it("a beat's focus: only its players must stay inside; the others may go under the buttons", () => {
      const l = structuredClone(reel2);
      l.beats[0].focus = { players: ["4", "their9"], ball: true };
      expect(who(safeOf(l))).toEqual(["player 4", "player their9"]);
      l.beats[0].focus = { players: ["3"] };
      expect(who(safeOf(l))).toEqual(["player 3"]); // the 4 and their 9 are free; the 3 is still found
      expect(rules(check2(l).filter((f) => f.where !== "beat 1 (buildup)"))).toEqual(["safe"]); // other beats: as before
    });
    it("a play part's focus holds while that part plays, the beat's focus elsewhere", () => {
      const l = structuredClone(reel2);
      l.beats[0].play.parts[1].focus = { players: ["3"] }; // the right way: about the free 3
      const fs = safeOf(l);
      expect(who(fs)).toEqual(["player 3", "player their9"]); // the 4 was only out during the right way
      const t9 = fs.filter((f) => f.element === "player their9");
      expect(Math.max(...t9.map((f) => f.to!))).toBeLessThan(5.2); // their 9: only during the wrong way
      expect(who(fs.filter((f) => f.from! >= 5.2))).toEqual(["player 3"]);
    });
    it("a focus never frees texts, plates or the brand", () => {
      const l = structuredClone(reel2);
      l.beats[0].focus = { players: [] };
      l.beats[0].zones = [...(l.beats[0].zones ?? []), { id: "third-buildup", do: "label", text: "ground.thirds.0", spot: [34, 30], at: 1, until: 3 }];
      const fs = check2(l).filter((f) => f.rule !== "overlap"); // the added plate also meets the frame's edge
      expect(rules(fs)).toEqual(["safe"]);
      expect(fs.some((f) => f.where === "beat 1 (buildup)" && /^plate/.test(f.element))).toBe(true);
    });
    it("library: a focus names a player of the beat's play", () => {
      const l = structuredClone(reel2);
      l.beats[0].play.parts[0].focus = { players: ["7"] };
      const fs = check2(l);
      expect(fs.some((f) => f.rule === "library" && f.element === 'focus player "7"')).toBe(true);
    });
    it("schema: a focus has players, ball and marks only", () => {
      const l = structuredClone(reel2);
      l.beats[0].focus = { player: "4" };
      expect(rules(check2(l))).toEqual(["schema"]);
    });
  });
  it("schema: a play in parts sets its clock on each part, not on the play", () => {
    const l = structuredClone(reel2);
    l.beats[0].play.slowmo = { at: 1, for: 1, speed: 0.5 };
    expect(rules(check2(l))).toEqual(["schema"]);
  });
});
