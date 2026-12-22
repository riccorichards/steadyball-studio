import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LessonSchema, validateLesson, type Lesson } from "@pss/schema";
import { stageView, writeStage, setText } from "@pss/studio";
import { appBridge } from "../src/app-bridge";

const root = new URL("../../../", import.meta.url);
const json = (path: string) => JSON.parse(readFileSync(new URL(path, root), "utf8"));
const seed = "vendor/steadyball/supabase/seed/";
const { concepts } = json(`${seed}concepts.json`);
const bridge = appBridge({ testUrl: "/app-player.html", concepts });
const puzzle = () => json("apps/studio/test/puzzle.json");
/** Every challenge that ships with the app, whatever its format. */
const seeds = readdirSync(new URL(`${seed}content/`, root), { recursive: true })
  .map((f) => `${seed}content/${String(f).replace(/\\/g, "/")}`)
  .filter((f) => f.endsWith(".json") && bridge.matches(json(f)));

/** Edit as the Studio does: through the view of the stage. */
const edit = (l: Lesson, fn: (v: Lesson) => Lesson): Lesson => writeStage(l, 0, fn(stageView(l, 0)));

describe("the app's puzzle files in the Studio (D24)", () => {
  it("knows its own files from lessons", () => {
    expect(bridge.matches(puzzle())).toBe(true);
    expect(bridge.matches(json("fixtures/half-turn.lesson.json"))).toBe(false);
  });

  it("opens a puzzle as a valid lesson and gives back the same file", () => {
    const l = bridge.open(puzzle());
    expect(validateLesson(l)).toMatchObject({ ok: true });
    expect(l.interaction.type).toBe("path");
    expect(bridge.toApp(l)).toEqual(puzzle());
    expect(bridge.toApp(edit(l, (v) => ({ ...v })))).toEqual(puzzle());
    expect(bridge.check(l).filter((i) => i.severity === "error")).toEqual([]);
  });

  it.each(seeds)("keeps every field of %s", (f) => {
    const raw = json(f);
    const l = bridge.open(raw);
    expect(LessonSchema.safeParse(l).error?.issues ?? []).toEqual([]);
    expect(bridge.toApp(l)).toEqual(raw);
  });

  it("writes back only what changed", () => {
    const raw = puzzle();
    let l = edit(bridge.open(raw), (v) => ({ ...v, scene: { ...v.scene, players: v.scene.players.map((p) => (p.id === "h3" ? { ...p, at: { x: 25, y: 26 } } : p)) } }));
    l = edit(l, (v) => setText(v, "lessonLine", "en", "New line."));
    const want = structuredClone(raw);
    want.scene.players.find((p: { id: string }) => p.id === "h3").at = { x: 25, y: 26 };
    want.text.debrief.en = "New line.";
    expect(bridge.toApp(l)).toEqual(want);
    expect(bridge.toApp(l).liveHints).toEqual(raw.liveHints);
  });

  it("an edited, a removed and a new rule: the others keep their mistake tags", () => {
    const raw = puzzle();
    const l = edit(bridge.open(raw), (v) => ({
      ...v,
      rules: [...v.rules.slice(1).map((r) => (r.failKey === "far" ? ({ ...r, params: { ...r.params, m: 20 } } as typeof r) : r)), { type: "sees", failKey: "blind", params: { who: "h6", target: "ball" } }],
    }));
    const rules = bridge.toApp(l)["rules"] as Array<{ failKey: string; mistakeTag: string; params: { m?: number } }>;
    const want = raw.rules.slice(1).map((r: { failKey: string; params: object }) => (r.failKey === "far" ? { ...r, params: { ...r.params, m: 20 } } : r));
    expect(rules.slice(0, -1)).toEqual(want);
    expect(rules.at(-1)).toMatchObject({ failKey: "blind", mistakeTag: "no_scan" });
  });

  it("an emptied translation is left out, not sent as empty text", () => {
    const l = edit(bridge.open(puzzle()), (v) => setText(v, "hint", "tr", ""));
    expect((bridge.toApp(l)["text"] as { hint: object }).hint).not.toHaveProperty("tr");
  });

  it("the app's checks point at the place in the lesson", () => {
    const l = edit(bridge.open(puzzle()), (v) => setText(v, "lessonLine", "ru", ""));
    expect(bridge.check(l).find((i) => i.severity === "error")?.path.slice(0, 2)).toEqual(["text", "lessonLine"]);
  });

  it("a lesson made in the Studio plays in the app too; a story with stages says why not", () => {
    expect(bridge.toApp(json("fixtures/half-turn.lesson.json"))).toMatchObject({ schemaVersion: 2, id: "half-turn" });
    expect(() => bridge.toApp(json("fixtures/story-run-behind.lesson.json"))).toThrow(/more stages/);
  });
});
