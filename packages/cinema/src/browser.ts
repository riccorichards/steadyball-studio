/**
 * The library for the browser: cinematic/pitch-map/assets/cinema.js (pnpm --filter @pss/cinema bundle)
 * puts it on window.Cinema for the HyperFrames compositions (compositions/cinema/*.html).
 */
import { compile, copyAt } from "./compile";
import { buildStage, words } from "./stage";
import { CORNER, FACES, LIVE, OPEN, TEXT_PLATE, cornerLayout, faceFont, liveOpenLayout, openLayout, slamTimes } from "./brand";
import { END, TITLE, endLayout, titleLayout } from "./words";
import { caps } from "./lang";

const api = { compile, buildStage, words, copyAt, openLayout, liveOpenLayout, slamTimes, cornerLayout, titleLayout, endLayout, faceFont, FACES, OPEN, LIVE, CORNER, TITLE, END, TEXT_PLATE, caps };
(globalThis as unknown as { Cinema: typeof api }).Cinema = api;
export default api;
