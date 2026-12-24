export const TAU = Math.PI * 2;

export const clamp = (v: number, min: number, max: number) => (v < min ? min : Math.min(v, max));

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** Share of the way to a target after `dt` seconds. Gives the same result at any frame rate. */
export const damp = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/** Shortest signed turn from angle `from` to angle `to`. */
export function angleTo(from: number, to: number): number {
  const d = (to - from) % TAU;
  return d > Math.PI ? d - TAU : d < -Math.PI ? d + TAU : d;
}
