/** Kept for one test only, so every test starts with the app's default settings. */
const kept = new Map<string, string>();
export default {
  getItem: (k: string): Promise<string | null> => Promise.resolve(kept.get(k) ?? null),
  setItem: (k: string, v: string): Promise<void> => Promise.resolve(void kept.set(k, v)),
  removeItem: (k: string): Promise<void> => Promise.resolve(void kept.delete(k)),
};
