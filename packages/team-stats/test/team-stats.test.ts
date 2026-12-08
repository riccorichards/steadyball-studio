import { describe, expect, it } from "vitest";
import {
  parseDecisions,
  parseFeedback,
  parseKnownErrors,
  parseReview,
  parseRun,
  roleIn,
  roleOfRun,
  scopeOf,
  scoreOf,
  teamStats,
  type Points,
  type Review,
  type Run,
} from "../src/index";

const points: Points = {
  start: 100,
  max: 100,
  maker: { rejection: -10, escape: -20, knownErrorRepeat: -30 },
  reviewer: { catch: 5, catchCap: 100, overruled: -15, missed: -20 },
  tokens: { overRatio: 1.5, over: -5, underRatio: 0.75, under: 5 },
};
const prices = { models: { "claude-opus-5-5": { input: 4, cacheWrite5m: 5, cacheWrite1h: 8, cacheRead: 0.2, output: 20 } } };

describe("roles", () => {
  it("reads the names the files use", () => {
    expect(roleIn("Hook writer")).toBe("hook-writer");
    expect(roleIn("(engine)")).toBe("engineer");
    expect(roleIn("Owner of every fix: Coach.")).toBe("coach");
    expect(roleIn("the tactics-designer")).toBe("tactics-designer");
    expect(roleIn("nobody")).toBeNull();
  });
  it("a general-purpose run takes the role its first prompt opens with", () => {
    expect(roleOfRun("tactics-reviewer", "anything", "")).toBe("tactics-reviewer");
    expect(roleOfRun("general-purpose", "You are the Engineer on the SteadyBall reel team.", "")).toBe("engineer");
    expect(roleOfRun("general-purpose", "You are the Playbook writer on a reel team.", "")).toBe("playbook-writer");
    expect(roleOfRun("general-purpose", "Find the file", "Coach: fix brief review 1")).toBe("coach");
    expect(roleOfRun("general-purpose", "Find the file", "Search the repo")).toBeNull();
    expect(roleOfRun("Explore", "You are the Coach on a reel team", "")).toBeNull();
  });
  it("the scope is the reel id the first prompt names, else the playbook page", () => {
    const ids = ["cover-shadow-d1", "cover-shadow-d2"];
    expect(scopeOf("Review the play for the reel id `cover-shadow-d1` (repo …)", ids)).toBe("cover-shadow-d1");
    expect(scopeOf("Revise playbook/cover-shadow.md and playbook/README.md", ids)).toBe("playbook/cover-shadow");
    expect(scopeOf("Build docs/pm/specs/team-dashboard.md", ids)).toBeNull();
  });
});

describe("transcripts", () => {
  const row = (o: object) => JSON.stringify(o);
  const usage = { input_tokens: 2, cache_creation_input_tokens: 100, cache_read_input_tokens: 1000, output_tokens: 50, cache_creation: { ephemeral_5m_input_tokens: 60, ephemeral_1h_input_tokens: 40 } };
  const jsonl = [
    row({ type: "user", timestamp: "2026-12-07T14:00:00.000Z", message: { role: "user", content: "You are the Coach on a reel team. Reel id `cover-shadow-d1`." } }),
    // one response written as two rows (one per content block), same usage: counted once
    row({ type: "assistant", timestamp: "2026-12-07T14:00:05.000Z", message: { id: "m1", model: "claude-opus-5-5", usage, content: [{ type: "thinking" }] } }),
    row({ type: "assistant", timestamp: "2026-12-07T14:00:06.000Z", message: { id: "m1", model: "claude-opus-5-5", usage, content: [{ type: "tool_use", id: "t1" }] } }),
    row({ type: "user", timestamp: "2026-12-07T14:00:08.000Z", message: { content: [{ type: "tool_result" }] } }),
    row({ type: "assistant", timestamp: "2026-12-07T14:01:00.000Z", message: { id: "m2", model: "claude-opus-5-5", usage: { input_tokens: 1, cache_creation_input_tokens: 0, cache_read_input_tokens: 2000, output_tokens: 10 }, content: [{ type: "tool_use", id: "t2" }, { type: "text", text: "done" }] } }),
    "not json",
  ].join("\n");
  const run = parseRun(
    "C:/x/743931ce-a240-48c7-addd-d615539521db/subagents/agent-abc123.jsonl",
    jsonl,
    { agentType: "general-purpose", description: "Coach: brief", model: "claude-opus-5-5" },
    ["cover-shadow-d1"],
  );
  it("counts each response's tokens once, by kind", () => {
    expect(run.usage).toEqual({ input: 3, cacheWrite5m: 60, cacheWrite1h: 40, cacheRead: 3000, output: 60 });
    expect(run.messages).toBe(2);
  });
  it("tool calls, wall time, role, reel", () => {
    expect(run.toolCalls).toBe(2);
    expect(run.wallMs).toBe(60_000);
    expect(run.role).toBe("coach");
    expect(run.scope).toBe("cover-shadow-d1");
    expect(run.id).toBe("abc123");
    expect(run.session).toBe("743931ce-a240-48c7-addd-d615539521db");
  });
});

