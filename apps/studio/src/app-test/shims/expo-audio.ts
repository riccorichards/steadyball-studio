import { testMuted } from "../session-state";

/** The part of expo-audio's player that the app's sound effects use. */
export interface AudioPlayer {
  volume: number;
  play(): void;
  seekTo(seconds: number): Promise<void>;
}

export function createAudioPlayer(src: unknown): AudioPlayer {
  const el = new Audio(String(src));
  return {
    get volume() {
      return el.volume;
    },
    set volume(v) {
      el.volume = v;
    },
    play() {
      // Before the first click a browser refuses to play sound; the test goes on without it.
      if (!testMuted()) void el.play().catch(() => undefined);
    },
    seekTo(seconds) {
      el.currentTime = seconds;
      return Promise.resolve();
    },
  };
}
