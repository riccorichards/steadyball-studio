// The logic of pnpm translate-copy (scripts/translate-copy.ts): a cinematic copy.json's English
// into another language (today: Turkish), and that language's column in the series glossary, in
// ONE Gemini call. The call itself is passed in (`ask`), so a test mocks it.

type Json = Record<string, unknown>;
export type Ask = (prompt: string) => Promise<unknown>;

/** The languages translate-copy writes, and how the prompt names them. */
export const TARGETS: Record<string, { name: string; numbers: string; coaches: string }> = {
  tr: {
    name: "Turkish",
    numbers: "iki, dört, on dört",
    coaches: "the football words Turkish youth coaches (altyapı antrenörleri) use with kids on the pitch",
  },
};

export interface Leaf {
  /** dotted path inside a language block: "hook.label", "ground.rule.0", "ask.next.l1" */
  path: string;
  en: string;
  kind: "voice" | "screen" | "title" | "painted" | "end" | "label" | "sub";
}

const kindOf = (path: string): Leaf["kind"] => {
  const parts = path.split("."), last = parts[parts.length - 1]!;
  if (parts[0] === "ground") return "painted";
  if (parts[0] === "end") return "end";
  if (last === "voice") return "voice";
  if (last === "screen") return "screen";
  if (last === "l1" || last === "l2") return "title";
  if (last === "sub") return "sub";
  return "label";
};

/** Every string of a language block, with its path, in the block's order. */
export function leavesOf(block: unknown, prefix = ""): { path: string; text: string }[] {
  if (typeof block === "string") return [{ path: prefix, text: block }];
  if (Array.isArray(block)) return block.flatMap((v, i) => leavesOf(v, prefix ? `${prefix}.${i}` : String(i)));
  if (block && typeof block === "object") return Object.entries(block as Json).flatMap(([k, v]) => leavesOf(v, prefix ? `${prefix}.${k}` : k));
  return [];
}
const getAt = (o: unknown, path: string): unknown =>
  path.split(".").reduce<unknown>((x, k) => (x && typeof x === "object" ? (x as Json)[k] : undefined), o);

/** A block of the same shape as `en` (same keys, arrays stay arrays), each string from `value(path)`. */
export function shapeLike(en: unknown, value: (path: string) => string, prefix = ""): unknown {
  if (typeof en === "string") return value(prefix);
  if (Array.isArray(en)) return en.map((v, i) => shapeLike(v, value, prefix ? `${prefix}.${i}` : String(i)));
  if (en && typeof en === "object") return Object.fromEntries(Object.entries(en as Json).map(([k, v]) => [k, shapeLike(v, value, prefix ? `${prefix}.${k}` : k)]));
  return en;
}

/** The English lines to translate: all of them, or (keep) only those the target block lacks. Empty English stays empty, unasked. */
export function linesToTranslate(copy: Json, to: string, keep: boolean): Leaf[] {
  const have = copy[to];
  return leavesOf(copy.en)
    .filter((l) => l.text.trim() !== "")
    .filter((l) => !keep || typeof getAt(have, l.path) !== "string" || !(getAt(have, l.path) as string).trim())
    .map((l) => ({ path: l.path, en: l.text, kind: kindOf(l.path) }));
}

// ---------- the glossary: a column per language, in every table that has an `en` column ----------

export interface GlossaryRow {
  i: number;
  /** the table's section ("Zones", "Rule words …") */
  section: string;
  en: string;
  /** the row's other cells, for context ("reel": "2") */
  extra: string;
  line: number;
}
const cells = (line: string) => line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
const isTableLine = (line: string) => line.trim().startsWith("|");
const isRule = (line: string) => /^\|?\s*:?-{3,}/.test(line.trim());