describe("review files", () => {
  it("a PASS: the round, the scope, the kind's maker", () => {
    const r = parseReview("reels/cover-shadow-d1/reviews/tactics-1.md", "PASS\n\n# Tactics review, round 1\n")!;
    expect(r).toMatchObject({ scope: "cover-shadow-d1", kind: "tactics", round: 1, verdict: "PASS", owners: ["tactics-designer"] });
  });
  it("a REJECT with a file-level owner and a rule broken", () => {
    const r = parseReview(
      "reels/x/reviews/brief-1.md",
      "REJECT\n\nBrief: … Round 1. Owner of every fix: Coach.\n\n## Problem 1: Decision 1 calls it \"known error 1\"\n\n- **Rule broken:** check 5 (\"No known error appears anywhere\")\n\n## The other checks\n",
    )!;
    expect(r.verdict).toBe("REJECT");
    expect(r.problems).toHaveLength(1);
    expect(r.problems[0]).toMatchObject({ owner: "coach", knownError: null });
    expect(r.owners).toEqual(["coach"]);
  });
  it("a Critic REJECT: owners named per problem; notes are not problems", () => {
    const r = parseReview(
      "reels/x/reviews/critic-1.md",
      "REJECT\n\n# Critic review 1\n\n## What passes\n\n### 1. not a problem\n\n## Problems (must fix)\n\n### 1. Hook: nothing (Hook writer)\n- text\n\n### 2. Safe zone (engine)\n- text\n\n## Notes (not blocking, all engine)\n\n- **Lone word**\n",
    )!;
    expect(r.problems.map((p) => p.owner)).toEqual(["hook-writer", "engineer"]);
    expect(r.owners).toEqual(["hook-writer", "engineer"]);
  });
  it("a playbook review, and a problem that names a known error coming back", () => {
    const r = parseReview(
      "playbook/reviews/cover-shadow-2.md",
      "REJECT\n\n## Problems\n\n### 1. The 9 runs to the goal\n- **Rule broken:** known error 1 (known-errors.md)\n",
    )!;
    expect(r).toMatchObject({ scope: "playbook/cover-shadow", kind: "playbook", round: 2, owners: ["playbook-writer"] });
    expect(r.problems[0]!.knownError).toBe(1);
  });
  it("not a review: no verdict, or not a review path", () => {
    expect(parseReview("reels/x/reviews/tactics-1.md", "# draft")).toBeNull();
    expect(parseReview("reels/x/brief.md", "PASS")).toBeNull();
  });
});

describe("feedback, decisions, known errors", () => {
  it("feedback: one point per number, its owner, done or not", () => {
    const f = parseFeedback(
      "reels/x/feedback-1.md",
      "# Ricco's feedback 1\n\n1. The 10 runs too fast. Owner: Tactics designer. Done.\n2. \"Shadow\" sounds odd in Georgian (Localizer)\n   more words\n3. The 9 runs to the goal again: known error 1. Owner: Tactics designer\n",
    );
    expect(f.map((p) => [p.n, p.owner, p.done, p.knownError])).toEqual([
      [1, "tactics-designer", true, null],
      [2, "localizer", false, null],
      [3, "tactics-designer", false, 1],
    ]);
    expect(f[1]!.text).toContain("more words");
  });
  it("decisions: an override names the review it overrules", () => {
    const o = parseDecisions(
      "reels/x/decisions.md",
      "# Decisions\n\n- 8 Dec: Ricco overrules tactics-2.md: the 6 may face forward.\n- 8 Dec: The Language reviewer was wrong about ჩრდილი.\n- 8 Dec: the reel is 40 s long.\n",
    );
    expect(o.map((x) => [x.review, x.reviewer])).toEqual([
      [{ kind: "tactics", round: 2 }, "tactics-reviewer"],
      [null, "language-reviewer"],
    ]);
  });
  it("known errors: the table rows", () => {
    const k = parseKnownErrors(
      "| # | Error | Owner | First found |\n| --- | --- | --- | --- |\n| 1 | Runs at the goal. | Tactics designer | cover-shadow |\n",
    );
    expect(k).toEqual([{ n: 1, error: "Runs at the goal.", owner: "tactics-designer", firstFound: "cover-shadow" }]);
  });
});

