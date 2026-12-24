/** Seeded random numbers. The generator is plain data, so it can live inside a game's state. */
export interface Rng {
  s: number;
}

export function createRng(seed: number): Rng {
  return { s: seed >>> 0 };
}

/** Next number in [0, 1). */
export function rand(rng: Rng): number {
  rng.s = (rng.s + 0x6d2b79f5) >>> 0;
  let t = rng.s;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function randRange(rng: Rng, min: number, max: number): number {
  return min + rand(rng) * (max - min);
}

/** Whole number from 0 to `count - 1`. */
export function randInt(rng: Rng, count: number): number {
  return Math.floor(rand(rng) * count);
}

export function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randInt(rng, i + 1);
    [out[i], out[j]] = [out[j] as T, out[i] as T];
  }
  return out;
}

/**
 * A fixed but unrelated number in [0, 1) for each combination of whole numbers. Gives a bot a mood
 * that lasts, without memory: `mix(state.rng.s, seat, Math.floor(clock / 3))`.
 */
export function mix(...keys: number[]): number {
  let h = 2166136261;
  for (const key of keys) {
    h = Math.imul(h ^ key, 0x9e3779b1);
    h ^= h >>> 15;
  }
  return rand({ s: h >>> 0 });
}
