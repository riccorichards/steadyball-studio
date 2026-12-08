// Translate a lesson's English into Georgian and Russian with Gemini (the Localizer's tool):
//
//   pnpm translate <lesson.json> [--model gemini-3.8-flash] [--context a.md,b.md] [--keep] [--dry]
//
// Every object in the lesson with an English string (`{ en: "..." }`) is one text. All of them go
// to Gemini in ONE call, so it sees the whole reel and keeps the terms consistent. The context
// files (default: ai/PITCH_GUIDE.md, the Georgian football glossary, and the lesson's playbook
// page, which holds the kid words) go with them. The answer replaces `ka` and `ru` in the lesson;
// --keep fills only texts that have no ka or ru yet, --dry prints and writes nothing.
//
// It then checks what the Language reviewer will check mechanically: one *key word* wherever the
// English has one, no Latin letters left in ka, and length close to the English. Problems and
// Gemini's own doubts are printed; the Localizer fixes them by hand.
//
// The key comes only from the GEMINI_API_KEY environment variable and is sent only in the request
// header; it is never printed, logged or written to a file.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const opt = (name: string, dflt: string | null = null) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? (args[i + 1] ?? dflt) : dflt;
};
const flag = (name: string) => args.includes(`--${name}`);
const file = args.find((a, i) => !a.startsWith("--") && !args[i - 1]?.startsWith("--"));
if (!file) {
  console.error("usage: pnpm translate <lesson.json> [--model …] [--context a.md,b.md] [--keep] [--dry]");
  process.exit(2);
}
const KEY = process.env.GEMINI_API_KEY;
if (!KEY) {
  console.error("GEMINI_API_KEY is not set (set it in your Windows environment, then open a new terminal).");
  process.exit(2);
}
const model = opt("model", "gemini-3.8-flash")!;

type Json = Record<string, unknown>;
type Text = { en: string; ka?: string; ru?: string };
const lessonPath = resolve(file);
const lesson = JSON.parse(readFileSync(lessonPath, "utf8")) as Json & { id: string; concept?: string };

// Every { en: string } in the lesson, with its path for the prompt and the report.
const items: { path: string; obj: Text }[] = [];
(function walk(o: unknown, path: string) {
  if (Array.isArray(o)) o.forEach((v, i) => walk(v, `${path}[${i}]`));
  else if (o && typeof o === "object") {
    const r = o as Json;
    if (typeof r.en === "string") items.push({ path: path || "(root)", obj: r as Text });
    else for (const k of Object.keys(r)) walk(r[k], path ? `${path}.${k}` : k);
  }
})(lesson, "");
const todo = flag("keep") ? items.filter((t) => !t.obj.ka?.trim() || !t.obj.ru?.trim()) : items;
if (todo.length === 0) {
  console.log(`${lesson.id}: nothing to translate`);
  process.exit(0);
}

const contextFiles = (
  opt("context") ?? ["ai/PITCH_GUIDE.md", lesson.concept ? `playbook/${lesson.concept}.md` : ""].join(",")
)
  .split(",")
  .filter(Boolean)
  .map((f) => resolve(root, f))
  .filter((f) => existsSync(f));
const context = contextFiles
  .map((f) => `=== ${f.slice(root.length + 1).replace(/\\/g, "/")} ===\n${readFileSync(f, "utf8")}`)
  .join("\n\n");

