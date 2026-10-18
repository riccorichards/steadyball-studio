import { Howl, Howler } from "howler";

export type SoundKey = "kick" | "net" | "whistle" | "ding" | "oooh" | "roar";
export const SOUND_KEYS: SoundKey[] = ["kick", "net", "whistle", "ding", "oooh", "roar"];

export interface PlayerAssets {
  /** URL for a sound; return undefined to use the bundled placeholder. */
  soundUrl?: (key: SoundKey) => string | undefined;
}

/**
 * Sample playback. Sounds load on first use; browsers (iOS especially) only allow
 * audio after a touch, so `unlock()` is called from the first pointer-down.
 */
export class Sounds {
  private howls = new Map<SoundKey, Howl>();
  private loading: Promise<void> | null = null;
  muted = false;

  constructor(private readonly assets: PlayerAssets = {}) {}

  private async load() {
    if (this.loading) return this.loading;
    this.loading = (async () => {
      const missing = SOUND_KEYS.filter((k) => !this.assets.soundUrl?.(k));
      const bundled = missing.length ? (await import("./sounds/data")).SOUND_DATA : undefined;
      for (const key of SOUND_KEYS) {
        const src = this.assets.soundUrl?.(key) ?? bundled?.[key];
        if (!src) continue;
        try {
          this.howls.set(key, new Howl({ src: [src], format: src.startsWith("data:audio/wav") ? ["wav"] : undefined, preload: true, volume: key === "roar" ? 0.8 : 1 }));
        } catch {
          /* no audio in this environment */
        }
      }
    })().catch(() => undefined);
    return this.loading;
  }

  unlock() {
    if (this.muted) return;
    void this.load();
    try {
      const ctx = Howler.ctx;
      if (ctx && ctx.state === "suspended") void ctx.resume();
    } catch {
      /* no audio context */
    }
  }

  play(key: SoundKey) {
    if (this.muted) return;
    void this.load().then(() => {
      try {
        this.howls.get(key)?.play();
      } catch {
        /* playback blocked */
      }
    });
  }

  dispose() {
    for (const h of this.howls.values()) h.unload();
    this.howls.clear();
  }
}

export function vibrate(ms: number | number[]) {
  try {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) navigator.vibrate(ms);
  } catch {
    /* unsupported */
  }
}
