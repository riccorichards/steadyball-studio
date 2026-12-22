import type { Answer, Challenge } from "@steadyball/content";

/** What the Studio sends to the test phone, and what the phone tells it. */
export interface PlayMessage {
  type: "steadyball:play";
  /** The app's puzzle file (version 2). */
  challenge: unknown;
  lang: string;
  muted?: boolean;
  /** A new number starts the puzzle again. */
  run: number;
}
export interface TryMessage {
  type: "steadyball:try";
  attempt: number;
  result: "correct" | "almost" | "wrong";
  /** Which text the child sees: success, almost, or fail.<key>. */
  key: string;
  answer: Answer;
}
export type PhoneMessage = { type: "steadyball:ready" } | TryMessage;

let challenge: Challenge | null = null;
let lang = "ka";
let muted = false;

export function startTest(c: Challenge, m: Pick<PlayMessage, "lang" | "muted">): void {
  challenge = c;
  lang = m.lang;
  muted = m.muted ?? false;
}
export const testChallenge = (): Challenge | null => challenge;
export const testLang = (): string => lang;
export const testMuted = (): boolean => muted;

export const tell = (m: PhoneMessage): void => {
  if (window.parent !== window) window.parent.postMessage(m, location.origin);
};
export const tried = (t: Omit<TryMessage, "type">): void => {
  tell({ type: "steadyball:try", ...t });
};
