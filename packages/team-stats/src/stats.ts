import {
  AREA,
  KINDS,
  ROLES,
  addUsage,
  isReviewer,
  totalTokens,
  zeroUsage,
  type FeedbackPoint,
  type KnownError,
  type Override,
  type Review,
  type Role,
  type Run,
  type Usage,
} from "./parse";

/** $ per million tokens, per model (docs/pm/data/prices.json). */
export interface Prices {
  models: Record<string, { input: number; cacheWrite5m: number; cacheWrite1h: number; cacheRead: number; output: number }>;
}
/** The points formula (docs/pm/data/points.json). */
export interface Points {
  start: number;
  max: number;
  maker: { rejection: number; escape: number; knownErrorRepeat: number };
  reviewer: { catch: number; catchCap: number; overruled: number; missed: number };
  tokens: { overRatio: number; over: number; underRatio: number; under: number };
}

export function costOf(model: string, u: Usage, prices: Prices): number | null {
  const p = prices.models[model] ?? prices.models[model.replace(/-\d{8}$/, "")];
  if (!p) return null;
  return (
    (u.input * p.input +
      u.cacheWrite5m * p.cacheWrite5m +
      u.cacheWrite1h * p.cacheWrite1h +
      u.cacheRead * p.cacheRead +
      u.output * p.output) /
    1e6
  );
}

/** The numbers behind one role (in one scope, or over all). Each list holds the files behind the count. */
export interface Kpis {
  runs: number;
  runIds: string[];
  /** Makers: their work passed on round 1, out of how many pieces of work. */
  firstPass: { passed: number; of: number };
  /** Makers: the round of the first PASS, averaged over the work that passed (null: none yet). */
  roundsToPass: number | null;
  rejections: string[];
  escapes: string[];
  knownErrorRepeats: string[];
  catches: string[];
  overruled: string[];
  missed: string[];
  escalations: string[];
  usage: Usage;
  tokens: number;
  /** $; null when a run's model has no price. */
  cost: number | null;
  wallMs: number;
  toolCalls: number;
}
export interface Score {
  points: number;
  /** "100 − 10×1 rejection − 5 tokens 1.8× median = 85" */
  formula: string;
}
export interface RoleRow {
  role: Role;
  name: string;
  reviewer: boolean;
  all: Kpis & { score: number | null };
  byScope: Record<string, Kpis & Score>;
}
export interface TeamStats {
  generatedAt: string;
  scopes: string[];
  roles: RoleRow[];
  runs: (Run & { cost: number | null })[];
  reviews: (Review & { catch: boolean; overruled: boolean })[];
  feedback: FeedbackPoint[];
  overrides: Override[];
  knownErrors: KnownError[];
  points: Points;
  /** Runs whose role couldn't be told (not counted in the table). */
  unassigned: string[];
}

const emptyKpis = (): Kpis => ({
  runs: 0,
  runIds: [],
  firstPass: { passed: 0, of: 0 },
  roundsToPass: null,
  rejections: [],
  escapes: [],
  knownErrorRepeats: [],
  catches: [],
  overruled: [],
  missed: [],
  escalations: [],
  usage: zeroUsage(),
  tokens: 0,
  cost: 0,
  wallMs: 0,
  toolCalls: 0,
});

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length ? (s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2) : 0;
};
const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

export interface Inputs {
  runs: Run[];
  reviews: Review[];
  feedback: FeedbackPoint[];
  overrides: Override[];
  knownErrors: KnownError[];
  /** git log subjects, newest first: a commit naming a review ("fix for critic-1") shows it led to a fix. */
  commits: string[];
  prices: Prices;
  points: Points;
  now?: Date;
}

