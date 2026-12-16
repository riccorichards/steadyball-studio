import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { BRANDS, SHOT_TYPES, ZONE_ACTIONS, parseCinematic } from "@pss/schema";
import { CATALOG_EXAMPLE, PLAYS, USE, catalogMarkdown } from "@pss/cinema";

const file = fileURLToPath(new URL("../CATALOG.md", import.meta.url));

describe("the block catalog (packages/cinema/CATALOG.md)", () => {
  it("is up to date with the schema and the library (else: pnpm cinema-catalog)", () => {
    expect(readFileSync(file, "utf8").replace(/\r\n/g, "\n")).toBe(catalogMarkdown());
  });
  it("has a 'use it for' line for every block", () => {
    const keys = [
      ...SHOT_TYPES.map((t) => `shot/${t}`), ...ZONE_ACTIONS.map((a) => `zone/${a}`), ...BRANDS.map((b) => `brand/${b}`),
      ...Object.keys(PLAYS).map((p) => `play/${p}`), ...["line", "?", "ring", "tick", "paint", "spotlight", "counter", "goal", "chip", "doubt"].map((m) => `mark/${m}`),
      ...["pass", "dribble", "touch", "shot"].map((b) => `ball/${b}`),
      ...["box", "offside", "run", "pass", "spotlight", "question", "label"].map((d) => `draw/${d}`),
    ];
    expect(keys.filter((k) => !USE[k])).toEqual([]);
  });
  it("stays short, and its example beat is a valid beat", () => {
    // 160 before the drawings (reel director phase 3) added their block family
    expect(catalogMarkdown().split("\n").length).toBeLessThan(175);
    const r = parseCinematic({ kind: "cinematic", id: "x", series: "pitch-map", page: "p", beats: [CATALOG_EXAMPLE] });
    expect(r.ok).toBe(true);
  });
});
