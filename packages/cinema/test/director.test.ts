import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseDirectorFile, type DirectorFile } from "@pss/schema";
import {
  addNote,
  addOrderTake,
  checkDirector,
  deleteNote,
  moveNote,
  moveOrderTake,
  newDirector,
  newNoteId,
  noteLimit,
  removeOrderTake,
  setNoteText,
  setVision,
  tagLabel,
  takeNotes,
  toggleTag,
} from "@pss/cinema";
import { samePlay } from "../../studio/src/playEdit";

// Reel director phase 4 (docs/pm/specs/reel-director.md): notes, camera tags, the vision box, check-director.
const SWEET = JSON.parse(readFileSync(new URL("../../../playbook/plays/half-space/sweet-spot.json", import.meta.url), "utf8")) as unknown;
const FIXTURE = new URL("./fixtures/reel-director/director.json", import.meta.url);
const fixture = () => JSON.parse(readFileSync(FIXTURE, "utf8")) as DirectorFile;
const load = (name: string) => (name === "half-space/sweet-spot" ? SWEET : undefined);
const fails = (d: unknown) => checkDirector(d, load).filter((f) => !f.warning);
const base = (): DirectorFile => ({ kind: "director", play: "half-space/sweet-spot", vision: { topic: "T", learn: "L.", hook: "H?" }, takes: ["half"], notes: [] });

describe("director file: schema", () => {
  it("the fixture parses and validates", () => {
    expect(parseDirectorFile(fixture()).ok).toBe(true);
    expect(checkDirector(fixture(), load)).toEqual([]);
  });
  it("a half-filled file parses (the Studio saves work in progress) but fails the check", () => {
    const d = newDirector("half-space/sweet-spot", null);
    expect(parseDirectorFile(d).ok).toBe(true);
    expect(fails(d).map((f) => f.rule)).toEqual(["vision", "vision", "vision", "takes"]);
  });
  it("an unknown tag or key is a schema problem", () => {
    const d = fixture() as unknown as { notes: { tags: unknown[] }[] };
    d.notes[0]!.tags = [{ type: "zoom" }];
    expect(fails(d)[0]!.rule).toBe("schema");
    expect(fails({ ...fixture(), extra: 1 })[0]!.rule).toBe("schema");
  });
});

describe("check-director", () => {
  it("the play must exist and parse", () => {
    expect(fails({ ...fixture(), play: "half-space/nope" })).toMatchObject([{ rule: "play" }]);
    expect(checkDirector(fixture(), () => ({ kind: "play" }))).toMatchObject([{ rule: "play" }]);
  });
  it("the chosen takes exist, once each", () => {
    expect(fails({ ...fixture(), takes: ["half", "right", "half"] }).map((f) => f.message)).toEqual([
      expect.stringContaining('take "right" isn\'t in'),
      expect.stringContaining("twice"),
    ]);
  });
  it("note times sit inside their take", () => {
    const lim = noteLimit(load("half-space/sweet-spot") as never, "half");
    expect(lim).toBeGreaterThan(3);
    const d = fixture();
    d.notes[1]!.at = lim + 0.5;
    expect(fails(d)).toMatchObject([{ rule: "notes", element: "n2", message: expect.stringContaining("after the take") }]);
    d.notes[1]!.at = lim;
    expect(fails(d)).toEqual([]);
  });
  it("notes on a missing take fail; on a take the reel doesn't use, warn", () => {
    const d = fixture();
    d.notes[0]!.take = "nope";
    expect(fails(d)).toMatchObject([{ element: "n1", message: expect.stringContaining("isn't in") }]);
    d.notes[0]!.take = "centre";
    expect(checkDirector(d, load)).toMatchObject([{ element: "n1", warning: true }]);
  });
  it("tagged players exist; one framing; words", () => {
    const d = fixture();
    d.notes[1]!.tags = [{ type: "closeup", player: "99" }, { type: "wide" }];
    d.notes[2]!.text = " ";
    expect(fails(d).map((f) => `${f.element} ${f.message}`)).toEqual([
      "n2 close-up #99: player 99 isn't in the play",
      "n2 close-up and wide view on one note: pick one",
      "n3 no words: what happens and why",
    ]);
  });
  it("two sentences to learn and a hook without ? are warnings", () => {
    const d = setVision(fixture(), { learn: "One. Two.", hook: "Look at this" });
    const fs = checkDirector(d, load);
    expect(fs.length).toBe(2);
    expect(fs.every((f) => f.warning)).toBe(true);
  });
});