export function teamStats(inp: Inputs): TeamStats {
  const { points } = inp;
  const table = new Map<Role, Map<string, Kpis>>();
  const kpi = (role: Role, scope: string) => {
    let byScope = table.get(role);
    if (!byScope) table.set(role, (byScope = new Map()));
    let k = byScope.get(scope);
    if (!k) byScope.set(scope, (k = emptyKpis()));
    return k;
  };
  const NONE = "(no reel)";

  // runs, tokens, cost, time
  const runs = inp.runs.map((r) => ({ ...r, cost: costOf(r.model, r.usage, inp.prices) }));
  for (const r of runs) {
    if (!r.role) continue;
    const k = kpi(r.role, r.scope ?? NONE);
    k.runs++;
    k.runIds.push(r.id);
    k.usage = addUsage(k.usage, r.usage);
    k.tokens += totalTokens(r.usage);
    k.cost = k.cost === null || r.cost === null ? null : k.cost + r.cost;
    k.wallMs += r.wallMs;
    k.toolCalls += r.toolCalls;
  }

  // reviews: series of rounds per (scope, kind)
  const overruledReviews = new Set(
    inp.overrides.flatMap((o) => (o.review ? [`${o.reel}|${o.review.kind}|${o.review.round}`] : [])),
  );
  const series = new Map<string, Review[]>();
  for (const rv of inp.reviews) {
    const key = `${rv.scope}|${rv.kind}`;
    series.set(key, [...(series.get(key) ?? []), rv]);
  }
  const reviews: TeamStats["reviews"] = [];
  const rounds = new Map<string, number[]>(); // role|scope → rounds to pass
  for (const list of series.values()) {
    list.sort((a, b) => a.round - b.round);
    const { maker, reviewer } = KINDS[list[0]!.kind];
    const makers = new Set<Role>(maker ? [maker] : list.flatMap((r) => r.owners));
    const firstPass = list.find((r) => r.verdict === "PASS");
    for (const m of makers) {
      const k = kpi(m, list[0]!.scope);
      const r1 = list[0]!;
      k.firstPass.of++;
      if (r1.verdict === "PASS" || !r1.owners.includes(m)) k.firstPass.passed++;
      if (firstPass) {
        const key = `${m}|${r1.scope}`;
        rounds.set(key, [...(rounds.get(key) ?? []), firstPass.round]);
      }
    }
    let streak = 0;
    for (const rv of list) {
      const overruled = overruledReviews.has(`${rv.scope}|${rv.kind}|${rv.round}`);
      const later = list.some((x) => x.round > rv.round);
      const tag = `${rv.kind}-${rv.round}`;
      const fixed =
        later ||
        inp.commits.some((c) => c.includes(tag) && (rv.scope.startsWith("playbook/") || c.includes(rv.scope)));
      const isCatch = rv.verdict === "REJECT" && !overruled && fixed;
      reviews.push({ ...rv, catch: isCatch, overruled });
      if (rv.verdict === "REJECT") {
        for (const o of rv.owners) kpi(o, rv.scope).rejections.push(rv.path);
        if (isCatch) kpi(reviewer, rv.scope).catches.push(rv.path);
        if (overruled) kpi(reviewer, rv.scope).overruled.push(rv.path);
        for (const p of rv.problems)
          if (p.knownError !== null && p.owner) kpi(p.owner, rv.scope).knownErrorRepeats.push(rv.path);
        streak++;
        if (streak === 3) for (const o of rv.owners) kpi(o, rv.scope).escalations.push(rv.path);
      } else streak = 0;
    }
  }
  // overrides that name a reviewer but no review file
  for (const o of inp.overrides)
    if (!o.review && o.reviewer) kpi(o.reviewer, o.reel).overruled.push(o.path);

  // Ricco's feedback: escapes for the owner; missed for the reviewer of that area that passed it
  for (const f of inp.feedback) {
    if (!f.owner) continue;
    const ref = `${f.path}#${f.n}`;
    kpi(f.owner, f.reel).escapes.push(ref);
    if (f.knownError !== null) kpi(f.owner, f.reel).knownErrorRepeats.push(ref);
    for (const [rev, area] of Object.entries(AREA) as [Role, Role[]][]) {
      if (!area.includes(f.owner)) continue;
      const passed = inp.reviews.some(
        (rv) => rv.scope === f.reel && KINDS[rv.kind].reviewer === rev && rv.verdict === "PASS",
      );
      if (passed) kpi(rev, f.reel).missed.push(ref);
    }
  }

  for (const [key, rs] of rounds) {
    const [role, scope] = key.split("|") as [Role, string];
    kpi(role, scope).roundsToPass = rs.reduce((a, b) => a + b, 0) / rs.length;
  }

  // points per role per scope, then the roles' rows
  const rows: RoleRow[] = [];
  for (const role of Object.keys(ROLES) as Role[]) {
    const byScope = table.get(role);
    if (!byScope) continue;
    const reviewer = isReviewer(role);
    const med = median([...byScope.values()].filter((k) => k.runs).map((k) => k.tokens));
    const scored: Record<string, Kpis & Score> = {};
    for (const [scope, k] of byScope) scored[scope] = { ...k, ...scoreOf(k, reviewer, med, points) };
    const all = emptyKpis();
    const rtp: number[] = [];
    for (const k of byScope.values()) {
      all.runs += k.runs;
      all.runIds.push(...k.runIds);
      all.firstPass.passed += k.firstPass.passed;
      all.firstPass.of += k.firstPass.of;
      if (k.roundsToPass !== null) rtp.push(k.roundsToPass);
      for (const f of ["rejections", "escapes", "knownErrorRepeats", "catches", "overruled", "missed", "escalations"] as const)
        all[f].push(...k[f]);
      all.usage = addUsage(all.usage, k.usage);
      all.tokens += k.tokens;
      all.cost = all.cost === null || k.cost === null ? null : all.cost + k.cost;
      all.wallMs += k.wallMs;
      all.toolCalls += k.toolCalls;
    }
    all.roundsToPass = rtp.length ? rtp.reduce((a, b) => a + b, 0) / rtp.length : null;
    const scores = Object.values(scored).map((s) => s.points);
    rows.push({
      role,
      name: ROLES[role],
      reviewer,
      all: { ...all, score: scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null },
      byScope: scored,
    });
  }
  const scopes = [...new Set(rows.flatMap((r) => Object.keys(r.byScope)))].sort();
  return {
    generatedAt: (inp.now ?? new Date()).toISOString(),
    scopes,
    roles: rows,
    runs,
    reviews,
    feedback: inp.feedback,
    overrides: inp.overrides,
    knownErrors: inp.knownErrors,
    points,
    unassigned: runs.filter((r) => !r.role).map((r) => `${r.id} (${r.agentType}: ${r.description})`),
  };
}

