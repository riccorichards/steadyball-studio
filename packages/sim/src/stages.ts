/**
 * Story lessons: stage 1 is the lesson's own task; stages 2…n follow, each starting
 * where the previous stage's success ending finished (played from the stored solution).
 * A "stage view" is a normal single-stage lesson, so the judge, checker and player
 * treat every stage exactly like a one-stage lesson.
 */
import type { Lesson, Script } from "@pss/schema";
import { solutionAnswer } from "./answers";
import { playOutcome } from "./lesson";
import type { SimState } from "./state";

export const stageCount = (lesson: Lesson): number => 1 + (lesson.stages?.length ?? 0);

/** Where stage k's success ending finishes, from the stored solution. */
export function stageEndState(lesson: Lesson, k: number): SimState {
  const v = stageLesson(lesson, k);
  return playOutcome(v, solutionAnswer(v), true, undefined, { frames: false }).final;
}

/** Stage k (0 = the lesson's own task) as a single-stage lesson. */
export function stageLesson(lesson: Lesson, k: number): Lesson {
  const { stages, finale: _f, ...base } = lesson;
  if (k <= 0) return base;
  const st = stages?.[k - 1];
  if (!st) throw new Error(`No stage ${k + 1}`);
  const prev = stageEndState(lesson, k - 1);
  return {
    ...base,
    id: `${lesson.id}--${st.id}`.slice(0, 64),
    scene: {
      camera: st.camera,
      players: lesson.scene.players.map((p) => {
        const q = prev.players[p.id];
        return q ? { ...p, at: { ...q.at }, facing: Math.round(q.facing * 10) / 10 } : p;
      }),
      ball: prev.ball.holder ? { holder: prev.ball.holder } : { at: { ...prev.ball.at } },
      ...(st.overlays ? { overlays: st.overlays } : {}),
      ...(lesson.scene.vision ? { vision: lesson.scene.vision } : {}),
    },
    intro: st.intro,
    interaction: st.interaction,
    rules: st.rules,
    solution: st.solution,
    outcomes: st.outcomes,
    text: { ...st.text, lessonLine: lesson.text.lessonLine },
    ...(st.hints ? { hints: st.hints } : { hints: undefined }),
    ...(st.timing ? { timing: st.timing } : { timing: undefined }),
    ...(st.assist ? { assist: st.assist } : { assist: undefined }),
    ...(st.reaction ? { reaction: st.reaction } : { reaction: undefined }),
  };
}

/** All stage views, in order. */
export const allStages = (lesson: Lesson): Lesson[] => Array.from({ length: stageCount(lesson) }, (_, k) => stageLesson(lesson, k));

/** Where the finale starts: the end of the last stage's success ending. */
export const finaleStartState = (lesson: Lesson): SimState => stageEndState(lesson, stageCount(lesson) - 1);

export const EMPTY_SCRIPT: Script = { mode: "sequential", steps: [] };
