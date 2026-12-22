import { testLang } from "../session-state";

/** The language picked in the Studio stands in for the phone's. */
export const getLocales = () => [{ languageCode: testLang() }];