/** The rows of every glossary table that has an `en` column and no `to` column yet. */
export function glossaryRows(md: string, to: string): GlossaryRow[] {
  const lines = md.split(/\r?\n/);
  const rows: GlossaryRow[] = [];
  let section = "";
  for (let i = 0; i < lines.length; i++) {
    if (lines[i]!.startsWith("#")) section = lines[i]!.replace(/^#+\s*/, "");
    if (!isTableLine(lines[i]!) || !lines[i + 1] || !isRule(lines[i + 1]!)) continue;
    const head = cells(lines[i]!);
    const enCol = head.indexOf("en");
    let j = i + 2;
    for (; j < lines.length && isTableLine(lines[j]!); j++)
      if (enCol >= 0 && !head.includes(to)) {
        const c = cells(lines[j]!);
        rows.push({ i: rows.length, section, en: c[enCol] ?? "", extra: head.map((h, k) => (k === enCol || h === "ka" || h === "ru" ? "" : `${h}: ${c[k] ?? ""}`)).filter(Boolean).join(", "), line: j });
      }
    i = j - 1;
  }
  return rows;
}

/** The glossary with a `to` column on every table that has an `en` column (the cells from `cell(row)`), its title naming the language. */
export function addGlossaryColumn(md: string, to: string, cell: (row: GlossaryRow) => string, note: string): string {
  const eol = md.includes("\r\n") ? "\r\n" : "\n";
  const lines = md.split(/\r?\n/);
  const rows = new Map(glossaryRows(md, to).map((r) => [r.line, r]));
  const safe = (s: string) => s.replace(/\|/g, "/").replace(/\s+/g, " ").trim();
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]!;
    if (rows.has(i)) lines[i] = `${line.trimEnd()} ${safe(cell(rows.get(i)!)) || "?"} |`;
    else if (isTableLine(line) && lines[i + 1] && isRule(lines[i + 1]!) && cells(line).includes("en") && !cells(line).includes(to)) {
      lines[i] = `${line.trimEnd()} ${to} |`;
      lines[i + 1] = `${lines[i + 1]!.trimEnd()}---|`;
      i++;
    }
  }
  if (lines[0]?.startsWith("# ")) lines[0] = lines[0].replace(/\(([a-z]{2}(?: \/ [a-z]{2})*)\)/, (m, ls: string) => (ls.split(" / ").includes(to) ? m : `(${ls} / ${to})`));
  const title = lines.findIndex((l) => l.startsWith("# "));
  lines.splice(title + 1, 0, "", note);
  return lines.join(eol);
}

// ---------- the call ----------

export interface Answer {
  lines?: { path: string; text: string }[];
  glossary?: { i: number; text: string }[];
  check?: string[];
}

export function buildPrompt(o: { to: string; lines: Leaf[]; glossary: string; glossaryRows: GlossaryRow[]; notes?: string }): string {
  const T = TARGETS[o.to]!;
  const rules = `You write the ${T.name} (${o.to}) words of a short football teaching reel (SteadyBall) for kids aged 9 to 13, from the English. The reel is a cinematic Pitch Map video: a camera over a pitch, a coach's voice, short lines on screen.

Rules:
- Spoken, natural ${T.name} a 10-year-old understands and a youth coach says on the pitch; never word for word. Use ${T.coaches}. Same meaning as the English, nothing added or left out.
- Use the settled terms of the glossary below for the same ideas, and one term for one idea in the whole reel.
- Same keys: answer one line for every input path, never a new or a missing one.
- Screen lines (path ends in .screen): exactly ONE word or short phrase marked with *stars*, the one carrying the meaning of the English starred word. Any other text: stars only where the English has them.
- Voice lines (path ends in .voice) are spoken by the coach: numbers as words (${T.numbers}), never digits; about as many words as the English, never more (about 2.3 words a second), so the line fits its beat.
- On screen, on cards and in labels numbers stay digits ("Part 1" keeps the 1).
- Title lines: paths ending in .l1 and .l2 under the same key are ONE sentence split over two lines; translate the sentence and split it so each line reads well.
- Painted words (ground.*) are one short word each, painted on a zone of the pitch.
- Write in normal case, never in capitals: headlines and painted words are capitalised automatically with ${T.name} rules.
- Keep emojis (👇), the brand name SteadyBall, and the punctuation style (a line ending with a full stop keeps it).
- Length: about as long as the English, never much longer; each line must fit its box.${
    o.glossaryRows.length
      ? `\n- Glossary: also give the ${T.name} for each glossary row below (its English cell; "N" and "X" are placeholders, keep them; keep *stars* and 👇 as in the English), the same words you use in the reel.`
      : ""
  }
- "check": a short list (in English) of what a ${T.name} speaker should check by hand: a term you were unsure of, a line that may run long, a football word with more than one usual choice. Empty when nothing.

Answer with JSON only: {"lines": [{"path": "...", "text": "..."}], ${o.glossaryRows.length ? '"glossary": [{"i": <row index>, "text": "..."}], ' : ""}"check": ["..."]}.`;
  const parts = [rules, `Reference (the series glossary):\n\n${o.glossary}`];
  if (o.notes) parts.push(`The words writer's notes on this reel:\n${o.notes}`);
  parts.push(`Lines (path in copy.json, kind, English):\n${JSON.stringify(o.lines.map((l) => ({ path: l.path, kind: l.kind, en: l.en })), null, 1)}`);
  if (o.glossaryRows.length) parts.push(`Glossary rows (index, section, English${o.glossaryRows.some((r) => r.extra) ? ", other cells" : ""}):\n${JSON.stringify(o.glossaryRows.map((r) => ({ i: r.i, section: r.section, en: r.en, ...(r.extra ? { other: r.extra } : {}) })), null, 1)}`);
  return parts.join("\n\n");
}

