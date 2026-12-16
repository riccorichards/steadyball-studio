/**
 * Capitals for a headline, plate or painted word, as every renderer and the check set them:
 * Georgian is never capitalised (as in the app, theme.ts caps()); Turkish uses its own rules
 * (i -> İ, ı -> I); en and ru the plain ones. assets/i18n.js (SB.caps) is the browser copy of this.
 */
export function caps(s: string, lang: string): string {
  if (lang === "ka") return String(s);
  return lang === "tr" ? String(s).toLocaleUpperCase("tr") : String(s).toUpperCase();
}

/** The distance counter's units (metres, seconds), as each language writes them. */
export const UNITS: Record<string, { m: string; s: string }> = {
  en: { m: "m", s: "s" },
  ka: { m: "მ", s: "წმ" },
  ru: { m: "м", s: "с" },
  tr: { m: "m", s: "sn" },
};
/** the counter's words: "75 m · 12 s" */
export function counterText(metres: number, seconds: number | null, lang: string): string {
  const u = UNITS[lang] ?? UNITS.en!;
  return `${Math.round(metres)} ${u.m}${seconds == null ? "" : ` · ${Math.round(seconds)} ${u.s}`}`;
}
