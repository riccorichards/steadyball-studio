/**
 * Capitals for a headline, plate or painted word, as every renderer and the check set them:
 * Georgian is never capitalised (as in the app, theme.ts caps()); Turkish uses its own rules
 * (i -> İ, ı -> I); en and ru the plain ones. assets/i18n.js (SB.caps) is the browser copy of this.
 */
export function caps(s: string, lang: string): string {
  if (lang === "ka") return String(s);
  return lang === "tr" ? String(s).toLocaleUpperCase("tr") : String(s).toUpperCase();
}
