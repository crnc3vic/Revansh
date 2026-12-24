import { TAU } from "@gamerr/kit";
import { RULES } from "../sim/rules.ts";

/** Where things are on the ground. x goes right, z comes towards the sofa. */
export const LILY = { x: 3.05, z: -0.15 };
export const POND = { x: 4.35, z: 1.5 };
const TURNS = 1.93;

const bend = (v: number) => Math.sign(v) * Math.abs(v) ** 0.74;

/** Two turns around the garden, from the outside in. `u` runs from 0 to 1. */
function spiral(u: number): [number, number] {
  const a = (1 - u) * TURNS * TAU + 0.12;
  return [bend(Math.cos(a)) * (8.75 - 3.45 * u), bend(Math.sin(a)) * (4.95 - 2.75 * u)];
}

/** Centre of every stone, evenly spaced along the spiral. The last one is the lily. */
export const STONES: readonly { x: number; z: number }[] = (() => {
  const fine = Array.from({ length: 4001 }, (_, i) => spiral(i / 4000));
  const along = [0];
  for (let i = 1; i < fine.length; i++) {
    const [x, z] = fine[i] as [number, number];
    const [px, pz] = fine[i - 1] as [number, number];
    along.push((along[i - 1] as number) + Math.hypot(x - px, z - pz));
  }
  const total = along.at(-1) as number;
  const stones: { x: number; z: number }[] = [];
  let i = 0;
  for (let n = 0; n < RULES.goal; n++) {
    while (i < 4000 && (along[i] as number) < (total * n) / (RULES.goal - 1)) i++;
    const [x, z] = fine[i] as [number, number];
    stones.push({ x, z });
  }
  return [...stones, LILY];
})();

export const stoneAt = (pos: number) =>
  STONES[Math.max(0, Math.min(RULES.goal, Math.round(pos)))] as { x: number; z: number };

/** A place between two stones, `pos` may be a fraction. */
export function between(from: number, to: number, t: number): { x: number; z: number } {
  const a = stoneAt(from);
  const b = stoneAt(to);
  return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
}
