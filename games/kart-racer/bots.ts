import { clamp, type Input, input, mix, NO_INPUT, type Rng, rand, type Skill } from "@gamerr/kit";
import { type Kart, leader, pieces, roadOf, type State } from "./sim/index.ts";
import { sample } from "./sim/roads.ts";
import { RULES } from "./sim/rules.ts";

const SKILL = {
  easy: { early: 10, error: 55, sees: 0.1, follows: 0.5, wander: 0.55, wobble: 0.5, hops: 0.3, waits: 0 },
  normal: { early: 30, error: 25, sees: 0.35, follows: 0.85, wander: 0.35, wobble: 0.25, hops: 0.6, waits: 0.4 },
  hard: { early: 50, error: 10, sees: 0.7, follows: 1, wander: 0.15, wobble: 0.1, hops: 0.95, waits: 0.8 },
} as const;

/** Way that one piece of scarf wins against a kart without boost, and way that it covers. */
const COVERS = RULES.topSpeed * RULES.boostSpeed * RULES.boostSeconds;

export function bot(state: Readonly<State>, seat: number, skill: Skill, rng: Rng): Input {
  const me = state.karts.find((k) => k.seat === seat) as Kart;
  // One random number in every step, so that a bot's luck does not depend on what it does.
  const luck = rand(rng);
  if (state.phase !== "race" || me.place > 0 || me.lift > 0) return NO_INPUT;
  const road = roadOf(state);
  const plan = SKILL[skill];
  const half = sample(road.half, me.s);
  const mood = (what: number, seconds: number) => mix(state.rng.s, seat, what, Math.floor(state.clock / seconds));
  const toGate = (road.gates[me.gate] ?? road.length) - me.s;
  const have = pieces(me);
  const boosting = me.boost > 0;

  // The sprint: soon enough to burn everything and to get through the traffic.
  const error = (mix(state.rng.s, seat, me.gate, 77) * 2 - 1) * plan.error;
  const reach = have * COVERS + me.boost * RULES.topSpeed * RULES.boostSpeed;
  const sprinting = have > 0 && toGate < reach + plan.early + error;
  const pressedA = sprinting && me.boost < 0.12;

  // Where to drive. The inside of a bend is shorter.
  const bend = sample(road.bend, me.s + 30);
  let lane = clamp(bend * 700, -1, 1) * half * 0.45 + (mood(1, 2.3) * 2 - 1) * plan.wander * half;
  const front = leader(state);
  let follow: Kart | null = null;
  const seeksAir = !sprinting && !boosting && me.scarf < RULES.maxPieces && mood(2, 3) < plan.follows;
  for (const other of state.karts) {
    if (other === me || other.lift > 0) continue;
    const gap = other.s - me.s;
    if (gap > 3 && gap < 34 && (!follow || gap < follow.s - me.s)) follow = other;
  }
  if (seeksAir && follow) lane = follow.d;

  // Pull out before running into somebody.
  for (const other of state.karts) {
    if (other === me || other.lift > 0) continue;
    const gap = other.s - me.s;
    const side = other.d - me.d;
    const closing = me.speed - other.speed;
    const near = boosting ? 16 : 6.5;
    if (gap > 0 && gap < near && Math.abs(side) < 2.9 && closing > (seeksAir ? 3 : 0.5)) {
      // A boosting bot sometimes means it, when there is something to steal.
      const ram = boosting && other.boost <= 0 && pieces(other) > 0 && mood(3, 1.5) < plan.follows * 0.5;
      if (!ram) lane = other.d + (other.d > 0 ? -3.4 : 3.4);
    }
  }

  let pressedB = false;
  for (const obstacle of state.obstacles) {
    const gap = obstacle.s - me.s;
    if (obstacle.hit || gap < 0 || gap > 45 || Math.abs(obstacle.d - me.d) > 3) continue;
    // Steer round it. A hop is for those who are boxed in, because it costs slipstream.
    const saved = mix(state.rng.s, seat, Math.round(obstacle.s), 5) < plan.hops;
    if (saved && gap < me.speed * 0.2 && Math.abs(obstacle.d - me.d) < 2) pressedB = true;
    if (mix(state.rng.s, seat, Math.round(obstacle.s), 6) < 0.4 + plan.sees * 0.8)
      lane = obstacle.d + (obstacle.d > 0 ? -3.6 : 3.6);
  }
  // Hop over a ram.
  for (const other of state.karts) {
    const gap = me.s - other.s;
    if (other === me || other.boost <= 0 || boosting || me.shield > 0 || gap < 0 || Math.abs(other.d - me.d) > 2)
      continue;
    const arrives = (gap - 3) / Math.max(1, other.speed - me.speed);
    if (arrives > 0.1 && arrives < 0.22 && mood(4, 1) < plan.sees) pressedB = true;
  }

  lane = clamp(lane, -half + 1.2, half - 1.2);
  // Aim at a point ahead, and add what the bend itself needs.
  const wanted = clamp((lane - me.d) / 13, -0.45, 0.45);
  const need = (sample(road.bend, me.s + 4) * me.speed) / RULES.turn;
  const x = clamp((wanted - me.angle) * 4 + need + (luck - 0.5) * plan.wobble, -1, 1);

  // Alone in the wind is no place to be, unless the gate is near.
  const chased = state.karts.some((k) => k !== me && k.lift <= 0 && me.s - k.s > 0 && me.s - k.s < 14);
  const waits = me === front && chased && have < 2 && toGate > 170 && mood(5, 2) < plan.waits;
  return input({ x, y: waits ? -1 : 0, pressedA, a: pressedA, pressedB, b: pressedB });
}
