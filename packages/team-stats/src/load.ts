import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import {
  parseDecisions,
  parseFeedback,
  parseKnownErrors,
  parseReview,
  parseRun,
  type FeedbackPoint,
  type Override,
  type Review,
  type Run,
} from "./parse";
import { teamStats, type Points, type Prices, type TeamStats } from "./stats";

/** Claude Code keeps this repo's transcripts in ~/.claude/projects/<the repo path, every non-alphanumeric a dash>. */
export const transcriptsDir = (root: string) =>
  join(homedir(), ".claude", "projects", root.replace(/[\\/]+$/, "").replace(/[^A-Za-z0-9]/g, "-"));

const read = (p: string) => readFileSync(p, "utf8");
const list = (dir: string) => (existsSync(dir) ? readdirSync(dir) : []);
const rel = (root: string, p: string) =>
  p.slice(root.replace(/[\\/]+$/, "").length).replace(/^[\\/]+/, "").replace(/\\/g, "/");

/** Every sub-agent run on disk: <transcripts>/<session>/subagents/agent-<id>.jsonl with its .meta.json. */
export function loadRuns(dir: string, reelIds: readonly string[]): Run[] {
  const runs: Run[] = [];
  for (const session of list(dir)) {
    const sub = join(dir, session, "subagents");
    if (!existsSync(sub) || !statSync(sub).isDirectory()) continue;
    for (const f of list(sub)) {
      if (!/^agent-[\w]+\.jsonl$/.test(f)) continue;
      const metaPath = join(sub, f.replace(/\.jsonl$/, ".meta.json"));
      let meta = {};
      try {
        meta = existsSync(metaPath) ? JSON.parse(read(metaPath)) : {};
      } catch {
        /* a meta file being written */
      }
      runs.push(parseRun(join(sub, f), read(join(sub, f)), meta, reelIds));
    }
  }
  return runs.sort((a, b) => (a.start ?? "").localeCompare(b.start ?? ""));
}

/** The review, feedback and decision files under playbook/ and reels/, paths relative to the repo. */
export function loadOutcomes(root: string): {
  reelIds: string[];
  reviews: Review[];
  feedback: FeedbackPoint[];
  overrides: Override[];
} {
  const reels = join(root, "reels");
  const reelIds = list(reels).filter((d) => statSync(join(reels, d)).isDirectory());
  const reviews: Review[] = [];
  const feedback: FeedbackPoint[] = [];
  const overrides: Override[] = [];
  const pb = join(root, "playbook", "reviews");
  for (const f of list(pb).filter((f) => f.endsWith(".md"))) {
    const r = parseReview(rel(root, join(pb, f)), read(join(pb, f)));
    if (r) reviews.push(r);
  }
  for (const id of reelIds) {
    const dir = join(reels, id);
    for (const f of list(join(dir, "reviews")).filter((f) => f.endsWith(".md"))) {
      const p = join(dir, "reviews", f);
      const r = parseReview(rel(root, p), read(p));
      if (r) reviews.push(r);
    }
    for (const f of list(dir).filter((f) => /^feedback-\d+\.md$/.test(f)))
      feedback.push(...parseFeedback(rel(root, join(dir, f)), read(join(dir, f))));
    if (existsSync(join(dir, "decisions.md")))
      overrides.push(...parseDecisions(rel(root, join(dir, "decisions.md")), read(join(dir, "decisions.md"))));
  }
  return { reelIds, reviews, feedback, overrides };
}

/** Everything, from the repo at `root`: the numbers the dashboard shows. */
export function collect(root: string, opts: { transcripts?: string; now?: Date } = {}): TeamStats {
  const out = loadOutcomes(root);
  const runs = loadRuns(opts.transcripts ?? transcriptsDir(root), out.reelIds);
  const ke = join(root, "reels", "known-errors.md");
  let commits: string[] = [];
  try {
    commits = execFileSync("git", ["log", "--format=%s"], { cwd: root, encoding: "utf8" }).split(/\r?\n/);
  } catch {
    /* not a git checkout */
  }
  return teamStats({
    runs,
    reviews: out.reviews,
    feedback: out.feedback,
    overrides: out.overrides,
    knownErrors: existsSync(ke) ? parseKnownErrors(read(ke)) : [],
    commits,
    prices: JSON.parse(read(join(root, "docs/pm/data/prices.json"))) as Prices,
    points: JSON.parse(read(join(root, "docs/pm/data/points.json"))) as Points,
    ...(opts.now ? { now: opts.now } : {}),
  });
}
