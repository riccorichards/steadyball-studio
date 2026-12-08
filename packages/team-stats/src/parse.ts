/**
 * Parsers for the files the team already writes (docs/pm/specs/team-dashboard.md): Claude Code's
 * sub-agent transcripts, the review files, Ricco's feedback, his overrides and the known errors.
 * Every parser takes the file's path and text, so each is tested on its own.
 */

/* ── the roles ── */

/** The team's roles, kebab case as in .claude/agents/, with the names the files use for them. */
export const ROLES = {
  "playbook-writer": "Playbook writer",
  "playbook-reviewer": "Playbook reviewer",
  coach: "Coach",
  "brief-reviewer": "Brief reviewer",
  "tactics-designer": "Tactics designer",
  "tactics-reviewer": "Tactics reviewer",
  "hook-writer": "Hook writer",
  scriptwriter: "Scriptwriter",
  localizer: "Localizer",
  "language-reviewer": "Language reviewer",
  critic: "Critic",
  engineer: "Engineer",
} as const;
export type Role = keyof typeof ROLES;
export const REVIEWERS: readonly Role[] = [
  "playbook-reviewer",
  "brief-reviewer",
  "tactics-reviewer",
  "language-reviewer",
  "critic",
];
export const isReviewer = (r: Role) => REVIEWERS.includes(r);

/** Each review file kind: who made the work it reviews, and who reviews it. */
export const KINDS = {
  playbook: { maker: "playbook-writer", reviewer: "playbook-reviewer" },
  brief: { maker: "coach", reviewer: "brief-reviewer" },
  tactics: { maker: "tactics-designer", reviewer: "tactics-reviewer" },
  language: { maker: "localizer", reviewer: "language-reviewer" },
  // the Critic (removed 8 Dec 2026) judged the whole reel: the owner is named per problem
  critic: { maker: null, reviewer: "critic" },
} as const satisfies Record<string, { maker: Role | null; reviewer: Role }>;
export type Kind = keyof typeof KINDS;

/** The makers a reviewer checks (its "area", for Missed). */
export const AREA: Partial<Record<Role, Role[]>> = {
  "playbook-reviewer": ["playbook-writer"],
  "brief-reviewer": ["coach"],
  "tactics-reviewer": ["tactics-designer"],
  "language-reviewer": ["localizer"],
  critic: ["hook-writer", "scriptwriter", "tactics-designer", "localizer", "coach", "engineer"],
};

const NAMES: [RegExp, Role][] = (Object.entries(ROLES) as [Role, string][])
  .map(([id, name]): [string, Role] => [name, id])
  .concat([
    ["engine", "engineer"],
    ["the engine", "engineer"],
  ])
  .sort((a, b) => b[0].length - a[0].length)
  .map(([name, id]) => [new RegExp(`\\b${name.replace(/ /g, "[\\s-]+")}\\b`, "i"), id]);

/** The first role named in `text` ("Hook writer", "tactics-designer", "engine" …), or null. */
export function roleIn(text: string): Role | null {
  let best: { at: number; role: Role } | null = null;
  for (const [re, role] of NAMES) {
    const m = re.exec(text);
    if (m && (!best || m.index < best.at)) best = { at: m.index, role };
  }
  return best?.role ?? null;
}

/* ── transcripts ── */

export interface Usage {
  input: number;
  cacheWrite5m: number;
  cacheWrite1h: number;
  cacheRead: number;
  output: number;
}
export const zeroUsage = (): Usage => ({ input: 0, cacheWrite5m: 0, cacheWrite1h: 0, cacheRead: 0, output: 0 });
export const totalTokens = (u: Usage) => u.input + u.cacheWrite5m + u.cacheWrite1h + u.cacheRead + u.output;
export function addUsage(a: Usage, b: Usage): Usage {
  return {
    input: a.input + b.input,
    cacheWrite5m: a.cacheWrite5m + b.cacheWrite5m,
    cacheWrite1h: a.cacheWrite1h + b.cacheWrite1h,
    cacheRead: a.cacheRead + b.cacheRead,
    output: a.output + b.output,
  };
}

export interface Run {
  /** agent-<id> */
  id: string;
  session: string;
  agentType: string;
  role: Role | null;
  /** The reel id, or "playbook/<concept>", or null when the first prompt names neither. */
  scope: string | null;
  description: string;
  model: string;
  start: string | null;
  end: string | null;
  wallMs: number;
  toolCalls: number;
  /** Assistant messages (each API response counted once). */
  messages: number;
  usage: Usage;
  firstPrompt: string;
  path: string;
}

