import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { checkLesson, formatReport, randomChild, type CheckId, type Report } from "@pss/checker";
import { validateLesson, type Lesson } from "@pss/schema";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const raw = (name: string) => JSON.parse(readFileSync(`${root}fixtures/${name}.lesson.json`, "utf8"));
const FIXTURES = ["half-turn", "passing-triangle", "cut-back", "curved-run", "third-man", "story-run-behind", "through-ball", "pull-the-cb", "two-v-one", "escape-the-press", "open-the-half-space"];
const checks = (r: Report, sev: "errors" | "warnings" = "errors"): CheckId[] => r[sev].map((i) => i.check);

describe("M2 gate: every fixture passes the checker", () => {
  for (const name of FIXTURES) {
    it(name, () => {
      const r = checkLesson(raw(name));
      if (!r.ok || r.warnings.length) throw new Error(formatReport(r));
      expect(r.verdicts?.solution?.result).toBe("correct");
    });
  }
  it("drag fixtures have a green region of at least the floor radius", () => {
    for (const name of ["half-turn", "passing-triangle", "cut-back"]) {
      const r = checkLesson(raw(name));
      for (const h of Object.values(r.heatmaps!)) {
        expect(h.correctRadiusM).toBeGreaterThanOrEqual(Math.max(1.5, 24 / r.pxPerM!));
      }
    }
  });
});

describe("broken copies are caught", () => {
  it("schema problems stop the check", () => {
    const l = raw("half-turn");
    l.rules[0].params.who = "zz";
    expect(checks(checkLesson(l))).toEqual(["schema"]);
  });

  it("a solution that fails its own rules", () => {
    const l = raw("half-turn");
    l.solution.moves.h8.at = { x: 52, y: 60 };
    expect(checks(checkLesson(l))).toContain("solution-must-pass");
  });

  it("a start position that already passes", () => {
    const l = raw("cut-back");
    l.scene.players.find((p: { id: string }) => p.id === "h9").at = { x: 50, y: 88.5 };
    expect(checks(checkLesson(l))).toContain("start-must-fail");
  });

  it("a run that is only just onside fails the jitter test (offside has no grace)", () => {
    const l = raw("curved-run");
    // Passing at 14 m catches the runner as he breaks in: only 0.2 m onside.
    l.rules[0].params.passAfterM = 14;
    l.interaction.path.passAfterM = 14;
    const r = checkLesson(l);
    expect(checks(r)).toContain("jitter");
    expect(checks(r)).not.toContain("solution-must-pass");
  });

  it("a tiny zone passes jitter thanks to grace, but warns about its size", () => {
    const l = raw("half-turn");
    l.rules[1].params.zone = { x0: 71.5, x1: 72.5, y0: 46.5, y1: 47.5 };
    const r = checkLesson(l);
    expect(checks(r)).not.toContain("jitter");
    expect(checks(r, "warnings")).toContain("valid-region-size");
  });

  it("a small correct area warns, with a suggested fix", () => {
    const l = raw("half-turn");
    l.rules[1].params.zone = { x0: 69, x1: 75, y0: 45, y1: 49 };
    const r = checkLesson(l);
    const w = r.warnings.find((i) => i.check === "valid-region-size");
    expect(w).toBeDefined();
    expect(w!.path).toEqual(["solution", "moves", "h8", "at"]);
  });

  it("a zone that is mostly wrong", () => {
    const l = raw("half-turn");
    // A zone stretched over #6's shadow: most of it fails out_of_shadow.
    l.rules[1].params.zone = { x0: 44, x1: 78, y0: 42, y1: 64 };
    expect(checks(checkLesson(l))).toContain("half-valid-zone");
  });

  it("overlapping players, with a nudge fix", () => {
    const l = raw("half-turn");
    l.scene.players.find((p: { id: string }) => p.id === "a5").at = { x: 50, y: 84 };
    const r = checkLesson(l);
    const e = r.errors.find((i) => i.check === "player-overlap");
    // The pair is a5 and h9; the fix moves h9 (scene.players[2]) to a free spot.
    expect(e?.fix?.patch?.path).toEqual(["scene", "players", 2, "at"]);
    expect(e?.fix?.message).toMatch(/^Move h9 to/);
  });

  it("a camera too wide for drag precision", () => {
    const l = raw("half-turn");
    l.scene.camera.focus = { x0: 0, x1: 100, y0: 0, y1: 100 };
    expect(checks(checkLesson(l))).toContain("camera-scale");
  });

  it("a key player outside the camera", () => {
    const l = raw("half-turn");
    l.scene.camera.focus = { x0: 50, x1: 84, y0: 30, y1: 88 };
    expect(checks(checkLesson(l))).toContain("camera-crop");
  });

  it("missing Georgian text", () => {
    const l = raw("third-man");
    delete l.text.fail.order.ka;
    const r = checkLesson(l);
    expect(r.errors.find((i) => i.check === "text-present")?.path).toEqual(["text", "fail", "order", "ka"]);
  });

  it("a long banner warns", () => {
    const l = raw("third-man");
    l.text.banner.ka = "ძალიან გრძელი ტექსტი ".repeat(5);
    expect(checks(checkLesson(l), "warnings")).toContain("text-length");
  });

  it("touchable players too close on screen", () => {
    const l = raw("passing-triangle");
    l.scene.players.find((p: { id: string }) => p.id === "h3").at = { x: 63, y: 66 };
    expect(checks(checkLesson(l))).toContain("touch-targets");
  });

  it("drag for 9–10 year olds warns", () => {
    const l = raw("cut-back");
    l.meta.ageBand = "9-10";
    expect(checks(checkLesson(l), "warnings")).toContain("level-fit");
  });
});

describe("random child", () => {
  const lesson = (name: string): Lesson => {
    const r = validateLesson(raw(name));
    if (!r.ok) throw new Error("invalid");
    return r.value;
  };
  it("is deterministic per seed and gives a mix of verdicts", () => {
    const l = lesson("half-turn");
    const a = randomChild(l, 20, 7);
    const b = randomChild(l, 20, 7);
    expect(a.map((x) => x.verdict.result)).toEqual(b.map((x) => x.verdict.result));
    expect(new Set(a.map((x) => x.verdict.result)).size).toBeGreaterThan(1);
  });
  it("works for every interaction type in the fixtures", () => {
    for (const name of FIXTURES) expect(randomChild(lesson(name), 5)).toHaveLength(5);
  });
});