/** A role's points in one scope, with the formula that made them. */
export function scoreOf(k: Kpis, reviewer: boolean, medianTokens: number, p: Points): Score {
  const terms: string[] = [];
  let pts = p.start;
  const add = (n: number, each: number, what: string) => {
    if (!n || !each) return;
    pts += n * each;
    terms.push(`${each < 0 ? "−" : "+"} ${Math.abs(each)}×${plural(n, what)}`);
  };
  if (reviewer) {
    add(k.catches.length, p.reviewer.catch, "catch");
    if (pts > p.reviewer.catchCap) {
      terms.push(`(cap ${p.reviewer.catchCap})`);
      pts = p.reviewer.catchCap;
    }
    add(k.overruled.length, p.reviewer.overruled, "overruled");
    add(k.missed.length, p.reviewer.missed, "missed");
  } else {
    add(k.rejections.length, p.maker.rejection, "rejection");
    add(k.escapes.length, p.maker.escape, "escape");
    add(k.knownErrorRepeats.length, p.maker.knownErrorRepeat, "known-error repeat");
  }
  if (k.runs && medianTokens > 0) {
    const ratio = k.tokens / medianTokens;
    if (ratio > p.tokens.overRatio) {
      pts += p.tokens.over;
      terms.push(`− ${Math.abs(p.tokens.over)} tokens ${ratio.toFixed(1)}× median`);
    } else if (ratio < p.tokens.underRatio) {
      pts += p.tokens.under;
      terms.push(`+ ${p.tokens.under} tokens ${ratio.toFixed(2)}× median`);
    }
  }
  const points = Math.max(0, Math.min(p.max, pts));
  const clamp = points !== pts ? ` (kept within 0-${p.max})` : "";
  return { points, formula: `${p.start}${terms.length ? ` ${terms.join(" ")}` : ""} = ${points}${clamp}` };
}
