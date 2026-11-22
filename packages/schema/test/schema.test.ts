import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import {
  formatPath,
  lessonJsonSchema,
  RULE_TYPES,
  scenarioSpecJsonSchema,
  templateJsonSchema,
  validateLesson,
  validateScenarioSpec,
  validateTemplate,
  type Issue,
} from "@pss/schema";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const readJson = (rel: string) => JSON.parse(readFileSync(`${root}${rel}`, "utf8"));
const fixtureFiles = readdirSync(`${root}fixtures`).filter((f) => f.endsWith(".lesson.json"));
const load = (name: string) => readJson(`fixtures/${name}.lesson.json`);
const clone = <T>(v: T): T => structuredClone(v);

const issuesOf = (raw: unknown): Issue[] => {
  const r = validateLesson(raw);
  return r.ok ? [] : r.issues;
};
const paths = (issues: Issue[]) => issues.map((i) => formatPath(i.path));

describe("M1 gate: every fixture validates", () => {
  it("has the five reference challenges", () => {
    expect(fixtureFiles.sort()).toEqual(
      ["curved-run", "cut-back", "escape-the-press", "half-turn", "open-the-half-space", "passing-triangle", "pull-the-cb", "story-run-behind", "third-man", "through-ball", "two-v-one"].map((n) => `${n}.lesson.json`),
    );
  });
  for (const f of fixtureFiles) {
    it(f, () => {
      const r = validateLesson(readJson(`fixtures/${f}`));
      if (!r.ok) throw new Error(r.issues.map((i) => `${formatPath(i.path)}: ${i.message}`).join("\n"));
      expect(r.value.id).toBe(f.replace(".lesson.json", ""));
    });
  }
});

describe("broken copies fail with a path to the problem", () => {
  it("unknown player in a rule", () => {
    const l = clone(load("half-turn"));
    l.rules[0].params.who = "h99";
    const issues = issuesOf(l);
    expect(paths(issues)).toContain("rules[0].params.who");
    expect(issues[0]!.code).toBe("reference");
  });
  it("unknown landmark", () => {
    const l = clone(load("cut-back"));
    l.interaction.bounds = { landmark: "box.nowhere" };
    expect(paths(issuesOf(l))).toContain("interaction.bounds.landmark");
  });
  it("dynamic area naming a missing player", () => {
    const l = clone(load("half-turn"));
    l.scene.overlays = [{ landmark: "coverShadow(a9)" }];
    expect(paths(issuesOf(l))).toContain("scene.overlays[0].landmark");
  });
  it("typo in a field name (strict objects)", () => {
    const l = clone(load("half-turn"));
    l.rules[1].params.zonee = l.rules[1].params.zone;
    expect(issuesOf(l)[0]!.code).toBe("schema");
  });
  it("unknown rule type", () => {
    const l = clone(load("half-turn"));
    l.rules[0].type = "teleport";
    expect(issuesOf(l)[0]!.code).toBe("schema");
  });
  it("newer schemaVersion", () => {
    const l = clone(load("half-turn"));
    l.schemaVersion = 2;
    expect(issuesOf(l)[0]!.code).toBe("version");
  });
  it("duplicate player ids", () => {
    const l = clone(load("passing-triangle"));
    l.scene.players[1].id = "h6";
    expect(paths(issuesOf(l))).toContain("scene.players[1].id");
  });
  it("away players cannot be touchable", () => {
    const l = clone(load("half-turn"));
    l.interaction.who = ["a6"];
    expect(issuesOf(l).some((i) => i.code === "policy" && formatPath(i.path) === "interaction.who[0]")).toBe(true);
  });
  it("rule that needs a different interaction", () => {
    const l = clone(load("half-turn"));
    l.rules.push({ type: "sequence", failKey: "seq", params: { order: ["h4", "h8"] } });
    l.text.fail.seq = { ka: "x" };
    expect(paths(issuesOf(l))).toContain("rules[5].type");
  });
  it("fail ending missing with no default", () => {
    const l = clone(load("half-turn"));
    delete l.outcomes.fail.default;
    expect(issuesOf(l).some((i) => formatPath(i.path) === "outcomes.fail" && i.message.includes('"zone"'))).toBe(true);
  });
  it("fail text for a key no rule uses", () => {
    const l = clone(load("cut-back"));
    l.text.fail.ghost = { ka: "x" };
    expect(paths(issuesOf(l))).toContain("text.fail.ghost");
  });
  it("solution that doesn't match the interaction", () => {
    const l = clone(load("third-man"));
    delete l.solution.sequence;
    expect(paths(issuesOf(l))).toContain("solution");
  });
  it("solution moving a player who is not touchable", () => {
    const l = clone(load("cut-back"));
    l.solution.moves.h7 = { at: { x: 80, y: 95 } };
    expect(paths(issuesOf(l))).toContain("solution.moves.h7");
  });
  it("speed bonus outside recognize", () => {
    const l = clone(load("cut-back"));
    l.rewards.speedBonus = { underSeconds: 5, xp: 10 };
    expect(paths(issuesOf(l))).toContain("rewards.speedBonus");
  });
  it("choose needs 2–4 options and a valid pick", () => {
    const l = clone(load("third-man"));
    l.interaction = { type: "choose", who: [], options: [{ id: "a", at: { x: 50, y: 60 } }] };
    l.rules = [{ type: "picks", failKey: "order", params: { correct: "b" } }];
    l.solution = { pick: "b", tolerance: { radiusM: 1.5 } };
    const p = paths(issuesOf(l));
    expect(p).toContain("interaction.options");
    expect(p).toContain("rules[0].params.correct");
    expect(p).toContain("solution.pick");
  });
});

