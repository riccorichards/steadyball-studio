import type { Localized } from "@pss/schema";

export type Lang = string;

/** Pick a language: requested → Georgian → English → anything. */
export function t(text: Localized | undefined, lang: Lang): string {
  if (!text) return "";
  return text[lang] ?? text.ka ?? text.en ?? Object.values(text)[0] ?? "";
}

/** Fixed interface words. Actions keep the same name through the flow. */
export const UI = {
  check: { ka: "შემოწმება", en: "Check", ru: "Проверить" },
  tryAgain: { ka: "კიდევ სცადე", en: "Try again", ru: "Ещё раз" },
  next: { ka: "შემდეგი", en: "Next", ru: "Дальше" },
  watchAgain: { ka: "კიდევ ნახე", en: "Watch again", ru: "Смотреть снова" },
  undo: { ka: "უკან", en: "Undo", ru: "Отменить" },
  clear: { ka: "თავიდან", en: "Start over", ru: "Сначала" },
  goal: { ka: "გოოოლი!", en: "Goal!", ru: "Гол!" },
  almostTitle: { ka: "თითქმის!", en: "Almost!", ru: "Почти!" },
  timeUp: { ka: "დრო ამოიწურა", en: "Time's up", ru: "Время вышло" },
  hint: { ka: "მინიშნება", en: "Hint", ru: "Подсказка" },
  notYet: { ka: "ჯერ არა!", en: "Not yet!", ru: "Ещё нет!" },
  time: { ka: "დრო, წმ", en: "Time, s", ru: "Время, с" },
} satisfies Record<string, Localized>;
