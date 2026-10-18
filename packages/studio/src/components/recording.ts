import type { Recorder } from "../recorder";

/** The recording in progress, shared by the timeline (start/stop) and the pitch (drags). */
export const recordingRef: { current: Recorder | null } = { current: null };
