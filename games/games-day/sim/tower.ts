import { type Emit, type Input, mix, NO_INPUT, STEP } from "@gamerr/kit";
import { RULES } from "./rules.ts";
import type { Mark } from "./types.ts";

const R = RULES.tower;

export interface Stacker {
  seat: number;
  place: number;
  /** Lean in radians. Positive leans to the right. */
  lean: number;
  turn: number;
  tins: number;
  /** Seconds since the last tin was added. */
  stood: number;
  /** Seconds until a new tower, after a fall. */
  down: number;
  best: number;
  bestAt: number;
  falls: number;
}

export interface Tower {
  kind: "tower";
  clock: number;
  seed: number;
  stackers: Stacker[];
}

export function startTower(seats: readonly number[], seed: number): Tower {
  return {
    kind: "tower",
    clock: R.seconds,
    seed,
    stackers: seats.map((seat, place) => ({ seat, place, ...fresh, best: 0, bestAt: 0, falls: 0 })),
  };
}

const fresh = { lean: 0, turn: 0, tins: 1, stood: 0, down: 0 };

/** The push of the air, -1 to 1. The same for everyone, so luck decides nothing. */
export function draught(s: Tower): number {
  const t = R.seconds - s.clock;
  const a = mix(s.seed, 1) * 6;
  const b = mix(s.seed, 2) * 6;
  return Math.min(1, t / 3) * (Math.sin(t * 0.9 + a) * 0.6 + Math.sin(t * 2.1 + b) * 0.4);
}

/** How fast a lean of this tower grows by itself. */
export const topple = (tins: number) => R.topple + R.toppleTin * tins;
export const strength = (tins: number) => R.push + R.pushTin * tins;

export function stepTower(s: Tower, inputs: readonly Input[], emit: Emit): boolean {
  s.clock -= STEP;
  const air = draught(s) * R.draught;
  for (const t of s.stackers) {
    if (t.down > 0) {
      t.down -= STEP;
      if (t.down <= 0) Object.assign(t, fresh);
      continue;
    }
    const input = inputs[t.seat] ?? NO_INPUT;
    t.stood += STEP;
    if (t.stood >= R.standSeconds && t.tins > t.best) {
      t.best = t.tins;
      t.bestAt = s.clock;
      emit({ type: "stood", seat: t.seat, power: t.tins / R.most });
    }
    if (input.pressedA && t.stood >= R.addEvery && t.tins < R.most) {
      t.tins++;
      t.stood = 0;
      t.turn += (mix(s.seed, t.tins, 3) < 0.5 ? -1 : 1) * R.nudge;
      emit({ type: "tin", seat: t.seat, power: t.tins / R.most });
    }
    const pull = topple(t.tins) * t.lean + air + strength(t.tins) * input.x - R.damping * t.turn;
    t.turn += pull * STEP;
    t.lean += t.turn * STEP;
    if (Math.abs(t.lean) < R.fallAt) continue;
    t.down = R.fallSeconds;
    t.falls++;
    emit({ type: "crash", seat: t.seat, x: Math.sign(t.lean), power: 0.3 + (0.7 * t.tins) / R.most, buzz: [t.seat] });
  }
  return s.clock <= 0;
}

export function marksTower(s: Tower): Mark[] {
  return s.stackers.map((t) => ({
    seat: t.seat,
    value: t.best,
    tie: t.bestAt,
    unit: "tins",
    shown: t.best,
  }));
}