describe("templates and AI specs", () => {
  it("the example template validates", () => {
    const r = validateTemplate(readJson("templates/receive-in-half-space.template.json"));
    if (!r.ok) throw new Error(r.issues.map((i) => `${formatPath(i.path)}: ${i.message}`).join("\n"));
  });
  it("a template slot must point at a real player", () => {
    const t = readJson("templates/receive-in-half-space.template.json");
    t.slots.receiver.player = "h77";
    const r = validateTemplate(t);
    expect(r.ok).toBe(false);
    expect(!r.ok && paths(r.issues)).toContain("slots.receiver.player");
  });
  it("a ScenarioSpec describes intent with landmarks and relations", () => {
    const spec = {
      topic: "cover-shadow",
      level: "recognize",
      difficulty: 3,
      ageBand: "9-10",
      players: [
        { id: "h4", team: "home", place: { landmark: "thirds.defensive" } },
        { id: "a9", team: "away", place: { relation: { kind: "between", a: "h4", b: "h8", t: 0.5 } } },
        { id: "h8", team: "home", place: { relation: { kind: "inShadowOf", presser: "a9", ball: "h4", depthM: 6 } } },
      ],
      ball: { holder: "h4" },
      task: { interaction: "tap_target", who: [], intent: "Tap the teammate hidden behind the presser" },
      rules: [{ type: "picks", params: { correct: "h8" } }],
      solutionIntent: { pick: "h8" },
      text: {
        banner: { ka: "ვინ იმალება მცველის ზურგს უკან?" },
        fail: {},
        success: { ka: "სწორია!" },
        lessonLine: { ka: "მცველის ზურგს უკან პასი ვერ მიდის" },
      },
    };
    const r = validateScenarioSpec(spec);
    if (!r.ok) throw new Error(r.issues.map((i) => `${formatPath(i.path)}: ${i.message}`).join("\n"));
    const bad = validateScenarioSpec({ ...spec, ball: { holder: "zz" } });
    expect(bad.ok).toBe(false);
  });
  it("exposes every rule type for the Studio toolbox", () => {
    expect(RULE_TYPES).toEqual(
      expect.arrayContaining(["in_zone", "lane_open", "sees", "onside_at_pass", "sequence", "out_of_shadow", "picks"]),
    );
  });
});

describe("JSON Schema for non-TypeScript hosts", () => {
  const ajv = new Ajv2020({ allErrors: true, strict: false, validateFormats: false });
  it("published files are up to date", () => {
    expect(readJson("packages/schema/json/lesson.schema.json")).toEqual(lessonJsonSchema());
    expect(readJson("packages/schema/json/scenario-spec.schema.json")).toEqual(scenarioSpecJsonSchema());
    expect(readJson("packages/schema/json/template.schema.json")).toEqual(templateJsonSchema());
  });
  it("validates every fixture the same way zod does", () => {
    const validate = ajv.compile(lessonJsonSchema());
    for (const f of fixtureFiles) {
      const ok = validate(readJson(`fixtures/${f}`));
      if (!ok) throw new Error(`${f}: ${ajv.errorsText(validate.errors)}`);
    }
    const broken = clone(load("half-turn"));
    broken.rules[0].type = "teleport";
    expect(validate(broken)).toBe(false);
  });
  it("validates the example template", () => {
    const validate = ajv.compile(templateJsonSchema());
    expect(validate(readJson("templates/receive-in-half-space.template.json"))).toBe(true);
  });
});