describe("notes", () => {
  it("add (inside the take), write, move (clamped), delete", () => {
    let { dir, id } = addNote(base(), "half", 2.1234, 5);
    expect(id).toBe("n1");
    expect(dir.notes[0]).toEqual({ id: "n1", take: "half", at: 2.123, text: "" });
    ({ dir, id } = addNote(dir, "half", 9, 5));
    expect(dir.notes[1]!.at).toBe(5);
    dir = setNoteText(dir, "n1", "9 drops, 4 follows");
    dir = moveNote(dir, "n1", -1, 5);
    expect(dir.notes[0]).toMatchObject({ at: 0, text: "9 drops, 4 follows" });
    expect(takeNotes(dir, "half").map((n) => n.id)).toEqual(["n1", "n2"]);
    dir = deleteNote(dir, "n1");
    expect(newNoteId(dir)).toBe("n1");
    expect(() => moveNote(dir, "n1", 1, 5)).toThrow(/no note/);
  });
  it("the edits don't change the file they get", () => {
    const d = fixture();
    const before = JSON.stringify(d);
    moveNote(setNoteText(d, "n1", "x"), "n2", 0, 5);
    toggleTag(d, "n2", { type: "freeze" });
    expect(JSON.stringify(d)).toBe(before);
  });
});

describe("camera tags", () => {
  const one = () => addNote(base(), "half", 1, 5).dir;
  const tags = (d: DirectorFile) => d.notes[0]!.tags;
  it("a button turns a tag on and off, in the buttons' order", () => {
    let d = toggleTag(one(), "n1", { type: "wide" });
    d = toggleTag(d, "n1", { type: "slowmo" });
    expect(tags(d)).toEqual([{ type: "slowmo" }, { type: "wide" }]);
    d = toggleTag(toggleTag(d, "n1", { type: "slowmo" }), "n1", { type: "wide" });
    expect(d.notes[0]).not.toHaveProperty("tags");
  });
  it("close-up and follow pick a player: another player swaps, the same one turns it off", () => {
    let d = toggleTag(one(), "n1", { type: "closeup", player: "10" });
    d = toggleTag(d, "n1", { type: "closeup", player: "9" });
    expect(tags(d)).toEqual([{ type: "closeup", player: "9" }]);
    d = toggleTag(d, "n1", { type: "follow", player: "9" });
    d = toggleTag(d, "n1", { type: "closeup", player: "9" });
    expect(tags(d)).toEqual([{ type: "follow", player: "9" }]);
  });
  it("close-up and wide view replace each other", () => {
    let d = toggleTag(one(), "n1", { type: "closeup", player: "10" });
    d = toggleTag(d, "n1", { type: "wide" });
    expect(tags(d)).toEqual([{ type: "wide" }]);
    d = toggleTag(d, "n1", { type: "closeup", player: "10" });
    expect(tags(d)).toEqual([{ type: "closeup", player: "10" }]);
  });
  it("labels", () => {
    expect(tagLabel({ type: "follow", player: "t4" }, (id) => (id === "t4" ? "4" : id))).toBe("follow #4");
    expect(tagLabel({ type: "rewind" })).toBe("rewind to here");
  });
});

describe("vision and take order", () => {
  it("a new file takes wrong then right when the play has them, else all its takes", () => {
    const play = { kind: "play", start: { players: [] }, takes: { right: {}, wing: {}, wrong: {} } } as never;
    expect(newDirector("a/b", play).takes).toEqual(["wrong", "right"]);
    expect(newDirector("half-space/sweet-spot", SWEET as never).takes).toEqual(["wing", "centre", "half"]);
  });
  it("famous is optional: empty leaves it out", () => {
    expect(setVision(fixture(), { famous: "" }).vision).not.toHaveProperty("famous");
  });
  it("add, remove, move a take in the order", () => {
    let d = addOrderTake(addOrderTake(base(), "wing"), "wing");
    expect(d.takes).toEqual(["half", "wing"]);
    d = moveOrderTake(d, "wing", -1);
    expect(d.takes).toEqual(["wing", "half"]);
    expect(moveOrderTake(d, "wing", -1)).toBe(d);
    expect(removeOrderTake(d, "wing").takes).toEqual(["half"]);
  });
  it("an unchanged file is the same file (the save leaves it byte-identical)", () => {
    const d = fixture();
    expect(samePlay(d, JSON.parse(JSON.stringify(d)))).toBe(true);
    expect(samePlay(d, setNoteText(d, "n1", "x"))).toBe(false);
  });
});
