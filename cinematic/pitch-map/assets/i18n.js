// Language helpers shared by every scene. The language comes from the root variable "lang"
// (render --variables {"lang":"en"}); the words come from reels/<id>/copy.json via assets/copy/<id>.js (build-copy.mjs).
window.SB = {
  lang() {
    if (window.SB_LANG) return window.SB_LANG;
    try { const v = window.__hyperframes.getVariables(); if (v && v.lang) return v.lang; } catch (e) {}
    return "ka";
  },
  copy() { return (window.SB_COPY || {})[this.lang()] || (window.SB_COPY || {}).ka; },
  /** Capitals for en, ru and tr only: Georgian is never set in capitals (as in the app, theme.ts caps());
   *  Turkish uses its own (i -> İ, ı -> I). The same as packages/cinema/src/lang.ts caps(). */
  caps(s) { const l = this.lang(); return l === "ka" ? s : l === "tr" ? String(s).toLocaleUpperCase("tr") : String(s).toUpperCase(); },
  /** Display face per language: Exo 2 Black Italic, or condensed Noto Sans Georgian (upright). */
  display() { return this.lang() === "ka" ? { family: "Noto Sans Georgian SC", weight: 900, style: "normal" } : { family: "Exo 2", weight: 900, style: "italic" }; },
  body() { return this.lang() === "ka" ? "Noto Sans Georgian" : "Exo 2"; },
  /** "text with *one* word" -> HTML with that word in <b>. */
  accent(s) { return String(s).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]).replace(/\*([^*]+)\*/g, "<b>$1</b>"); },
};
