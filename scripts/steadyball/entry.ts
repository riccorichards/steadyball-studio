// What SteadyBall (and any other app) needs to play Studio lessons: the player, and the
// validator that turns a lesson JSON file into a checked Lesson.
export * from "@pss/player";
export { validateLesson, formatPath, type Lesson, type Issue } from "@pss/schema";
