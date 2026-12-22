import type { Answer } from "@steadyball/content";
import { previewResult } from "@steadyball/server/admin/preview.ts";
import { testChallenge, tried } from "../session-state";

/**
 * The app's preview session, without the network: the answer is scored by the same function the
 * server runs for an admin's phone (E211).
 */
export const previewApi = {
  check: (input: { answer: Answer; attemptNo: number }) => {
    const c = testChallenge();
    if (!c) return Promise.reject(new Error("No puzzle is loaded"));
    try {
      const r = previewResult(c, input.answer, input.attemptNo, new Date());
      tried({ attempt: input.attemptNo, result: r.result, key: r.textKey, answer: input.answer });
      return Promise.resolve(r);
    } catch (e) {
      return Promise.reject(e instanceof Error ? e : new Error(String(e)));
    }
  },
};