interface Row {
  type?: string;
  timestamp?: string;
  message?: {
    id?: string;
    model?: string;
    content?: unknown;
    usage?: {
      input_tokens?: number;
      cache_creation_input_tokens?: number;
      cache_read_input_tokens?: number;
      output_tokens?: number;
      cache_creation?: { ephemeral_5m_input_tokens?: number; ephemeral_1h_input_tokens?: number };
    };
  };
}

const textOf = (content: unknown): string =>
  typeof content === "string"
    ? content
    : Array.isArray(content)
      ? content
          .map((c: { type?: string; text?: string }) => (c?.type === "text" ? (c.text ?? "") : ""))
          .join("\n")
      : "";

/**
 * The role of a run: the meta file's agentType; a general-purpose run (made before the role had
 * its own agent type) takes the role its first prompt opens with ("You are the Engineer …"), or the
 * role its description starts with ("Coach: fix brief review 1").
 */
export function roleOfRun(agentType: string, firstPrompt: string, description: string): Role | null {
  if (agentType in ROLES) return agentType as Role;
  if (agentType !== "general-purpose") return null;
  const m = /^\s*You are the ([A-Za-z][A-Za-z -]*?) (?:on|of|in|for)\b/.exec(firstPrompt);
  if (m) {
    const r = roleIn(m[1]!);
    if (r) return r;
  }
  const d = /^([^:]+):/.exec(description);
  return d ? roleIn(d[1]!) : null;
}

/** Which reel (or playbook page) a run worked on: the first one its first prompt names. */
export function scopeOf(firstPrompt: string, reelIds: readonly string[]): string | null {
  let best: { at: number; scope: string } | null = null;
  for (const id of [...reelIds].sort((a, b) => b.length - a.length)) {
    const re = new RegExp(`(?<![\\w-])${id.replace(/[-]/g, "\\-")}(?![\\w-])`);
    const m = re.exec(firstPrompt);
    if (m && (!best || m.index < best.at)) best = { at: m.index, scope: id };
  }
  if (best) return best.scope;
  const p = /playbook\/([\w-]+)\.md/.exec(firstPrompt);
  return p && p[1] !== "README" ? `playbook/${p[1]}` : null;
}

/** One sub-agent run from its transcript (agent-<id>.jsonl) and meta file (agent-<id>.meta.json). */
export function parseRun(
  path: string,
  jsonl: string,
  meta: { agentType?: string; description?: string; model?: string },
  reelIds: readonly string[],
): Run {
  const rows: Row[] = jsonl
    .split(/\r?\n/)
    .filter((l) => l.trim())
    .flatMap((l) => {
      try {
        return [JSON.parse(l) as Row];
      } catch {
        return [];
      }
    });
  const first = rows.find((r) => r.type === "user");
  const firstPrompt = textOf(first?.message?.content);
  const seen = new Set<string>();
  const tools = new Set<string>();
  let usage = zeroUsage();
  let model = meta.model ?? "";
  let messages = 0;
  const times: number[] = [];
  for (const r of rows) {
    if (r.timestamp && (r.type === "user" || r.type === "assistant")) {
      const t = Date.parse(r.timestamp);
      if (!Number.isNaN(t)) times.push(t);
    }
    if (r.type !== "assistant" || !r.message) continue;
    const m = r.message;
    if (Array.isArray(m.content))
      for (const c of m.content as { type?: string; id?: string }[])
        if (c?.type === "tool_use" && c.id) tools.add(c.id);
    // Claude Code writes one row per content block, each with the whole response's usage
    const key = m.id ?? `${r.timestamp}`;
    if (seen.has(key) || !m.usage) continue;
    seen.add(key);
    messages++;
    if (m.model) model = m.model;
    const u = m.usage;
    const write = u.cache_creation_input_tokens ?? 0;
    const w1h = u.cache_creation?.ephemeral_1h_input_tokens ?? 0;
    usage = addUsage(usage, {
      input: u.input_tokens ?? 0,
      cacheWrite5m: write - w1h,
      cacheWrite1h: w1h,
      cacheRead: u.cache_read_input_tokens ?? 0,
      output: u.output_tokens ?? 0,
    });
  }
  const id = /agent-([\w]+)\.jsonl$/.exec(path)?.[1] ?? path;
  const session = /([0-9a-f-]{36})[\\/]subagents/.exec(path)?.[1] ?? "";
  const agentType = meta.agentType ?? "";
  const description = meta.description ?? "";
  const start = times.length ? Math.min(...times) : null;
  const end = times.length ? Math.max(...times) : null;
  return {
    id,
    session,
    agentType,
    role: roleOfRun(agentType, firstPrompt, description),
    scope: scopeOf(firstPrompt, reelIds),
    description,
    model,
    start: start === null ? null : new Date(start).toISOString(),
    end: end === null ? null : new Date(end).toISOString(),
    wallMs: start === null || end === null ? 0 : end - start,
    toolCalls: tools.size,
    messages,
    usage,
    firstPrompt: firstPrompt.slice(0, 400),
    path,
  };
}