const stars = (s: string) => (s.match(/\*[^*]+\*/g) ?? []).length;
const words = (s: string) => s.replace(/\*/g, "").split(/\s+/).filter(Boolean).length;

/** The checks a person would make first: missing lines, stars, digits in the voice, length. */
export function problemsOf(lines: Leaf[], got: Map<string, string>, to: string): string[] {
  const out: string[] = [];
  for (const l of lines) {
    const t = got.get(l.path);
    if (!t?.trim()) {
      out.push(`${l.path}: no ${to} line in the answer`);
      continue;
    }
    const want = l.kind === "screen" ? 1 : stars(l.en);
    if (stars(t) !== want) out.push(`${l.path}: ${stars(t)} starred word(s), wants ${want}`);
    if (l.kind === "voice" && /\d/.test(t)) out.push(`${l.path}: digits in a voice line (say numbers as words)`);
    if (l.kind === "voice" && words(t) > Math.ceil(words(l.en) * 1.2)) out.push(`${l.path}: ${words(t)} words vs ${words(l.en)} in English: may run long when spoken`);
    else if (t.length > l.en.length * 1.6 + 8) out.push(`${l.path}: much longer than the English (${t.length} vs ${l.en.length} characters)`);
  }
  return out;
}

export interface TranslateResult {
  copy: Json;
  /** the glossary with the new column, or undefined when it already had one */
  glossary?: string;
  /** the lines written, path -> text */
  written: Map<string, string>;
  /** what to check by hand: the mechanical problems, then Gemini's own list */
  check: string[];
}

/**
 * Translate copy.json's English into `to` with one call. keep: fill only the lines the `to` block
 * lacks. The glossary gets a `to` column (drafted in the same call) only when it has none yet.
 */
export async function translateCopy(o: { copy: Json; to: string; keep?: boolean; glossary: string; glossaryNote: string; ask: Ask }): Promise<TranslateResult> {
  if (!TARGETS[o.to]) throw new Error(`translate-copy writes ${Object.keys(TARGETS).join(", ")}, not "${o.to}"`);
  if (!o.copy.en || typeof o.copy.en !== "object") throw new Error("copy.json has no en block");
  const lines = linesToTranslate(o.copy, o.to, !!o.keep);
  const rows = glossaryRows(o.glossary, o.to);
  if (!lines.length && !rows.length) return { copy: o.copy, written: new Map(), check: [] };
  const notes = [o.copy._readme, ...(Array.isArray(o.copy._decisions) ? o.copy._decisions : [])].filter((x) => typeof x === "string").join("\n- ");
  const answer = ((await o.ask(buildPrompt({ to: o.to, lines, glossary: o.glossary, glossaryRows: rows, notes }))) ?? {}) as Answer;

  const asked = new Set(lines.map((l) => l.path));
  const got = new Map<string, string>();
  for (const a of answer.lines ?? []) if (asked.has(a.path) && typeof a.text === "string") got.set(a.path, a.text.trim());
  const check = problemsOf(lines, got, o.to);

  // the block: same shape as en; a line not asked keeps what was there (keep) or stays empty (an empty English line)
  const old = o.copy[o.to];
  const block = shapeLike(o.copy.en, (path) => {
    if (got.has(path)) return got.get(path)!;
    const had = getAt(old, path);
    return typeof had === "string" && (o.keep || !asked.has(path)) ? had : "";
  });
  const copy: Json = {};
  for (const [k, v] of Object.entries(o.copy)) if (k !== o.to) copy[k] = v;
  copy[o.to] = block;

  let glossary: string | undefined;
  if (rows.length) {
    const cell = new Map((answer.glossary ?? []).filter((g) => typeof g.text === "string").map((g) => [g.i, g.text]));
    for (const r of rows) if (!cell.get(r.i)?.trim()) check.push(`glossary: no ${o.to} for "${r.en}" (${r.section})`);
    glossary = addGlossaryColumn(o.glossary, o.to, (r) => cell.get(r.i) ?? "", o.glossaryNote);
  }
  for (const c of answer.check ?? []) if (typeof c === "string" && c.trim()) check.push(`Gemini: ${c.trim()}`);
  return { copy, glossary, written: got, check };
}

/** JSON in the file's own style: its line ends, and a last newline only if it had one. */
export function jsonLike(original: string, value: unknown): string {
  const eol = original.includes("\r\n") ? "\r\n" : "\n";
  const body = JSON.stringify(value, null, 2).replace(/\n/g, eol);
  return /\r?\n$/.test(original) ? body + eol : body;
}
