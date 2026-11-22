import type { Answer, Lesson } from "@pss/schema";
import { freezeState } from "./lesson";
import type { SimState } from "./state";

/** The stored solution as an answer. */
export function solutionAnswer(lesson: Pick<Lesson, "interaction" | "solution">): Answer {
  const s = lesson.solution;
  switch (lesson.interaction.type) {
    case "drag":
      return {
        type: "drag",
        moves: Object.fromEntries(
          Object.entries(s.moves ?? {})
            .filter(([, m]) => m.at)
            .map(([id, m]) => [id, m.facing === undefined ? { at: m.at! } : { at: m.at!, facing: m.facing }]),
        ),
      };
    case "path": {
      const first = Object.entries(s.moves ?? {})[0];
      return first?.[1].path ? { type: "path", who: first[0], path: first[1].path.slice(1) } : { type: "path", who: lesson.interaction.who[0] ?? "", path: [] };
    }
    case "pass_sequence":
      return { type: "pass_sequence", sequence: s.sequence ?? [] };
    case "choose":
      return { type: "choose", pick: String(s.pick ?? "") };
    case "tap_target":
      return { type: "tap_target", pick: s.pick ?? "" };
    case "pass_space":
      return { type: "pass_space", to: s.passTo ?? { x: 50, y: 50 } };
    case "dribble": {
      const who = lesson.interaction.who[0] ?? "";
      const path = s.moves?.[who]?.path ?? Object.values(s.moves ?? {})[0]?.path ?? [];
      return { type: "dribble", path: path.slice(1).length ? path.slice(1) : path.slice(0, 1), ...(s.release !== undefined ? { release: s.release } : {}) };
    }
  }
}

/** "Doing nothing": everyone stays where the freeze left them. Null when there is no such answer. */
export function startAnswer(lesson: Lesson, freeze: SimState = freezeState(lesson)): Answer | null {
  const it = lesson.interaction;
  switch (it.type) {
    case "drag":
      return {
        type: "drag",
        moves: Object.fromEntries(it.who.filter((id) => freeze.players[id]).map((id) => [id, { at: freeze.players[id]!.at, facing: freeze.players[id]!.facing }])),
      };
    case "path": {
      const who = it.who[0]!;
      const p = freeze.players[who];
      return p ? { type: "path", who, path: [p.at] } : null;
    }
    case "pass_sequence":
      return { type: "pass_sequence", sequence: [] };
    case "dribble": {
      const p = freeze.players[it.who[0] ?? ""];
      return p ? { type: "dribble", path: [p.at] } : null;
    }
    default:
      return null;
  }
}
