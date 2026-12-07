// Georgian ordinals written with digits are read out in words (E316): "მე-9" → "მეცხრე",
// "მე-6-ისთვის" → "მეექვსისთვის", "მე-5-თან" → "მეხუთესთან". The caption keeps the digits; only the
// voice script uses the words (Gemini TTS read "მე-9" as a number).

const ORDINAL: Record<number, string> = {
  1: "პირველი",
  2: "მეორე",
  3: "მესამე",
  4: "მეოთხე",
  5: "მეხუთე",
  6: "მეექვსე",
  7: "მეშვიდე",
  8: "მერვე",
  9: "მეცხრე",
  10: "მეათე",
  11: "მეთერთმეტე",
};

/** The ordinal `n` with a case ending joined as Georgian joins it. */
export function kaOrdinal(n: number, ending = ""): string {
  const word = ORDINAL[n];
  if (!word) return `მე-${String(n)}${ending ? `-${ending}` : ""}`;
  if (!ending) return word;
  // the stem: the word's final vowel goes before an ending starting with a vowel (მეექვს-ის)
  const bare =
    word.endsWith("ი") || word.endsWith("ე") ? word.slice(0, -1) : word;
  if (/^[აეიოუ]/.test(ending)) return bare + ending;
  // postpositions take the dative -ს (მეხუთეს-თან)
  if (/^(თან|თვის|ვით)/.test(ending))
    return (word.endsWith("ი") ? bare + "ს" : word + "ს") + ending;
  // -ს / -სა / -ზე / -ში join the word as it is (პირველი loses its -ი)
  return (word.endsWith("ი") ? bare : word) + ending;
}

export const spokenKa = (s: string): string =>
  s.replace(/მე-(\d+)(?:-([ა-ჿ]+))?/g, (_m, n: string, end?: string) =>
    kaOrdinal(Number(n), end ?? ""),
  );
