import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { localAdapter, memoryStore } from "@pss/adapter-local";
import { validateLesson, type Lesson } from "@pss/schema";

const lesson = (): Lesson => {
  const r = validateLesson(JSON.parse(readFileSync(`${process.cwd()}/fixtures/half-turn.lesson.json`, "utf8")));
  if (!r.ok) throw new Error("bad fixture");
  return r.value;
};

describe("local storage adapter", () => {
  it("saves, lists, loads and removes; versions go up", async () => {
    let t = 0;
    const a = localAdapter({ store: memoryStore(), now: () => new Date(Date.UTC(2026, 9, 18, 12, 0, t++)) });
    const l = lesson();
    expect(await a.save(l)).toEqual({ id: "half-turn", version: 1 });
    expect(await a.save({ ...l, meta: { ...l.meta, status: "approved" } })).toEqual({ id: "half-turn", version: 2 });
    const list = await a.list();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({ id: "half-turn", version: 2, status: "approved" });
    expect(await a.list({ status: "draft" })).toHaveLength(0);
    expect((await a.load("half-turn")).meta.status).toBe("approved");
    await a.remove("half-turn");
    expect(await a.list()).toHaveLength(0);
    await expect(a.load("half-turn")).rejects.toThrow(/No saved lesson/);
  });

  it("ignores corrupt entries instead of failing the whole list", async () => {
    const store = memoryStore();
    const a = localAdapter({ store });
    await a.save(lesson());
    store.setItem("pss:lesson:broken", "{not json");
    store.setItem("pss:index", JSON.stringify(["half-turn", "broken"]));
    expect((await a.list()).map((s) => s.id)).toEqual(["half-turn"]);
  });
});