const RULES = `You translate the on-screen texts and spoken captions of a short football teaching reel for kids aged 9 to 13 (SteadyBall) from English into Georgian (ka) and Russian (ru).

Rules:
- Natural language a 10-year-old and a youth coach use on the pitch, never word for word. Same meaning as the English, nothing added or left out.
- Georgian: use the football words of the glossary below; never transliterate English. Russian: simple spoken words Russian-speaking youth coaches use.
- Use one term for one idea everywhere in the reel (for example one word for "cover shadow"), the one the glossary or the playbook's kid words give.
- Key word: when the English marks a word with *stars*, mark exactly one word (or a short phrase) with the same meaning with *stars*. When the English has none, use none.
- Length: about as long as the English, never much longer. Each caption is spoken in a few seconds and must fit its box.
- Numbers: shirt numbers. Georgian keeps digits with the ordinal suffix and case ending (მე-8, მე-6-ს, მე-4-ის). Russian writes them as words with the right case (восьмой, шестого, четвёртому).
- Two-line titles: texts whose paths end in .l1 and .l2 under the same title are ONE sentence split over two lines. Translate the sentence, then split it naturally so each line reads well; l1 must not end on a preposition or a lone word that belongs with l2.
- Keep the punctuation style: a line that ends with a full stop in English ends with one in ka and ru.
- If you are unsure of a text, say why in "doubt" (one short line, in English); otherwise leave "doubt" empty.

Answer with JSON only: an array with one object per input text, in the same order: {"i": <index>, "ka": "...", "ru": "...", "doubt": ""}.`;

const input = todo.map((t, i) => ({ i, path: t.path, en: t.obj.en }));
const prompt = `${RULES}\n\nReference material:\n\n${context}\n\nTexts (index, path in the lesson, English):\n${JSON.stringify(input, null, 1)}`;

async function ask(): Promise<{ i: number; ka: string; ru: string; doubt?: string }[]> {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", "x-goog-api-key": KEY! },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: "application/json", temperature: 0.3 },
      }),
    });
    const body = (await res.json().catch(() => ({}))) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
      error?: { message?: string; status?: string };
    };
    if (res.ok) {
      const text = body.candidates?.[0]?.content?.parts?.map((p) => p.text ?? "").join("") ?? "";
      return JSON.parse(text);
    }
    if ((res.status === 429 || res.status >= 500) && attempt < 4) {
      await new Promise((r) => setTimeout(r, 2000 * attempt));
      continue;
    }
    throw new Error(`Gemini ${res.status}: ${body.error?.status ?? ""} ${body.error?.message ?? ""}`.trim());
  }
}

const answer = await ask();
const byIndex = new Map(answer.map((a) => [a.i, a]));
const stars = (s: string) => (s.match(/\*[^*]+\*/g) ?? []).length;
const problems: string[] = [];
const report: string[] = [];
todo.forEach((t, i) => {
  const a = byIndex.get(i);
  if (!a || typeof a.ka !== "string" || typeof a.ru !== "string" || !a.ka.trim() || !a.ru.trim()) {
    problems.push(`${t.path}: no translation in the answer`);
    return;
  }
  const want = stars(t.obj.en);
  for (const [lang, s] of [["ka", a.ka], ["ru", a.ru]] as const) {
    if (stars(s) !== want) problems.push(`${t.path} ${lang}: ${stars(s)} key words, the English has ${want}`);
    if (s.length > t.obj.en.length * 1.6 + 8) problems.push(`${t.path} ${lang}: much longer than the English (${s.length} vs ${t.obj.en.length})`);
  }
  if (/[A-Za-z]/.test(a.ka.replace(/SteadyBall/g, ""))) problems.push(`${t.path} ka: Latin letters`);
  if (a.doubt?.trim()) problems.push(`${t.path}: Gemini's doubt: ${a.doubt.trim()}`);
  report.push(`${t.path}\n  en ${t.obj.en}\n  ka ${a.ka}\n  ru ${a.ru}`);
  if (!flag("dry")) {
    t.obj.ka = a.ka;
    t.obj.ru = a.ru;
  }
});

console.log(report.join("\n"));
console.log(`\n${lesson.id}: ${report.length} of ${todo.length} texts translated with ${model}${flag("dry") ? " (dry run, nothing written)" : ""}`);
if (problems.length) console.log(`\nCheck by hand:\n- ${problems.join("\n- ")}`);
if (!flag("dry")) writeFileSync(lessonPath, JSON.stringify(lesson, null, 2) + "\n");
