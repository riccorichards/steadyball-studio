import type { Localized } from "@pss/schema";

export type Lang = string;

/** Pick a language: requested → Georgian → English → anything. */
export function t(text: Localized | undefined, lang: Lang): string {
  if (!text) return "";
  return text[lang] ?? text.ka ?? text.en ?? Object.values(text)[0] ?? "";
}

/** Fixed interface words. Actions keep the same name through the flow. */
export const UI = {
  check: { ka: "შემოწმება", en: "Check" },
  tryAgain: { ka: "კიდევ სცადე", en: "Try again" },
  next: { ka: "შემდეგი", en: "Next" },
  watchAgain: { ka: "კიდევ ნახე", en: "Watch again" },
  undo: { ka: "უკან", en: "Undo" },
  clear: { ka: "თავიდან", en: "Start over" },
  goal: { ka: "გოოოლი!", en: "Goal!" },
  almostTitle: { ka: "თითქმის!", en: "Almost!" },
  timeUp: { ka: "დრო ამოიწურა", en: "Time's up" },
  hint: { ka: "მინიშნება", en: "Hint" },
} satisfies Record<string, Localized>;
