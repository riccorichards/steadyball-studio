import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { STAGE_LAYOUT } from "@steadyball/playback";
import {
  checkReel,
  formatFindings,
  intersect,
  profilesFor,
  reelElements,
  type PlatformsFile,
  type Profile,
} from "../src/safe-area.ts";
import { planReel } from "../src/plan.ts";

/** The reel lessons the tests break, one rule each. */
const root = fileURLToPath(new URL("../../../", import.meta.url));
const lesson = JSON.parse(readFileSync(`${root}reels/cover-shadow-d1/lesson.json`, "utf8"));
const platforms = JSON.parse(
  readFileSync(`${root}docs/pm/data/platforms.json`, "utf8"),
) as PlatformsFile;
const social = profilesFor(platforms, "social");
const fast = { langs: ["en" as const], stepMs: 200 };

type Beat = { overlays?: { kind: string; lengthM?: number }[]; title?: { sub?: unknown }; predict?: { options: { text: Record<string, string> }[] } };
const edit = (f: (story: Beat[]) => void) => {
  const copy = structuredClone(lesson);
  f(copy.steps.find((s: { story?: unknown }) => s.story).story);
  return copy;
};

describe("platform profiles (docs/pm/data/platforms.json)", () => {
  it("social is TikTok, Reels and Shorts at once; one platform alone; unknown targets refused", () => {
    expect(Object.keys(social)).toEqual(["tiktok", "reels", "shorts"]);
    expect(Object.keys(profilesFor(platforms, "shorts"))).toEqual(["shorts"]);
    expect(() => profilesFor(platforms, "myspace")).toThrow(/Unknown target/);
  });
  it("every profile has its source and covers rectangles inside the frame", () => {
    for (const p of Object.values(platforms.profiles)) {
      expect(p.source).toBeTruthy();
      for (const c of p.covers) {
        expect(c.x).toBeGreaterThanOrEqual(0);
        expect(c.y + c.h).toBeLessThanOrEqual(platforms.frame.h);
        expect(c.x + c.w).toBeLessThanOrEqual(platforms.frame.w);
      }
    }
  });
});

describe("the layout the checker measures", () => {
  it("the caption and the answers end on the E320 caption line", () => {
    const plan = planReel(lesson, "en");
    const q = plan.beats.find((b) => b.askAt !== null)!;
    const asking = reelElements(plan, q.askAt! + 1000).elements;
    const answers = asking.filter((e) => e.kind === "answer");
    expect(answers).toHaveLength(3);
    expect(Math.max(...answers.map((a) => a.box.y + a.box.h))).toBeCloseTo(STAGE_LAYOUT.captionBottom);
    const b = plan.beats[1]!;
    const cap = reelElements(plan, b.start + 500).elements.find((e) => e.kind === "caption")!;
    expect(cap.box.y + cap.box.h).toBeCloseTo(STAGE_LAYOUT.captionBottom);
  });
  it("finds the beat's drawings, its players and the ball on the stage", () => {
    const plan = planReel(lesson, "en");
    const b = plan.beats[5]!; // the result: the shadow and the Hidden tag
    const els = reelElements(plan, b.start + 300).elements;
    expect(els.some((e) => e.kind === "drawing" && e.label.startsWith("shadow"))).toBe(true);
    expect(els.some((e) => e.kind === "tag")).toBe(true);
    expect(els.some((e) => e.kind === "player" && e.id === "p:h10")).toBe(true);
    expect(els.some((e) => e.kind === "ball")).toBe(true);
  });
  it("intersect: none when boxes only touch", () => {
    expect(intersect({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 5, h: 5 })).toBeNull();
    expect(intersect({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 })).toEqual({ x: 5, y: 5, w: 5, h: 5 });
  });
});

describe("the rules (each with a lesson that breaks it)", () => {
  it("the pilot as posted keeps its words, drawings and end card inside every platform's safe area", () => {
    const f = checkReel(lesson, { profiles: social, stepMs: 200 });
    expect(f.filter((x) => x.rule !== "covered")).toEqual([]);
  });

  it("1. words-safe: a subtitle running into the right-hand buttons", () => {
    const broken = edit((s) => {
      s[1]!.title!.sub = { en: "The six wants to find him with one pass right now", ka: "x", ru: "x" };
    });
    const f = checkReel(broken, { profiles: social, ...fast }).filter((x) => x.rule === "words-safe");
    expect(f.length).toBeGreaterThan(0);
    expect(f[0]!.where).toMatch(/^beat 1/);
    expect(f.map((x) => x.by).join()).toMatch(/TikTok: right buttons/);
  });

  it("2. key-safe: the hook's shadow drawn full length, down under the platforms' bottom bar (Critic round 1)", () => {
    const broken = edit((s) => {
      for (const o of s[0]!.overlays ?? []) if (o.kind === "shadow") delete o.lengthM;
    });
    const f = checkReel(broken, { profiles: social, ...fast }).filter((x) => x.rule === "key-safe");
    const hook = f.filter((x) => x.where.startsWith("beat 0") && x.element.startsWith("shadow"));
    expect(hook.map((x) => x.by)).toEqual(
      expect.arrayContaining([expect.stringMatching(/^TikTok: bottom/), expect.stringMatching(/^YouTube Shorts: bottom/)]),
    );
    expect(hook[0]!.overlap.y).toBeGreaterThanOrEqual(1600);
    const text = formatFindings(hook).join("\n");
    expect(text).toMatch(/beat 0 \(hook\)/);
    expect(text).toMatch(/\d+ x \d+ px at x/);
  });

  it("3. covered: answers so long they stack up over the 10 the question is about", () => {
    const broken = edit((s) => {
      const q = s.find((b) => b.predict)!.predict!;
      for (const o of q.options)
        o.text.en = "Curve your run so that your body hides their 8 from the 6 who has the ball now";
    });
    const f = checkReel(broken, { profiles: {}, ...fast }).filter((x) => x.rule === "covered");
    expect(f.some((x) => x.element.includes("(h10)") && x.by.startsWith("answer"))).toBe(true);
  });

  it("3. covered: the pilot's ka title over the 4's badge while he has the ball (Critic round 1 note)", () => {
    const f = checkReel(lesson, { profiles: {}, langs: ["ka"], stepMs: 200 });
    expect(f.some((x) => x.rule === "covered" && x.element.includes("(a4)") && x.by.startsWith("title"))).toBe(true);
  });

  it("4. end-safe: the end card under a platform bar that reaches up to it", () => {
    const tall: Profile = { name: "Tall bar", covers: [{ name: "bottom", x: 0, y: 1100, w: 1080, h: 820 }] };
    const f = checkReel(lesson, { profiles: { tall }, ...fast }).filter((x) => x.rule === "end-safe");
    expect(f.map((x) => x.element).join()).toMatch(/end card/);
    expect(f.every((x) => x.where === "end card")).toBe(true);
  });
});
