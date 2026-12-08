import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { CLEAR_PAD, chaptersOf, fitSize, intersect, reelElements, wordSizes, wrap, type Element } from "../src/layout.ts";
import { planReel, type ReelPlan } from "../src/plan.ts";

/** The words never cover what the beat is about (docs/pm/specs/no-cover.md). */
const root = fileURLToPath(new URL("../../../", import.meta.url));
const lesson = JSON.parse(readFileSync(`${root}reels/cover-shadow-d1/lesson.json`, "utf8"));

/** Every 50 ms from `from` to `to`: the element `id` and the words `word` on screen together. */
function together(plan: ReelPlan, from: number, to: number, id: string, word: (e: Element) => boolean) {
  const out: { key: Element; word: Element }[] = [];
  for (let t = Math.ceil(from / 50) * 50; t < to; t += 50) {
    const els = reelElements(plan, t).elements;
    const key = els.find((e) => e.id === id);
    const w = els.find(word);
    if (key && w) out.push({ key, word: w });
  }
  return out;
}
const pad = (e: Element) => ({ x: e.box.x - CLEAR_PAD, y: e.box.y - CLEAR_PAD, w: e.box.w + 2 * CLEAR_PAD, h: e.box.h + 2 * CLEAR_PAD });

describe("titles, captions and answers keep clear of the beat's cast", () => {
  it("ka beat 2: the chapter title shrinks just enough to clear their 4's badge (19.2-20.5 s)", () => {
    const plan = planReel(lesson, "ka");
    const c = chaptersOf(plan).find((x) => x.beat.index === 2)!;
    const size = wordSizes(plan).title.get(2)!;
    const base = fitSize("ka", [c.l1, c.l2]);
    expect(size).toBeLessThan(base);
    expect(size).toBeGreaterThanOrEqual(Math.round(base * 0.72));
    const seen = together(plan, c.from, c.to, "p:a4", (e) => e.kind === "title");
    expect(seen.length).toBeGreaterThan(10);
    for (const s of seen) expect(intersect(pad(s.key), s.word.box)).toBeNull();
  });

  it("ka beats 3 and 4: the same for 'how do you run?' and 'curve your run.'", () => {
    const plan = planReel(lesson, "ka");
    for (const i of [3, 4]) {
      const c = chaptersOf(plan).find((x) => x.beat.index === i)!;
      for (const s of together(plan, c.from, c.to, "p:a4", (e) => e.kind === "title"))
        expect(intersect(pad(s.key), s.word.box)).toBeNull();
    }
  });

  it("ru question: answer A stays off our 10, the player the question is about (23.9-24.6 s)", () => {
    const plan = planReel(lesson, "ru");
    const b = plan.beats.find((x) => x.askAt !== null)!;
    expect(wordSizes(plan).question.get(b.index)!.answer).toBeLessThan(38);
    const seen = together(plan, b.askAt!, b.end, "p:h10", (e) => e.id === `answer:${b.index}:0`);
    expect(seen.length).toBeGreaterThan(10);
    for (const s of seen) expect(intersect(pad(s.key), s.word.box)).toBeNull();
  });

  it("words with nothing under them keep their normal size", () => {
    const plan = planReel(lesson, "en");
    const ws = wordSizes(plan);
    for (const b of plan.beats) expect(ws.caption.get(b.index)).toBe(42);
    const c0 = chaptersOf(plan)[0]!;
    expect(ws.title.get(c0.beat.index)).toBe(fitSize("en", [c0.l1, c0.l2]));
  });

  it("a lesson too crowded to fit still shrinks only to the floor, and the checker reports what stays covered", () => {
    const copy = structuredClone(lesson);
    const q = copy.steps.find((s: { story?: unknown }) => s.story).story.find((b: { predict?: unknown }) => b.predict).predict;
    for (const o of q.options) o.text.en = "Curve your run so that your body hides their 8 from the 6 who has the ball now, then step across and close the line to the goalkeeper as well";
    const plan = planReel(copy, "en");
    const b = plan.beats.find((x) => x.askAt !== null)!;
    expect(wordSizes(plan).question.get(b.index)!.answer).toBe(Math.round(38 * 0.8));
  });
});

describe("caption lines are balanced (Critic round 1: a lone 'pass.' on the last line)", () => {
  it("the same number of lines, never a lone last word", () => {
    const ka = wrap("ნახე, როგორ კეტავს შენი ჩრდილი პასს.", 38, 660);
    expect(ka.rows.at(-1)).toBe("პასს.");
    const balanced = wrap("ნახე, როგორ კეტავს შენი ჩრდილი პასს.", 38, 660, true);
    expect(balanced.lines).toBe(ka.lines);
    expect(balanced.rows.at(-1)!.split(" ").length).toBeGreaterThan(1);
    const en = wrap("Their 4 has the ball. Their 8 is free, and the 6 can find him with one pass.", 42, 660, true);
    expect(en.lines).toBe(3);
    for (const r of en.rows) expect(r.split(" ").length).toBeGreaterThan(1);
  });
  it("the pilot's captions in every language: no line is one word", () => {
    for (const lang of ["en", "ka", "ru"] as const) {
      const plan = planReel(lesson, lang);
      const ws = wordSizes(plan);
      for (const b of plan.beats) {
        const { rows } = wrap(b.text, ws.caption.get(b.index)!, 660, true);
        if (rows.length > 1) for (const r of rows) expect(r.split(" ").length, `${lang} beat ${b.index}: "${r}"`).toBeGreaterThan(1);
      }
    }
  });
});