/* ── review files ── */

export interface Problem {
  title: string;
  owner: Role | null;
  rule: string | null;
  /** The known error (reels/known-errors.md number) the problem says came back, if any. */
  knownError: number | null;
}
export interface Review {
  path: string;
  /** The reel id, or "playbook/<concept>". */
  scope: string;
  kind: Kind;
  round: number;
  verdict: "PASS" | "REJECT";
  problems: Problem[];
  /** Whose work a rejection sends back: the problems' owners, else the file's, else the kind's maker. */
  owners: Role[];
}

/** A rule that names a known error by number: "known error 2", "known-errors.md #2". */
const KNOWN = /known[- ]errors?(?:\.md)?\s*(?:#|no\.?\s*|line\s*)?(\d+)/i;
export const knownErrorIn = (text: string): number | null => {
  const m = KNOWN.exec(text);
  return m ? Number(m[1]) : null;
};

/** Where a review file sits says what it is: reels/<id>/reviews/<kind>-<n>.md or playbook/reviews/<concept>-<n>.md. */
export function reviewPlace(path: string): { scope: string; kind: Kind; round: number } | null {
  const p = path.replace(/\\/g, "/");
  const reel = /reels\/([\w-]+)\/reviews\/([a-z]+)-(\d+)\.md$/.exec(p);
  if (reel && reel[2]! in KINDS) return { scope: reel[1]!, kind: reel[2] as Kind, round: Number(reel[3]) };
  const pb = /playbook\/reviews\/([\w-]+)-(\d+)\.md$/.exec(p);
  if (pb) return { scope: `playbook/${pb[1]}`, kind: "playbook", round: Number(pb[2]) };
  return null;
}

export function parseReview(path: string, text: string): Review | null {
  const place = reviewPlace(path);
  if (!place) return null;
  const firstWord = /^\s*(PASS|REJECT)\b/.exec(text)?.[1];
  if (!firstWord) return null;
  const verdict = firstWord as "PASS" | "REJECT";
  const fileOwner =
    /(?:Owner of every fix|Role that must fix|Which role must fix|Owner)\s*:\s*\**\s*([^\n.]+)/i.exec(text)?.[1] ?? "";
  const lines = text.split(/\r?\n/);
  const problems: Problem[] = [];
  if (verdict === "REJECT") {
    let section = "";
    let cur: { title: string; body: string[] } | null = null;
    const flush = () => {
      if (!cur) return;
      const body = cur.body.join("\n");
      const tail = /\(([^()]+)\)\s*$/.exec(cur.title)?.[1] ?? "";
      const ownerLine = /\*\*(?:Owner|Role that must fix|Who fixes)[^*]*\*\*\s*:?\s*([^\n]+)/i.exec(body)?.[1] ?? "";
      const rule = /\*\*Rule broken:?\*\*:?\s*([^\n]+)/i.exec(body)?.[1]?.trim() ?? null;
      problems.push({
        title: cur.title.trim(),
        owner: roleIn(tail) ?? roleIn(ownerLine) ?? null,
        rule,
        knownError: rule ? knownErrorIn(rule) : null,
      });
      cur = null;
    };
    for (const line of lines) {
      const h = /^(#{1,3})\s+(.*)$/.exec(line);
      if (h) {
        const level = h[1]!.length;
        const title = h[2]!;
        if (level <= 2) {
          flush();
          section = title;
          const p = /^Problem\s+\d+\s*[:.]?\s*(.*)$/i.exec(title);
          if (level === 2 && p) cur = { title: p[1]!, body: [] };
          continue;
        }
        flush();
        const n = /^\d+\.\s*(.*)$/.exec(title);
        if (n && /^Problems\b/i.test(section)) cur = { title: n[1]!, body: [] };
        continue;
      }
      cur?.body.push(line);
    }
    flush();
  }
  const dflt = KINDS[place.kind].maker as Role | null;
  const fileRole = roleIn(fileOwner);
  for (const p of problems) p.owner ??= fileRole ?? dflt;
  const owners = [
    ...new Set(
      verdict === "REJECT"
        ? problems.length
          ? problems.map((p) => p.owner).filter((r): r is Role => !!r)
          : [fileRole ?? dflt].filter((r): r is Role => !!r)
        : [dflt].filter((r): r is Role => !!r),
    ),
  ];
  return { path, ...place, verdict, problems, owners };
}

/* ── Ricco's feedback, his overrides, the known errors ── */

export interface FeedbackPoint {
  path: string;
  reel: string;
  round: number;
  n: number;
  text: string;
  owner: Role | null;
  done: boolean;
  knownError: number | null;
}

/** One top-level item per numbered line ("1. …"), with the lines under it. */
function numberedItems(text: string): { n: number; text: string }[] {
  const out: { n: number; text: string[] }[] = [];
  for (const line of text.split(/\r?\n/)) {
    const m = /^(?:#{1,4}\s*)?(\d+)[.)]\s+(.*)$/.exec(line);
    if (m) out.push({ n: Number(m[1]), text: [m[2]!] });
    else if (out.length && !/^#{1,4}\s/.test(line)) out[out.length - 1]!.text.push(line);
  }
  return out.map((o) => ({ n: o.n, text: o.text.join("\n").trim() }));
}

/** reels/<id>/feedback-<n>.md: one numbered point per problem, each with its owner. */
export function parseFeedback(path: string, text: string): FeedbackPoint[] {
  const m = /reels[\\/]([\w-]+)[\\/]feedback-(\d+)\.md$/.exec(path);
  if (!m) return [];
  return numberedItems(text).map((it) => {
    const ownerText = /owner\s*[:\-–—]?\s*\**\s*([^\n.;)]+)/i.exec(it.text)?.[1];
    return {
      path,
      reel: m[1]!,
      round: Number(m[2]),
      n: it.n,
      text: it.text,
      owner: (ownerText ? roleIn(ownerText) : null) ?? roleIn(/\(([^()]+)\)\s*$/m.exec(it.text)?.[1] ?? ""),
      done: /\[x\]|\bdone\b|✓|✅/i.test(it.text),
      knownError: knownErrorIn(it.text),
    };
  });
}

export interface Override {
  path: string;
  reel: string;
  text: string;
  /** The review file it overrules ("tactics-2"), when named. */
  review: { kind: Kind; round: number } | null;
  reviewer: Role | null;
}

/** reels/<id>/decisions.md: Ricco's overrides, one per numbered or bulleted item or heading. */
export function parseDecisions(path: string, text: string): Override[] {
  const m = /reels[\\/]([\w-]+)[\\/]decisions\.md$/.exec(path);
  if (!m) return [];
  const items: string[] = [];
  for (const line of text.split(/\r?\n/)) {
    if (/^\s{0,1}(?:[-*]|\d+[.)])\s+|^#{2,4}\s+/.test(line)) items.push(line);
    else if (items.length && line.trim()) items[items.length - 1] += `\n${line}`;
  }
  return items.flatMap((t) => {
    const r = /\b(brief|tactics|language|critic|playbook)-(\d+)(?:\.md)?\b/.exec(t);
    const review = r ? { kind: r[1] as Kind, round: Number(r[2]) } : null;
    const named = roleIn(t);
    const reviewer = review ? KINDS[review.kind].reviewer : named && isReviewer(named) ? named : null;
    return review || reviewer ? [{ path, reel: m[1]!, text: t.trim(), review, reviewer }] : [];
  });
}

export interface KnownError {
  n: number;
  error: string;
  owner: Role | null;
  firstFound: string;
}

/** reels/known-errors.md: the table | # | Error | Owner | First found |. */
export function parseKnownErrors(text: string): KnownError[] {
  return text.split(/\r?\n/).flatMap((line) => {
    const c = line.split("|").map((s) => s.trim());
    if (c.length < 6 || !/^\d+$/.test(c[1]!)) return [];
    return [{ n: Number(c[1]), error: c[2]!, owner: roleIn(c[3]!), firstFound: c[4]! }];
  });
}