describe("KPIs and points", () => {
  const review = (path: string, verdict: "PASS" | "REJECT"): Review => parseReview(path, `${verdict}\n`)!;
  const run = (id: string, role: Run["role"], scope: string, tokens: number): Run => ({
    id, session: "s", agentType: role ?? "", role, scope, description: "", model: "claude-opus-5-5",
    start: null, end: null, wallMs: 1000, toolCalls: 3, messages: 1,
    usage: { input: 0, cacheWrite5m: 0, cacheWrite1h: 0, cacheRead: tokens, output: 0 }, firstPrompt: "", path: id,
  });
  const stats = teamStats({
    runs: [run("a", "localizer", "r1", 1000), run("b", "localizer", "r2", 1000), run("c", "localizer", "r3", 4000), run("d", "language-reviewer", "r1", 10)],
    reviews: [
      review("reels/r1/reviews/language-1.md", "REJECT"),
      review("reels/r1/reviews/language-2.md", "PASS"),
      review("reels/r2/reviews/language-1.md", "PASS"),
      review("reels/r3/reviews/language-1.md", "REJECT"),
    ],
    feedback: parseFeedback("reels/r1/feedback-1.md", "1. A Georgian word is wrong. Owner: Localizer\n"),
    overrides: parseDecisions("reels/r3/decisions.md", "- Ricco overrules language-1: the word is fine.\n"),
    knownErrors: [],
    commits: [],
    prices,
    points,
  });
  const loc = stats.roles.find((r) => r.role === "localizer")!;
  const rev = stats.roles.find((r) => r.role === "language-reviewer")!;
  it("makers: first-pass rate, rounds to pass, rejections, escapes", () => {
    expect(loc.all.firstPass).toEqual({ passed: 1, of: 3 });
    expect(loc.byScope.r1!.roundsToPass).toBe(2);
    expect(loc.all.rejections).toHaveLength(2);
    expect(loc.all.escapes).toEqual(["reels/r1/feedback-1.md#1"]);
  });
  it("reviewers: catches (a later round), overruled, missed", () => {
    expect(rev.all.catches).toEqual(["reels/r1/reviews/language-1.md"]);
    expect(rev.all.overruled).toEqual(["reels/r3/reviews/language-1.md"]);
    expect(rev.all.missed).toEqual(["reels/r1/feedback-1.md#1"]);
  });
  it("points with their formula: makers, reviewers, tokens against the median", () => {
    expect(loc.byScope.r1!.points).toBe(70);
    expect(loc.byScope.r1!.formula).toBe("100 − 10×1 rejection − 20×1 escape = 70");
    expect(loc.byScope.r3!.formula).toBe("100 − 10×1 rejection − 5 tokens 4.0× median = 85");
    expect(rev.byScope.r1!.formula).toBe("100 + 5×1 catch (cap 100) − 20×1 missed = 80");
    expect(rev.byScope.r3!.points).toBe(85);
  });
  it("cost from the price table", () => {
    expect(stats.runs[0]!.cost).toBeCloseTo((1000 * 0.2) / 1e6);
  });
  it("three rejections in a row is an escalation", () => {
    const s = teamStats({
      runs: [],
      reviews: [1, 2, 3].map((n) => review(`reels/r/reviews/tactics-${n}.md`, "REJECT")),
      feedback: [], overrides: [], knownErrors: [], commits: [], prices, points,
    });
    expect(s.roles.find((r) => r.role === "tactics-designer")!.all.escalations).toEqual(["reels/r/reviews/tactics-3.md"]);
  });
  it("scoreOf keeps the score within 0-100", () => {
    const k = { ...loc.byScope.r1!, rejections: Array(12).fill("x"), escapes: [] };
    expect(scoreOf(k, false, 0, points).points).toBe(0);
  });
});
